import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    const errors = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    }))
    console.warn('[request validation failed]', errors)
    return res.status(400).json({ message: 'اطلاعات ارسال‌شده نامعتبر است.', errors })
  }

  if (error instanceof Error && error.message.startsWith('HTTP ')) {
    const status = Number(error.message.replace('HTTP ', '').split(':')[0])
    const message = error.message.split(':').slice(1).join(':').trim()
    return res.status(status).json({ message })
  }

  console.error(error)
  return res.status(500).json({ message: 'خطای داخلی سرور.' })
}

export function httpError(status: number, message: string): Error {
  return new Error(`HTTP ${status}:${message}`)
}
