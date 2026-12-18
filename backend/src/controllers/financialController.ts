import type { Request, Response } from 'express'
import * as jalaali from 'jalaali-js'
import { z } from 'zod'
import { prisma } from '../config/database.js'
import { httpError } from '../middleware/errorHandler.js'

const jalaliDatePattern = /^\d{4}\/\d{1,2}\/\d{1,2}$/
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
  })
}

const moneySchema = z.coerce.number().int().positive().max(9007199254740991)
const jalaliOrIsoDateSchema = z.string().trim().transform(toAsciiDigits).refine((value) => jalaliDatePattern.test(value) || isoDatePattern.test(value), 'تاریخ نامعتبر است.')

function parseDate(value: string): Date {
  let year: number
  let month: number
  let day: number

  if (jalaliDatePattern.test(value)) {
    const parts = value.split('/').map(Number)
    const converted = jalaali.toGregorian(parts[0], parts[1], parts[2])
    year = converted.gy
    month = converted.gm
    day = converted.gd
  } else if (isoDatePattern.test(value)) {
    const parts = value.split('-').map(Number)
    year = parts[0]
    month = parts[1]
    day = parts[2]
  } else {
    throw httpError(400, 'فرمت تاریخ معتبر نیست.')
  }

  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  if (Number.isNaN(date.getTime())) throw httpError(400, 'تاریخ نامعتبر است.')
  return date
}

function toJalaliDate(date: Date): string {
  const converted = jalaali.toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
  return `${converted.jy}/${String(converted.jm).padStart(2, '0')}/${String(converted.jd).padStart(2, '0')}`
}

function startOfToday(): Date {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0))
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000)
}

function addJalaliMonths(date: Date, monthsToAdd: number): Date {
  const source = jalaali.toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
  let targetMonth = source.jm - 1 + monthsToAdd
  let targetYear = source.jy + Math.floor(targetMonth / 12)
  targetMonth = targetMonth % 12 + 1
  if (targetMonth < 1) targetMonth += 12
  const maxDay = jalaali.jalaaliMonthLength(targetYear, targetMonth)
  const targetDay = Math.min(source.jd, maxDay)
  const converted = jalaali.toGregorian(targetYear, targetMonth, targetDay)
  return new Date(Date.UTC(converted.gy, converted.gm - 1, converted.gd, 12, 0, 0))
}

function numberAmount(value: bigint): number {
  return Number(value)
}

const checkSchema = z.object({
  title: z.string().trim().min(2).max(150),
  amount: moneySchema,
  type: z.enum(['PAYABLE', 'RECEIVABLE']),
  issueDate: jalaliOrIsoDateSchema,
  dueDate: jalaliOrIsoDateSchema,
  partyName: z.string().trim().min(2).max(150),
  checkNumber: z.string().trim().max(50).optional().default(''),
  bankName: z.string().trim().min(2).max(100),
  accountReference: z.string().trim().max(100).optional().default(''),
  description: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['WAITING_PAYMENT', 'PAID', 'CANCELLED', 'WAITING_COLLECTION', 'COLLECTED', 'RETURNED']).optional(),
})

const loanSchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.enum(['BANK_LOAN', 'INSTALLMENT_PURCHASE', 'OTHER']),
  bankOrStoreName: z.string().trim().max(150).optional().default(''),
  totalAmount: moneySchema,
  installmentCount: z.coerce.number().int().min(1).max(360),
  startDate: jalaliOrIsoDateSchema,
  description: z.string().trim().max(1000).optional().default(''),
  installments: z.array(z.object({
    amount: moneySchema,
    dueDate: jalaliOrIsoDateSchema,
    description: z.string().trim().max(500).optional().default(''),
  })).max(360).optional(),
})

const installmentUpdateSchema = z.object({
  amount: moneySchema.optional(),
  dueDate: jalaliOrIsoDateSchema.optional(),
  status: z.enum(['UNPAID', 'PAID', 'OVERDUE']).optional(),
  paidAt: jalaliOrIsoDateSchema.optional().nullable(),
  description: z.string().trim().max(500).optional(),
})

const recordSchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.enum(['DEBT', 'RECEIVABLE']),
  counterparty: z.string().trim().min(2).max(150),
  amount: moneySchema,
  recordedAt: jalaliOrIsoDateSchema.optional(),
  dueDate: jalaliOrIsoDateSchema,
  description: z.string().trim().max(1000).optional().default(''),
  status: z.enum(['UNPAID', 'PAID', 'UNRECEIVED', 'RECEIVED', 'CANCELLED']).optional(),
})

const transactionSchema = z.object({
  amount: moneySchema,
  transactedAt: jalaliOrIsoDateSchema.optional(),
  description: z.string().trim().max(500).optional().default(''),
})

function checkDto(check: {
  id: string; title: string; amount: bigint; type: string; issueDate: Date; dueDate: Date;
  partyName: string; checkNumber: string | null; bankName: string; accountReference: string | null;
  description: string | null; status: string; createdAt: Date; updatedAt: Date
}) {
  return {
    ...check,
    amount: numberAmount(check.amount),
    issueDateJalali: toJalaliDate(check.issueDate),
    dueDateJalali: toJalaliDate(check.dueDate),
  }
}

function installmentDto(installment: {
  id: string; number: number; amount: bigint; dueDate: Date; status: string; paidAt: Date | null; description: string | null
}) {
  return {
    ...installment,
    amount: numberAmount(installment.amount),
    dueDateJalali: toJalaliDate(installment.dueDate),
    paidAtJalali: installment.paidAt ? toJalaliDate(installment.paidAt) : null,
  }
}

async function recordRemaining(recordId: string, type: 'DEBT' | 'RECEIVABLE') {
  const record = await prisma.financialRecord.findUnique({
    where: { id: recordId },
    include: { transactions: true },
  })
  if (!record) throw httpError(404, 'بدهی یا طلب پیدا نشد.')
  const paid = record.transactions.reduce((sum, transaction) => sum + transaction.amount, 0n)
  return { record, remaining: record.amount - paid, paid }
}

export async function listChecks(req: Request, res: Response) {
  const userId = req.session.userId!
  const checks = await prisma.financialCheck.findMany({
    where: { userId },
    orderBy: { dueDate: 'asc' },
  })
  res.json({ checks: checks.map(checkDto) })
}

export async function createCheck(req: Request, res: Response) {
  const data = checkSchema.parse(req.body)
  let status = data.status
  if (!status) status = data.type === 'PAYABLE' ? 'WAITING_PAYMENT' : 'WAITING_COLLECTION'

  const check = await prisma.financialCheck.create({
    data: {
      userId: req.session.userId!,
      title: data.title,
      amount: BigInt(data.amount),
      type: data.type,
      issueDate: parseDate(data.issueDate),
      dueDate: parseDate(data.dueDate),
      partyName: data.partyName,
      checkNumber: data.checkNumber || null,
      bankName: data.bankName,
      accountReference: data.accountReference || null,
      description: data.description || null,
      status,
    },
  })
  res.status(201).json({ check: checkDto(check) })
}

export async function updateCheck(req: Request, res: Response) {
  const userId = req.session.userId!
  const data = checkSchema.parse(req.body)
  const owned = await prisma.financialCheck.findFirst({ where: { id: String(req.params.id), userId } })
  if (!owned) throw httpError(404, 'چک پیدا نشد.')

  const check = await prisma.financialCheck.update({
    where: { id: owned.id },
    data: {
      title: data.title,
      amount: BigInt(data.amount),
      type: data.type,
      issueDate: parseDate(data.issueDate),
      dueDate: parseDate(data.dueDate),
      partyName: data.partyName,
      checkNumber: data.checkNumber || null,
      bankName: data.bankName,
      accountReference: data.accountReference || null,
      description: data.description || null,
      status: data.status ?? owned.status,
    },
  })
  res.json({ check: checkDto(check) })
}

export async function deleteCheck(req: Request, res: Response) {
  const owned = await prisma.financialCheck.findFirst({ where: { id: String(req.params.id), userId: req.session.userId } })
  if (!owned) throw httpError(404, 'چک پیدا نشد.')
  await prisma.financialCheck.delete({ where: { id: owned.id } })
  res.status(204).send()
}

export async function listLoans(req: Request, res: Response) {
  const plans = await prisma.loanPlan.findMany({
    where: { userId: req.session.userId },
    include: { installments: { orderBy: { number: 'asc' } } },
    orderBy: { startDate: 'desc' },
  })
  res.json({ plans: plans.map((plan) => ({
    ...plan,
    totalAmount: numberAmount(plan.totalAmount),
    startDateJalali: toJalaliDate(plan.startDate),
    installments: plan.installments.map(installmentDto),
  })) })
}

