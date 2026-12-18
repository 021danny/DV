import 'dotenv/config'
import { sendEmail, verifySmtpConnection } from '../src/services/emailService.js'

async function main() {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('The email test script can only run when NODE_ENV=development.')
  }

  const recipient = process.argv.find((argument, index) => index > 1 && !argument.startsWith('-'))
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error('Provide one recipient address: npm run email:test -- recipient@example.com')
  }

  console.log('Verifying SMTP connection...')
  await verifySmtpConnection()
  console.log('SMTP connection verified. Sending a development test email...')
  await sendEmail({
    to: recipient,
    subject: 'Vault SMTP test',
    text: 'This is a test email sent from the Vault development environment.',
  })
  console.log('Development test email sent successfully.')
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown email test error.'
  console.error(`Email test failed: ${message}`)
  process.exitCode = 1
})
