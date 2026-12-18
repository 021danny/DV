import type { Request, Response } from 'express'
import bcrypt from 'bcrypt'
import { createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { env } from '../config/env.js'
import { prisma } from '../config/database.js'
import { sendEmail } from '../services/emailService.js'
import { httpError } from '../middleware/errorHandler.js'

const genericRequestMessage = 'اگر ایمیلی با این نشانی ثبت شده باشد، لینک بازیابی برای آن ارسال خواهد شد.'
const genericTokenError = 'لینک بازیابی معتبر نیست یا منقضی شده است. دوباره درخواست بازیابی رمز بدهید.'
const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
}).strict()
const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128).regex(/^[A-Za-z0-9_-]+$/),
  newPassword: z.string().min(10).max(72),
  confirmPassword: z.string().min(10).max(72),
}).strict().refine((value) => value.newPassword === value.confirmPassword, {
  message: 'رمز عبور و تکرار آن یکسان نیستند.',
  path: ['confirmPassword'],
}).refine((value) => Buffer.byteLength(value.newPassword, 'utf8') <= 72, {
  message: 'رمز عبور جدید بیش از حد مجاز است.',
  path: ['newPassword'],
})

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!)
}

function resetEmailHtml(firstName: string, resetUrl: string) {
  const safeName = escapeHtml(firstName)
  const safeUrl = escapeHtml(resetUrl)
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:32px 12px;background:#09090f;font-family:Tahoma,Arial,sans-serif;color:#f4f4f5;direction:rtl;text-align:right">
  <table role="presentation" dir="rtl" style="width:100%;max-width:560px;margin:0 auto;border:1px solid #39245e;border-radius:20px;background:#12121c;overflow:hidden">
    <tr><td style="padding:28px 30px;background:linear-gradient(115deg,#251447,#17112d);border-bottom:1px solid #39245e">
      <div style="font-size:13px;font-weight:bold;color:#c4b5fd;letter-spacing:.3px">Vault</div>
      <h1 style="margin:12px 0 0;font-size:22px;color:#fff">بازیابی رمز عبور حساب Vault</h1>
    </td></tr>
    <tr><td style="padding:28px 30px;line-height:2;font-size:14px;color:#d4d4d8">
      <p style="margin:0 0 14px">سلام ${safeName}،</p>
      <p style="margin:0 0 18px">درخواست تغییر رمز عبور حساب Vault شما دریافت شده است. برای انتخاب رمز جدید، روی دکمه زیر بزنید:</p>
      <p style="margin:24px 0;text-align:center"><a href="${safeUrl}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#8b5cf6;color:#fff;text-decoration:none;font-weight:bold">تغییر رمز عبور</a></p>
      <p style="margin:18px 0 8px;font-size:12px;color:#a1a1aa">اگر دکمه باز نشد، این لینک را در مرورگر خود کپی کنید:</p>
      <p dir="ltr" style="margin:0 0 18px;word-break:break-all;text-align:left"><a href="${safeUrl}" style="color:#c4b5fd">${safeUrl}</a></p>
      <p style="margin:0;color:#c4b5fd">این لینک تا ۱۵ دقیقه معتبر است و فقط یک بار قابل استفاده خواهد بود.</p>
      <div style="height:1px;margin:22px 0;background:#292938"></div>
      <p style="margin:0;font-size:12px;color:#a1a1aa">اگر شما درخواست بازیابی رمز نداده‌اید، این ایمیل را نادیده بگیرید. رمز عبور شما تا زمانی که لینک استفاده نشود تغییر نخواهد کرد.</p>
    </td></tr>
  </table>
</body>
</html>`
}

async function issueResetEmail(email: string) {
  let stage = 'account lookup'
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, firstName: true },
    })
    if (!user) {
      console.info('[password-reset] Recovery request had no matching account.')
      return
    }

    const token = randomBytes(32).toString('base64url')
    const tokenHash = hashToken(token)
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000)

    stage = 'token storage'
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      })
      await tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      })
    })

    const frontendOrigin = env.frontendUrl.replace(/\/$/, '')
    const resetUrl = `${frontendOrigin}/reset-password#token=${encodeURIComponent(token)}`
    stage = 'SMTP delivery'
    const delivery = await sendEmail({
      to: email,
      subject: 'بازیابی رمز عبور حساب Vault',
      text: `سلام ${user.firstName}،\n\nبرای تغییر رمز عبور حساب Vault از این لینک استفاده کنید (اعتبار: ۱۵ دقیقه، فقط یک بار):\n${resetUrl}\n\nاگر شما درخواست نداده‌اید، این ایمیل را نادیده بگیرید.`,
      html: resetEmailHtml(user.firstName, resetUrl),
    })
    console.info('[password-reset] SMTP handoff completed.', {
      acceptedCount: delivery.accepted?.length ?? 0,
      rejectedCount: delivery.rejected?.length ?? 0,
    })
  } catch (error) {
    // Keep recovery requests enumeration-resistant and never log the address or token.
    const code = typeof error === 'object' && error !== null && 'code' in error
      && typeof error.code === 'string'
      ? error.code
      : 'UNKNOWN'
    console.error('[password-reset] Recovery processing failed.', { stage, code })
  }
}

export async function requestPasswordReset(req: Request, res: Response) {
  const { email } = forgotPasswordSchema.parse(req.body)
  res.status(202).json({ message: genericRequestMessage })
  setImmediate(() => void issueResetEmail(email))
}

export async function resetPassword(req: Request, res: Response) {
  const data = resetPasswordSchema.parse(req.body)
  const tokenHash = hashToken(data.token)
  const now = new Date()
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  })
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= now) {
    throw httpError(400, genericTokenError)
  }

  const passwordHash = await bcrypt.hash(data.newPassword, 12)
  try {
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: resetToken.id,
          tokenHash,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      })
      if (consumed.count !== 1) throw httpError(400, genericTokenError)

      await tx.user.update({ where: { id: resetToken.userId }, data: { passwordHash } })
      await tx.$executeRaw`
        UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE id = ${resetToken.userId}
      `
      await tx.passwordResetToken.updateMany({
        where: { userId: resetToken.userId, usedAt: null },
        data: { usedAt: now },
      })
      await tx.$executeRaw`DELETE FROM "session" WHERE sess ->> 'userId' = ${resetToken.userId}`
    })
  } catch (error) {
    if (error instanceof Error && error.message === `HTTP 400:${genericTokenError}`) throw error
    throw error
  }

  await new Promise<void>((resolve) => {
    req.session.destroy(() => resolve())
  })
  res.clearCookie('vault.sid', {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: (process.env.COOKIE_SAME_SITE ?? 'lax') as 'lax' | 'strict' | 'none',
    path: '/',
  })
  res.json({ message: 'رمز عبور با موفقیت تغییر کرد. اکنون با رمز جدید وارد شوید.' })
}