export async function createLoan(req: Request, res: Response) {
  const data = loanSchema.parse(req.body)
  const startDate = parseDate(data.startDate)
  const baseAmount = BigInt(data.totalAmount) / BigInt(data.installmentCount)
  const remainder = BigInt(data.totalAmount) % BigInt(data.installmentCount)

  if (data.installments?.length) {
    const sum = data.installments.reduce((current, item) => current + BigInt(item.amount), 0n)
    if (sum !== BigInt(data.totalAmount)) throw httpError(400, 'جمع مبالغ اقساط باید برابر مبلغ کل قرارداد باشد.')
    if (data.installments.length !== data.installmentCount) throw httpError(400, 'تعداد اقساط باید با تعداد وارد‌شده برابر باشد.')
  }

  const plan = await prisma.$transaction(async (tx) => {
    const created = await tx.loanPlan.create({
      data: {
        userId: req.session.userId!,
        title: data.title,
        type: data.type,
        bankOrStoreName: data.bankOrStoreName || null,
        totalAmount: BigInt(data.totalAmount),
        installmentCount: data.installmentCount,
        startDate,
        description: data.description || null,
      },
    })

    await tx.installment.createMany({
      data: Array.from({ length: data.installmentCount }, (_, index) => {
        const manual = data.installments?.[index]
        const amount = manual ? BigInt(manual.amount) : (baseAmount + (index === data.installmentCount - 1 ? remainder : 0n))
        const dueDate = manual ? parseDate(manual.dueDate) : addJalaliMonths(startDate, index)
        return {
          userId: req.session.userId!,
          planId: created.id,
          number: index + 1,
          amount,
          dueDate,
          description: manual?.description || null,
        }
      }),
    })
    return created
  })

  const result = await prisma.loanPlan.findUnique({
    where: { id: plan.id },
    include: { installments: { orderBy: { number: 'asc' } } },
  })
  if (!result) throw httpError(404, 'قرارداد اقساطی پیدا نشد.')
  res.status(201).json({ plan: { ...result, totalAmount: numberAmount(result.totalAmount), startDateJalali: toJalaliDate(result.startDate), installments: result.installments.map(installmentDto) } })
}

export async function updateLoan(req: Request, res: Response) {
  const data = loanSchema.omit({ installments: true }).parse(req.body)
  const owned = await prisma.loanPlan.findFirst({ where: { id: String(req.params.id), userId: req.session.userId } })
  if (!owned) throw httpError(404, 'قرارداد اقساطی پیدا نشد.')

  const plan = await prisma.loanPlan.update({
    where: { id: owned.id },
    data: {
      title: data.title,
      type: data.type,
      bankOrStoreName: data.bankOrStoreName || null,
      totalAmount: BigInt(data.totalAmount),
      installmentCount: data.installmentCount,
      startDate: parseDate(data.startDate),
      description: data.description || null,
    },
  })
  res.json({ plan: { ...plan, totalAmount: numberAmount(plan.totalAmount), startDateJalali: toJalaliDate(plan.startDate) } })
}

export async function deleteLoan(req: Request, res: Response) {
  const owned = await prisma.loanPlan.findFirst({ where: { id: String(req.params.id), userId: req.session.userId } })
  if (!owned) throw httpError(404, 'قرارداد اقساطی پیدا نشد.')
  await prisma.loanPlan.delete({ where: { id: owned.id } })
  res.status(204).send()
}

export async function updateInstallment(req: Request, res: Response) {
  const data = installmentUpdateSchema.parse(req.body)
  const planId = String(req.params.planId)
  const installmentId = String(req.params.installmentId)
  const owned = await prisma.installment.findFirst({
    where: { id: installmentId, planId, userId: req.session.userId },
  })
  if (!owned) throw httpError(404, 'قسط پیدا نشد.')

  const installment = await prisma.installment.update({
    where: { id: owned.id },
    data: {
      amount: data.amount !== undefined ? BigInt(data.amount) : undefined,
      dueDate: data.dueDate ? parseDate(data.dueDate) : undefined,
      status: data.status,
      paidAt: data.paidAt === null ? null : data.paidAt ? parseDate(data.paidAt) : data.status === 'PAID' ? new Date() : undefined,
      description: data.description,
    },
  })
  res.json({ installment: installmentDto(installment) })
}

