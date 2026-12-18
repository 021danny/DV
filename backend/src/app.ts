import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import session from 'express-session'
import connectPgSimple from 'connect-pg-simple'
import { Pool } from 'pg'
import { env } from './config/env.js'
import authRoutes from './routes/authRoutes.js'
import accountRoutes from './routes/accountRoutes.js'
import financialRoutes from './routes/financialRoutes.js'
import settingsRoutes from './routes/settingsRoutes.js'
import { csrfProtection } from './middleware/csrf.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'

export const app = express()

app.set('trust proxy', 1)
app.use(helmet())
app.use(cors({
  origin: env.frontendUrl,
  credentials: true,
}))
app.use(express.json({ limit: '450kb' }))
app.use(cookieParser())

const pool = new Pool({ connectionString: env.databaseUrl })
const PgStore = connectPgSimple(session)

app.use(session({
  name: 'vault.sid',
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: new PgStore({
    pool,
    tableName: 'session',
    createTableIfMissing: true,
  }),
  cookie: {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}))

app.use('/api', csrfProtection)
app.use('/api/auth', authRoutes)
app.use('/api/accounts', accountRoutes)
app.use('/api/financial', financialRoutes)
app.use('/api/settings', settingsRoutes)
app.use(notFound)
app.use(errorHandler)
