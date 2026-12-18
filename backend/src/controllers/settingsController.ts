import type { Request, Response } from 'express'
import bcrypt from 'bcrypt'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../config/database.js'
import { httpError } from '../middleware/errorHandler.js'

const reminderDaysSchema = z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7)])
const settingsUpdateSchema = z.object({
  currency: z.enum(['TOMAN', 'RIAL']).optional(),
  calendarType: z.enum(['JALALI', 'GREGORIAN']).optional(),
  weekStartsOn: z.enum(['SATURDAY', 'SUNDAY', 'MONDAY']).optional(),
  numberFormat: z.enum(['PERSIAN', 'ENGLISH']).optional(),
  checkRemindersEnabled: z.boolean().optional(),
  installmentRemindersEnabled: z.boolean().optional(),
  debtRemindersEnabled: z.boolean().optional(),
  receivableRemindersEnabled: z.boolean().optional(),
  checkReminderDays: reminderDaysSchema.optional(),
  installmentReminderDays: reminderDaysSchema.optional(),
  debtReminderDays: reminderDaysSchema.optional(),
  receivableReminderDays: reminderDaysSchema.optional(),
}).strict()

const profileSchema = z.object({
  firstName: z.string().trim().min(2).max(50),
  lastName: z.string().trim().min(2).max(50),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
}).strict()

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(10).max(72),
  confirmPassword: z.string().min(10).max(72),
}).strict().refine((value) => value.newPassword === value.confirmPassword, {
  message: 'رمز عبور جدید و تکرار آن یکسان نیستند.',
  path: ['confirmPassword'],
}).refine((value) => Buffer.byteLength(value.newPassword, 'utf8') <= 72, {
  message: 'رمز عبور جدید بیش از حد مجاز است.',
  path: ['newPassword'],
})

const allowedReminderDays = new Set([0, 1, 3, 7])
const terminalCheckStatuses = ['PAID', 'COLLECTED', 'CANCELLED', 'RETURNED']
const terminalRecordStatuses = ['PAID', 'RECEIVED', 'CANCELLED']

async function ensureSettings(userId: string) {
  return prisma.userSettings.upsert({ where: { userId }, create: { userId }, update: {} })
}

function settingsDto(settings: Awaited<ReturnType<typeof ensureSettings>>) {
  const { avatarData: _avatarData, avatarMimeType: _avatarMimeType, ...dto } = settings
  return dto
}

export async function getSettings(req: Request, res: Response) {
  const settings = await ensureSettings(req.session.userId!)
  res.json({ settings: settingsDto(settings) })
}

export async function updateSettings(req: Request, res: Response) {
  const data = settingsUpdateSchema.parse(req.body)
  const userId = req.session.userId!
  await ensureSettings(userId)
  const settings = await prisma.userSettings.update({ where: { userId }, data })
  res.json({ settings: settingsDto(settings) })
}

export async function getProfile(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.session.userId! },
    select: { id: true, firstName: true, lastName: true, email: true },
  })
  if (!user) throw httpError(401, 'نشست معتبر نیست.')
  const settings = await ensureSettings(user.id)
  const avatar = settings.avatarData && settings.avatarMimeType
    ? `data:${settings.avatarMimeType};base64,${Buffer.from(settings.avatarData).toString('base64')}`
    : null
  res.json({ profile: { ...user, avatar } })
}

export async function updateProfile(req: Request, res: Response) {
  const data = profileSchema.parse(req.body)
  const userId = req.session.userId!
  const existing = await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })
  if (existing && existing.id !== userId) throw httpError(409, 'این ایمیل قبلاً برای حساب دیگری ثبت شده است.')

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: { id: true, firstName: true, lastName: true, email: true },
    })
    res.json({ profile: user })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      throw httpError(409, 'این ایمیل قبلاً برای حساب دیگری ثبت شده است.')
    }
    throw error
  }
}

export async function saveAvatar(req: Request, res: Response) {
  const data = z.object({ dataUrl: z.string().min(1).max(420_000) }).strict().parse(req.body)
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data.dataUrl)
  if (!match) throw httpError(400, 'تصویر باید JPEG، PNG یا WebP باشد.')
  const bytes = Buffer.from(match[2], 'base64')
  if (bytes.byteLength === 0 || bytes.byteLength > 300 * 1024) {
    throw httpError(400, 'حجم تصویر باید حداکثر ۳۰۰ کیلوبایت باشد.')
  }
  const isJpeg = match[1] === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const isPng = match[1] === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const isWebp = match[1] === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!isJpeg && !isPng && !isWebp) throw httpError(400, 'محتوای فایل با نوع تصویر انتخاب‌شده مطابقت ندارد.')
  await ensureSettings(req.session.userId!)
  await prisma.userSettings.update({
    where: { userId: req.session.userId! },
    data: { avatarData: bytes, avatarMimeType: match[1] },
  })
  res.json({ message: 'تصویر پروفایل ذخیره شد.' })
}

export async function removeAvatar(req: Request, res: Response) {
  await ensureSettings(req.session.userId!)
  await prisma.userSettings.update({
    where: { userId: req.session.userId! },
    data: { avatarData: null, avatarMimeType: null },
  })
  res.status(204).send()
}