export async function listRecords(req: Request, res: Response) {
  const records = await prisma.financialRecord.findMany({
    where: { userId: req.session.userId },
    include: { transactions: { orderBy: { transactedAt: 'desc' } } },
    orderBy: { dueDate: 'asc' },
  })
  res.json({ records: records.map((record) => {
    const paid = record.transactions.reduce((sum, item) => sum + item.amount, 0n)
    return {
      ...record,
      amount: numberAmount(record.amount),
      paidAmount: numberAmount(paid),
      remainingAmount: numberAmount(record.amount - paid),
      recordedAtJalali: toJalaliDate(record.recordedAt),
      dueDateJalali: toJalaliDate(record.dueDate),
      transactions: record.transactions.map((transaction) => ({
        ...transaction,
        amount: numberAmount(transaction.amount),
        transactedAtJalali: toJalaliDate(transaction.transactedAt),
      })),
    }
  }) })
}

export async function createRecord(req: Request, res: Response) {
  const data = recordSchema.parse(req.body)
  const record = await prisma.financialRecord.create({
    data: {
      userId: req.session.userId!,
      title: data.title,
      type: data.type,
      counterparty: data.counterparty,
      amount: BigInt(data.amount),
      recordedAt: data.recordedAt ? parseDate(data.recordedAt) : new Date(),
      dueDate: parseDate(data.dueDate),
      description: data.description || null,
      status: data.status ?? (data.type === 'DEBT' ? 'UNPAID' : 'UNRECEIVED'),
    },
  })
  res.status(201).json({ record: { ...record, amount: numberAmount(record.amount), paidAmount: 0, remainingAmount: numberAmount(record.amount), recordedAtJalali: toJalaliDate(record.recordedAt), dueDateJalali: toJalaliDate(record.dueDate), transactions: [] } })
}

export async function updateRecord(req: Request, res: Response) {
  const data = recordSchema.parse(req.body)
  const owned = await prisma.financialRecord.findFirst({ where: { id: String(req.params.id), userId: req.session.userId } })
  if (!owned) throw httpError(404, 'بدهی یا طلب پیدا نشد.')

  const record = await prisma.financialRecord.update({
    where: { id: owned.id },
    data: {
      title: data.title,
      type: data.type,
      counterparty: data.counterparty,
      amount: BigInt(data.amount),
      recordedAt: data.recordedAt ? parseDate(data.recordedAt) : owned.recordedAt,
      dueDate: parseDate(data.dueDate),
      description: data.description || null,
      status: data.status ?? owned.status,
    },
  })
  res.json({ record: { ...record, amount: numberAmount(record.amount), recordedAtJalali: toJalaliDate(record.recordedAt), dueDateJalali: toJalaliDate(record.dueDate) } })
}

export async function deleteRecord(req: Request, res: Response) {
  const owned = await prisma.financialRecord.findFirst({ where: { id: String(req.params.id), userId: req.session.userId } })
  if (!owned) throw httpError(404, 'بدهی یا طلب پیدا نشد.')
  await prisma.financialRecord.delete({ where: { id: owned.id } })
  res.status(204).send()
}

export async function createRecordTransaction(req: Request, res: Response) {
  const data = transactionSchema.parse(req.body)
  const recordId = String(req.params.id)
  const owned = await prisma.financialRecord.findFirst({
    where: { id: recordId, userId: req.session.userId },
  })
  if (!owned) throw httpError(404, 'بدهی یا طلب پیدا نشد.')

  const state = await recordRemaining(recordId, owned.type)
  if (BigInt(data.amount) > state.remaining) throw httpError(400, 'مبلغ پرداخت یا دریافت بیش از مانده مورد است.')

  const result = await prisma.$transaction(async (tx) => {
    const transaction = await tx.financialTransaction.create({
      data: {
        userId: req.session.userId!,
        recordId,
        amount: BigInt(data.amount),
        transactedAt: data.transactedAt ? parseDate(data.transactedAt) : new Date(),
        description: data.description || null,
      },
    })
    const nextRemaining = state.remaining - BigInt(data.amount)
    await tx.financialRecord.update({
      where: { id: recordId },
      data: {
        status: nextRemaining === 0n
          ? (owned.type === 'DEBT' ? 'PAID' : 'RECEIVED')
          : (owned.type === 'DEBT' ? 'UNPAID' : 'UNRECEIVED'),
      },
    })
    return transaction
  })

  res.status(201).json({ transaction: { ...result, amount: numberAmount(result.amount), transactedAtJalali: toJalaliDate(result.transactedAt) } })
}

