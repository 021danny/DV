import type { NextFunction, Request, Response } from 'express'
import { env } from '../config/env.js'

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()

  const origin = req.headers.origin
  if (origin && origin !== env.frontendUrl) {
    return res.status(403).json({ message: 'منبع درخواست مجاز نیست.' })
  }

  const headerToken = req.headers['x-csrf-token']
  if (!req.session.csrfToken || typeof headerToken !== 'string' || headerToken !== req.session.csrfToken) {
    return res.status(403).json({ message: 'درخواست نامعتبر است.' })
  }

  next()
}