export async function changePassword(req: Request, res: Response) {
  const data = passwordSchema.parse(req.body)
  const userId = req.session.userId!
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } })
  if (!user || !(await bcrypt.compare(data.currentPassword, user.passwordHash))) {
    throw httpError(400, 'رمز عبور فعلی نادرست است.')
  }
  if (await bcrypt.compare(data.newPassword, user.passwordHash)) {
    throw httpError(400, 'رمز عبور جدید باید با رمز فعلی متفاوت باشد.')
  }

  const passwordHash = await bcrypt.hash(data.newPassword, 12)
  const [auth] = await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } })
    const updated = await tx.$queryRaw<Array<{ authVersion: number }>>`
      UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE id = ${userId}
      RETURNING "authVersion"
    `
    await tx.$executeRaw`DELETE FROM "session" WHERE sess ->> 'userId' = ${userId}`
    return updated
  })
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error)
      req.session.userId = userId
      req.session.authVersion = auth.authVersion
      req.session.csrfToken = randomBytes(32).toString('hex')
      req.session.save((saveError) => saveError ? reject(saveError) : resolve())
    })
  })
  res.json({ message: 'رمز عبور با موفقیت تغییر کرد.', csrfToken: req.session.csrfToken })
}

function reminderDate(dueDate: Date, days: number) {
  return new Date(Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate() - days, 12))
}

export async function getNotifications(req: Request, res: Response) {
  const userId = req.session.userId!
  const settings = await ensureSettings(userId)
  const [checks, installments, records] = await Promise.all([
    settings.checkRemindersEnabled ? prisma.financialCheck.findMany({ where: { userId } }) : Promise.resolve([]),
    settings.installmentRemindersEnabled ? prisma.installment.findMany({ where: { userId, status: { not: 'PAID' } }, include: { plan: { select: { title: true } } } }) : Promise.resolve([]),
    settings.debtRemindersEnabled || settings.receivableRemindersEnabled ? prisma.financialRecord.findMany({ where: { userId } }) : Promise.resolve([]),
  ])

  const sources: Array<{
    sourceType: 'CHECK' | 'INSTALLMENT' | 'DEBT' | 'RECEIVABLE'
    sourceId: string
    scheduledFor: Date
    title: string
    amount: bigint
    status: string
    dueDate: Date
  }> = []

  checks.forEach((item) => {
    if (terminalCheckStatuses.includes(item.status)) return
    const days = settings.checkReminderDays
    if (!allowedReminderDays.has(days)) return
    sources.push({ sourceType: 'CHECK', sourceId: item.id, scheduledFor: reminderDate(item.dueDate, days), title: item.title, amount: item.amount, status: item.status, dueDate: item.dueDate })
  })
  installments.forEach((item) => {
    const days = settings.installmentReminderDays
    if (!allowedReminderDays.has(days)) return
    sources.push({ sourceType: 'INSTALLMENT', sourceId: item.id, scheduledFor: reminderDate(item.dueDate, days), title: `${item.plan.title} - قسط ${item.number}`, amount: item.amount, status: item.status, dueDate: item.dueDate })
  })
  records.forEach((item) => {
    if (terminalRecordStatuses.includes(item.status)) return
    const enabled = item.type === 'DEBT' ? settings.debtRemindersEnabled : settings.receivableRemindersEnabled
    const days = item.type === 'DEBT' ? settings.debtReminderDays : settings.receivableReminderDays
    if (!enabled || !allowedReminderDays.has(days)) return
    sources.push({ sourceType: item.type, sourceId: item.id, scheduledFor: reminderDate(item.dueDate, days), title: item.title, amount: item.amount, status: item.status, dueDate: item.dueDate })
  })

  if (sources.length) {
    await Promise.all(sources.map(async ({ sourceType, sourceId, scheduledFor }) => {
      const unique = { userId_sourceType_sourceId: { userId, sourceType, sourceId } }
      const notification = await prisma.inAppNotification.upsert({
        where: unique,
        create: { userId, sourceType, sourceId, scheduledFor },
        update: {},
      })
      if (notification.scheduledFor.getTime() !== scheduledFor.getTime()) {
        await prisma.inAppNotification.update({
          where: { id: notification.id },
          data: { scheduledFor, readAt: null },
        })
      }
    }))
  }

  const today = new Date()
  today.setUTCHours(23, 59, 59, 999)
  const bySource = new Map(sources.map((source) => [`${source.sourceType}:${source.sourceId}`, source]))
  const notifications = sources.length ? await prisma.inAppNotification.findMany({
    where: {
      userId,
      scheduledFor: { lte: today },
      OR: sources.map(({ sourceType, sourceId }) => ({ sourceType, sourceId })),
    },
    orderBy: [{ readAt: 'asc' }, { scheduledFor: 'desc' }],
    take: 100,
  }) : []

  res.json({ notifications: notifications.flatMap((notification) => {
    const source = bySource.get(`${notification.sourceType}:${notification.sourceId}`)
    if (!source) return []
    return [{
      id: notification.id,
      title: source.title,
      amount: Number(source.amount),
      type: notification.sourceType,
      status: source.status,
      dueDate: source.dueDate.toISOString(),
      scheduledFor: notification.scheduledFor.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
      createdAt: notification.createdAt.toISOString(),
    }]
  }) })
}

export async function markNotificationRead(req: Request, res: Response) {
  const notificationId = String(req.params.id)
  const notification = await prisma.inAppNotification.findFirst({
    where: { id: notificationId, userId: req.session.userId! },
    select: { id: true, readAt: true },
  })
  if (!notification) throw httpError(404, 'اعلان پیدا نشد.')
  const updated = notification.readAt ? notification : await prisma.inAppNotification.update({
    where: { id: notification.id },
    data: { readAt: new Date() },
    select: { id: true, readAt: true },
  })
  res.json({ id: updated.id, readAt: updated.readAt?.toISOString() ?? null })
}