export async function getDashboard(req: Request, res: Response) {
  const userId = req.session.userId!
  const [checks, installments, records] = await Promise.all([
    prisma.financialCheck.findMany({ where: { userId } }),
    prisma.installment.findMany({ where: { userId }, include: { plan: true } }),
    prisma.financialRecord.findMany({ where: { userId }, include: { transactions: true } }),
  ])

  const today = startOfToday()
  const totalCheck = checks.length
  const payableCheck = checks.filter((item) => item.type === 'PAYABLE').length
  const receivableCheck = checks.filter((item) => item.type === 'RECEIVABLE').length
  const unpaidInstallments = installments.filter((item) => item.status !== 'PAID')

  const debtRecords = records.filter((item) => item.type === 'DEBT' && item.status !== 'CANCELLED')
  const receivableRecords = records.filter((item) => item.type === 'RECEIVABLE' && item.status !== 'CANCELLED')
  const debtRemaining = debtRecords.reduce((sum, record) => {
    const paid = record.transactions.reduce((current, item) => current + item.amount, 0n)
    return sum + (record.amount - paid)
  }, 0n)
  const receivableRemaining = receivableRecords.reduce((sum, record) => {
    const received = record.transactions.reduce((current, item) => current + item.amount, 0n)
    return sum + (record.amount - received)
  }, 0n)

  const dueByToday = [
    ...checks.filter((item) => item.dueDate <= today && !['PAID', 'COLLECTED', 'CANCELLED', 'RETURNED'].includes(item.status)).map((item) => Number(item.amount)),
    ...installments.filter((item) => item.dueDate <= today && item.status !== 'PAID').map((item) => Number(item.amount)),
  ]
  const overdue = [
    ...checks.filter((item) => item.dueDate < today && !['PAID', 'COLLECTED', 'CANCELLED', 'RETURNED'].includes(item.status)).map((item) => Number(item.amount)),
    ...installments.filter((item) => item.dueDate < today && item.status !== 'PAID').map((item) => Number(item.amount)),
  ]

  res.json({
    summary: {
      totalChecks: totalCheck,
      payableChecks: payableCheck,
      receivableChecks: receivableCheck,
      unpaidInstallments: unpaidInstallments.length,
      unpaidDebt: numberAmount(debtRemaining),
      unpaidReceivables: numberAmount(receivableRemaining),
      duePayments: dueByToday.reduce((sum, amount) => sum + amount, 0),
      overduePayments: overdue.reduce((sum, amount) => sum + amount, 0),
    },
  })
}

