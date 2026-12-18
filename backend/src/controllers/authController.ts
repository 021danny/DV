import type { Request, Response } from 'express'
import bcrypt from 'bcrypt'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../config/database.js'
import { httpError } from '../middleware/errorHandler.js'

const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(50),
  lastName: z.string().trim().min(2).max(50),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(72),
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: 'رمز عبور و تکرار آن یکسان نیستند.',
  path: ['confirmPassword'],
})

const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72),
})

export async function register(req: Request, res: Response) {
  const data = registerSchema.parse(req.body)
  const existing = await prisma.user.findUnique({ where: { email: data.email } })
  if (existing) throw httpError(409, 'این ایمیل قبلاً ثبت شده است.')

  const passwordHash = await bcrypt.hash(data.password, 12)
  const user = await prisma.user.create({
    data: { firstName: data.firstName, lastName: data.lastName, email: data.email, passwordHash },
    select: { id: true, firstName: true, lastName: true, email: true },
  })

  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ message: 'خطای ایجاد نشست.' })
    req.session.userId = user.id
    req.session.authVersion = 0
    req.session.csrfToken = randomBytes(32).toString('hex')
    req.session.save((saveError) => {
      if (saveError) return res.status(500).json({ message: 'خطای ذخیره نشست.' })
      res.status(201).json({ user, csrfToken: req.session.csrfToken })
    })
  })
}

export async function login(req: Request, res: Response) {
  const data = loginSchema.parse(req.body)
  const [user] = await prisma.$queryRaw<Array<{
    id: string
    firstName: string
    lastName: string
    email: string
    passwordHash: string
    authVersion: number
  }>>`
    SELECT id, "firstName", "lastName", email, "passwordHash", "authVersion"
    FROM "User" WHERE email = ${data.email}
  `
  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
    throw httpError(401, 'ایمیل یا رمز عبور نادرست است.')
  }

  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ message: 'خطای ایجاد نشست.' })
    req.session.userId = user.id
    req.session.authVersion = user.authVersion
    req.session.csrfToken = randomBytes(32).toString('hex')
    req.session.save((saveError) => {
      if (saveError) return res.status(500).json({ message: 'خطای ذخیره نشست.' })
      res.json({
        user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email },
        csrfToken: req.session.csrfToken,
      })
    })
  })
}

export function logout(req: Request, res: Response) {
  req.session.destroy((error) => {
    if (error) return res.status(500).json({ message: 'خطای پایان نشست.' })
    res.clearCookie('vault.sid', {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: (process.env.COOKIE_SAME_SITE ?? 'lax') as 'lax' | 'strict' | 'none',
      path: '/',
    })
    res.status(204).send()
  })
}

export async function me(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.session.userId },
    select: { id: true, firstName: true, lastName: true, email: true },
  })
  if (!user) throw httpError(401, 'نشست معتبر نیست.')
  res.json({ user })
}

export function csrf(req: Request, res: Response) {
  if (!req.session.csrfToken) req.session.csrfToken = randomBytes(32).toString('hex')
  req.session.save((error) => {
    if (error) throw error
    res.json({ csrfToken: req.session.csrfToken })
  })
}
