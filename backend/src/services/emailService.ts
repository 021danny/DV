import 'dotenv/config'
import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer'

export type EmailMessage = {
  to: string | string[]
  subject: string
  text?: string
  html?: string
}

type SmtpConfig = {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
  from: string
}

let transporter: Transporter | undefined

function getSmtpConfig(): SmtpConfig {
  const requiredNames = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const
  const missing = requiredNames.filter((name) => !process.env[name]?.trim())
  if (missing.length) {
    throw new Error(`SMTP configuration is incomplete. Set: ${missing.join(', ')}`)
  }

  const port = Number(process.env.SMTP_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_PORT must be an integer between 1 and 65535.')
  }
  const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase()
  if (secureValue !== 'true' && secureValue !== 'false') {
    throw new Error('SMTP_SECURE must be either true or false.')
  }

  return {
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: secureValue === 'true',
    user: process.env.SMTP_USER!.trim(),
    pass: process.env.SMTP_PASS!,
    from: process.env.SMTP_FROM!.trim(),
  }
}

function getTransporter(config: SmtpConfig): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: { user: config.user, pass: config.pass },
    })
  }
  return transporter
}

function safeSmtpError(error: unknown, action: string): Error {
  const details = typeof error === 'object' && error !== null ? error as { code?: unknown; command?: unknown } : {}
  const code = typeof details.code === 'string' ? details.code : 'UNKNOWN'
  const command = typeof details.command === 'string' ? details.command : undefined
  console.error(`[email] ${action} failed`, { code, ...(command ? { command } : {}) })
  return new Error(`Email ${action} failed (${code}).`)
}

export async function sendEmail({ to, subject, text, html }: EmailMessage) {
  if (!text && !html) throw new Error('Email must include a text or HTML body.')
  const config = getSmtpConfig()
  const options: SendMailOptions = {
    from: config.from,
    to,
    subject,
    ...(text ? { text } : {}),
    ...(html ? { html } : {}),
  }

  try {
    return await getTransporter(config).sendMail(options)
  } catch (error) {
    throw safeSmtpError(error, 'send')
  }
}

export async function verifySmtpConnection(): Promise<void> {
  const config = getSmtpConfig()
  try {
    await getTransporter(config).verify()
  } catch (error) {
    throw safeSmtpError(error, 'connection verification')
  }
}