export async function getCalendar(req: Request, res: Response) {
  const year = Number(req.query.year)
  const month = Number(req.query.month)
  const calendarType = req.query.calendarType === 'GREGORIAN' ? 'GREGORIAN' : 'JALALI'
  if (!Number.isInteger(year) || year < 1 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw httpError(400, 'سال و ماه تقویم نامعتبر است.')
  }
  const firstGregorian = calendarType === 'JALALI' ? jalaali.toGregorian(year, month, 1) : { gy: year, gm: month, gd: 1 }
  const lastDay = calendarType === 'JALALI' ? jalaali.jalaaliMonthLength(year, month) : new Date(Date.UTC(year, month, 0)).getUTCDate()
  const lastGregorian = calendarType === 'JALALI' ? jalaali.toGregorian(year, month, lastDay) : { gy: year, gm: month, gd: lastDay }
  const from = new Date(Date.UTC(firstGregorian.gy, firstGregorian.gm - 1, firstGregorian.gd, 0, 0, 0))
  const to = new Date(Date.UTC(lastGregorian.gy, lastGregorian.gm - 1, lastGregorian.gd, 23, 59, 59, 999))
  const userId = req.session.userId!

  const [checks, installments, records] = await Promise.all([
    prisma.financialCheck.findMany({ where: { userId, dueDate: { gte: from, lte: to } } }),
    prisma.installment.findMany({ where: { userId, dueDate: { gte: from, lte: to } }, include: { plan: true } }),
    prisma.financialRecord.findMany({ where: { userId, dueDate: { gte: from, lte: to } } }),
  ])

  const days: Record<string, Array<{ id: string; title: string; amount: number; type: string; status: string }>> = {}
  const add = (date: Date, item: { id: string; title: string; amount: bigint | number; type: string; status: string }) => {
    const key = calendarType === 'JALALI'
      ? toJalaliDate(date)
      : `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
    ;(days[key] ??= []).push({ id: item.id, title: item.title, amount: typeof item.amount === 'bigint' ? numberAmount(item.amount) : item.amount, type: item.type, status: item.status })
  }
  checks.forEach((item) => add(item.dueDate, { id: item.id, title: item.title, amount: item.amount, type: item.type === 'PAYABLE' ? 'چک پرداختنی' : 'چک دریافتی', status: item.status }))
  installments.forEach((item) => add(item.dueDate, { id: item.id, title: `${item.plan.title} - قسط ${item.number}`, amount: item.amount, type: 'قسط', status: item.status }))
  records.forEach((item) => add(item.dueDate, { id: item.id, title: item.title, amount: item.amount, type: item.type === 'DEBT' ? 'بدهی' : 'طلب', status: item.status }))

  res.json({ year, month, calendarType, days })
}

export async function getReminders(req: Request, res: Response) {
  const userId = req.session.userId!
  const today = startOfToday()
  const inSeven = addDays(today, 7)
  const settings = await prisma.userSettings.upsert({ where: { userId }, create: { userId }, update: {} })
  const [checks, installments, records] = await Promise.all([
    settings.checkRemindersEnabled ? prisma.financialCheck.findMany({ where: { userId } }) : Promise.resolve([]),
    settings.installmentRemindersEnabled ? prisma.installment.findMany({ where: { userId, status: { not: 'PAID' } }, include: { plan: true } }) : Promise.resolve([]),
    settings.debtRemindersEnabled || settings.receivableRemindersEnabled ? prisma.financialRecord.findMany({ where: { userId } }) : Promise.resolve([]),
  ])

  type Reminder = { id: string; title: string; amount: number; type: string; dueDate: string; status: string }
  const reminders: Reminder[] = []

  checks.forEach((item) => {
    if (!['PAID', 'COLLECTED', 'CANCELLED', 'RETURNED'].includes(item.status)) {
      reminders.push({ id: item.id, title: item.title, amount: numberAmount(item.amount), type: item.type === 'PAYABLE' ? 'چک پرداختنی' : 'چک دریافتی', dueDate: toJalaliDate(item.dueDate), status: item.status })
    }
  })
  installments.forEach((item) => {
    reminders.push({ id: item.id, title: `${item.plan.title} - قسط ${item.number}`, amount: numberAmount(item.amount), type: 'قسط', dueDate: toJalaliDate(item.dueDate), status: item.status })
  })
  records.forEach((item) => {
    const enabled = item.type === 'DEBT' ? settings.debtRemindersEnabled : settings.receivableRemindersEnabled
    if (enabled && !['PAID', 'RECEIVED', 'CANCELLED'].includes(item.status)) {
      reminders.push({ id: item.id, title: item.title, amount: numberAmount(item.amount), type: item.type === 'DEBT' ? 'بدهی' : 'طلب', dueDate: toJalaliDate(item.dueDate), status: item.status })
    }
  })

  const withDates = reminders.map((item) => {
    const [jy, jm, jd] = item.dueDate.split('/').map(Number)
    const gregorian = jalaali.toGregorian(jy, jm, jd)
    return { ...item, date: new Date(Date.UTC(gregorian.gy, gregorian.gm - 1, gregorian.gd, 12, 0, 0)) }
  })

  res.json({
    today: withDates.filter((item) => item.date.getTime() === today.getTime()).map(({ date: _date, ...item }) => item),
    tomorrow: withDates.filter((item) => item.date.getTime() === addDays(today, 1).getTime()).map(({ date: _date, ...item }) => item),
    next7Days: withDates.filter((item) => item.date > addDays(today, 1) && item.date <= inSeven).map(({ date: _date, ...item }) => item),
    overdue: withDates.filter((item) => item.date < today).map(({ date: _date, ...item }) => item),
  })
}
