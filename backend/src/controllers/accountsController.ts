import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../config/database.js'
import { httpError } from '../middleware/errorHandler.js'

const accountSchema = z.object({
  bankName: z.string().trim().min(2).max(100),
  title: z.string().trim().min(2).max(100),
  cardLastFour: z.string().regex(/^\d{4}$/),
  expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
  expiryYear: z.string().regex(/^\d{2}$/),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#8b5cf6'),
})

export async function listAccounts(req: Request, res: Response) {
  const accounts = await prisma.bankAccount.findMany({
    where: { userId: req.session.userId },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ accounts })
}

export async function createAccount(req: Request, res: Response) {
  const data = accountSchema.parse(req.body)
  const account = await prisma.bankAccount.create({
    data: { ...data, userId: req.session.userId! },
  })
  res.status(201).json({ account })
}

export async function getAccount(req: Request, res: Response) {
  const accountId = String(req.params.id)
  const account = await prisma.bankAccount.findFirst({
    where: { id: accountId, userId: req.session.userId },
  })
  if (!account) throw httpError(404, 'حساب بانکی پیدا نشد.')
  res.json({ account })
}

export async function updateAccount(req: Request, res: Response) {
  const accountId = String(req.params.id)
  const data = accountSchema.parse(req.body)
  const owned = await prisma.bankAccount.findFirst({
    where: { id: accountId, userId: req.session.userId },
  })
  if (!owned) throw httpError(404, 'حساب بانکی پیدا نشد.')

  const account = await prisma.bankAccount.update({
    where: { id: owned.id },
    data,
  })
  res.json({ account })
}

export async function deleteAccount(req: Request, res: Response) {
  const accountId = String(req.params.id)
  const owned = await prisma.bankAccount.findFirst({
    where: { id: accountId, userId: req.session.userId },
  })
  if (!owned) throw httpError(404, 'حساب بانکی پیدا نشد.')

  await prisma.bankAccount.delete({ where: { id: owned.id } })
  res.status(204).send()
}
