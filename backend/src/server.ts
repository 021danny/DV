import { app } from './app.js'
import { env } from './config/env.js'
import { disconnectDatabase } from './config/database.js'

const server = app.listen(env.port, () => {
  console.log(`Vault API listening on port ${env.port}`)
})

async function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down gracefully.`)
  server.close(async () => {
    await disconnectDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
