import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/database.js'

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: 'احراز هویت لازم است.' })
  }
  const [user] = await prisma.$queryRaw<Array<{ authVersion: number }>>`
    SELECT "authVersion" FROM "User" WHERE id = ${req.session.userId}
  `
  if (!user || (req.session.authVersion ?? 0) !== user.authVersion) {
    await new Promise<void>((resolve) => req.session.destroy(() => resolve()))
    return res.status(401).json({ message: 'نشست شما معتبر نیست؛ دوباره وارد شوید.' })
  }
  next()
}
