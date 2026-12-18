import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import * as DatePickerModule from 'react-multi-date-picker'
import DateObjectModule from 'react-date-object'
import persian from 'react-date-object/calendars/persian'
import persian_fa from 'react-date-object/locales/persian_fa'
import type { UserSettings } from './types/settings'
import gregorian from 'react-date-object/calendars/gregorian'
import gregorian_en from 'react-date-object/locales/gregorian_en'
import gregorian_fa from 'react-date-object/locales/gregorian_fa'
import persian_en from 'react-date-object/locales/persian_en'
import { currentCalendarMonth, formatDate, formatMoney as formatLocalizedMoney, formatNumber, getCalendarMonth, getCalendarMonthLabel, toGregorianDate } from './utils/locale'
import {
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Filter,
  Landmark,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  WalletCards,
  X,
  XCircle,
} from 'lucide-react'

export type FinancialRequest = (path: string, options?: RequestInit, token?: string) => Promise<unknown>

type Summary = {
  totalChecks: number
  payableChecks: number
  receivableChecks: number
  unpaidInstallments: number
  unpaidDebt: number
  unpaidReceivables: number
  duePayments: number
  overduePayments: number
}

type FinancialCheck = {
  id: string
  title: string
  amount: number
  type: 'PAYABLE' | 'RECEIVABLE'
  issueDateJalali: string
  dueDateJalali: string
  partyName: string
  checkNumber: string | null
  bankName: string
  accountReference: string | null
  description: string | null
  status: string
}

type Installment = {
  id: string
  number: number
  amount: number
  dueDateJalali: string
  status: 'UNPAID' | 'PAID' | 'OVERDUE'
  paidAtJalali: string | null
  description: string | null
}

type LoanPlan = {
  id: string
  title: string
  type: 'BANK_LOAN' | 'INSTALLMENT_PURCHASE' | 'OTHER'
  bankOrStoreName: string | null
  totalAmount: number
  installmentCount: number
  startDateJalali: string
  description: string | null
  installments: Installment[]
}

type FinancialRecord = {
  id: string
  title: string
  type: 'DEBT' | 'RECEIVABLE'
  counterparty: string
  amount: number
  paidAmount: number
  remainingAmount: number
  recordedAtJalali: string
  dueDateJalali: string
  description: string | null
  status: string
  transactions: Array<{ id: string; amount: number; transactedAtJalali: string; description: string | null }>
}

type Reminder = { id: string; title: string; amount: number; type: string; dueDate: string; status: string }

type Props = {
  apiUrl: string
  authenticatedRequest: FinancialRequest
  initialTab: 'overview' | 'checks' | 'loans' | 'records' | 'calendar'
  preferences: UserSettings
}

const emptyCheck = {
  id: '', title: '', amount: '', type: 'PAYABLE' as 'PAYABLE' | 'RECEIVABLE',
  issueDate: '', dueDate: '', partyName: '', checkNumber: '', bankName: '', accountReference: '', description: '',
  status: '',
}

const emptyLoan = {
  id: '', title: '', type: 'BANK_LOAN' as 'BANK_LOAN' | 'INSTALLMENT_PURCHASE' | 'OTHER',
  bankOrStoreName: '', totalAmount: '', installmentCount: '12', startDate: '', description: '',
}

const emptyRecord = {
  id: '', title: '', type: 'DEBT' as 'DEBT' | 'RECEIVABLE', counterparty: '', amount: '',
  recordedAt: '', dueDate: '', description: '', status: '',
}

function toAsciiDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
  })
}

function numericValue(value: string) {
  return Number(toAsciiDigits(value).replace(/[٬,]/g, '').trim())
}

function JalaliDatePicker({ value, onChange, label, preferences }: { value: string; onChange: (value: string) => void; label: string; preferences: UserSettings }) {
  const pickerRef = useRef<(HTMLDivElement & { closeCalendar: () => void }) | null>(null)
  const isGregorian = preferences.calendarType === 'GREGORIAN'
  const pickerCalendar = isGregorian ? gregorian : persian
  const pickerLocale = isGregorian
    ? preferences.numberFormat === 'ENGLISH' ? gregorian_en : gregorian_fa
    : preferences.numberFormat === 'ENGLISH' ? persian_en : persian_fa
  const dateFormat = isGregorian ? 'YYYY-MM-DD' : 'YYYY/MM/DD'
  let dateValue: JalaliDateObject | undefined
  if (value) {
    try {
      let pickerValue = value
      if (isGregorian) {
        const gregorianValue = toGregorianDate(value)
        pickerValue = gregorianValue?.toISOString().slice(0, 10) ?? value
      }
      dateValue = new ResolvedDateObject({ date: pickerValue, format: dateFormat, calendar: pickerCalendar, locale: pickerLocale }) as JalaliDateObject
    } catch {
      dateValue = undefined
    }
  }

  return (
    <label className="financial-field">
      <span>{label}</span>
      <ResolvedDatePicker
        ref={pickerRef}
        value={dateValue}
        onChange={(date: JalaliDateObject | null) => {
          onChange(date ? toAsciiDigits(date.format(dateFormat)) : '')
          window.requestAnimationFrame(() => pickerRef.current?.closeCalendar())
        }}
        format={dateFormat}
        calendar={pickerCalendar}
        locale={pickerLocale}
        inputClass="jalali-date-input"
        containerClassName="jalali-date-container"
        calendarPosition="bottom-right"
        placeholder="۱۴۰۵/۱۰/۲۵"
      />
    </label>
  )
}

function unwrapModuleDefault<T>(moduleValue: unknown): T {
  let current = moduleValue
  for (let index = 0; index < 3; index += 1) {
    if (typeof current === 'function') return current as T
    if (typeof current !== 'object' || current === null) break
    const candidate = (current as { default?: unknown }).default
    if (!candidate) break
    current = candidate
  }
  return current as T
}

const ResolvedDatePicker = unwrapModuleDefault<ComponentType<Record<string, unknown>>>(DatePickerModule)
const ResolvedDateObject = unwrapModuleDefault<new (options: Record<string, unknown>) => unknown>(DateObjectModule)

type JalaliDateObject = { format: (format: string) => string }

export default function FinancialModule({ apiUrl, authenticatedRequest, initialTab, preferences }: Props) {
  function formatMoney(value: number) {
    return formatLocalizedMoney(value, preferences)
  }

  const [tab, setTab] = useState<'overview' | 'checks' | 'loans' | 'records' | 'calendar'>(initialTab)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [checks, setChecks] = useState<FinancialCheck[]>([])
  const [loans, setLoans] = useState<LoanPlan[]>([])
  const [records, setRecords] = useState<FinancialRecord[]>([])
  const [reminders, setReminders] = useState<{ today: Reminder[]; tomorrow: Reminder[]; next7Days: Reminder[]; overdue: Reminder[] }>({ today: [], tomorrow: [], next7Days: [], overdue: [] })
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  const [checkQuery, setCheckQuery] = useState('')
  const [checkTypeFilter, setCheckTypeFilter] = useState('ALL')
  const [checkStatusFilter, setCheckStatusFilter] = useState('ALL')
  const [recordQuery, setRecordQuery] = useState('')
  const [recordTypeFilter, setRecordTypeFilter] = useState('ALL')

  const [checkModal, setCheckModal] = useState(false)
  const [checkForm, setCheckForm] = useState({ ...emptyCheck })
  const [loanModal, setLoanModal] = useState(false)
  const [loanForm, setLoanForm] = useState({ ...emptyLoan })
  const [recordModal, setRecordModal] = useState(false)
  const [recordForm, setRecordForm] = useState({ ...emptyRecord })
  const [transactionModal, setTransactionModal] = useState(false)
  const [transactionRecord, setTransactionRecord] = useState<FinancialRecord | null>(null)
  const [transactionAmount, setTransactionAmount] = useState('')
  const [transactionDate, setTransactionDate] = useState('')
  const [installmentModal, setInstallmentModal] = useState(false)
  const [installmentPlanId, setInstallmentPlanId] = useState('')
  const [installmentForm, setInstallmentForm] = useState({ id: '', amount: '', dueDate: '', status: 'UNPAID', description: '' })

  const initialCalendarMonth = currentCalendarMonth(preferences.calendarType)
  const [calendarDate, setCalendarDate] = useState({ calendarType: preferences.calendarType, ...initialCalendarMonth })
  const activeCalendarMonth = calendarDate.calendarType === preferences.calendarType ? calendarDate : currentCalendarMonth(preferences.calendarType)
  const calendarYear = activeCalendarMonth.year
  const calendarMonth = activeCalendarMonth.month
  const [calendarDays, setCalendarDays] = useState<Record<string, Array<{ id: string, title: string, amount: number, type: string, status: string }>>>({})

  const loadFinancialData = useCallback(async () => {
    setLoading(true)
    try {
      const [dashboard, checksData, loansData, recordsData, remindersData, calendarData] = await Promise.all([
        fetch(`${apiUrl}/api/financial/dashboard`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { summary: null }),
        fetch(`${apiUrl}/api/financial/checks`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { checks: [] }),
        fetch(`${apiUrl}/api/financial/loans`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { plans: [] }),
        fetch(`${apiUrl}/api/financial/records`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { records: [] }),
        fetch(`${apiUrl}/api/financial/reminders`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { today: [], tomorrow: [], next7Days: [], overdue: [] }),
        fetch(`${apiUrl}/api/financial/calendar?year=${calendarYear}&month=${calendarMonth}&calendarType=${preferences.calendarType}`, { credentials: 'include' }).then((r) => r.ok ? r.json() : { days: {} }),
      ])
      setSummary(dashboard.summary)
      setChecks(checksData.checks)
      setLoans(loansData.plans)
      setRecords(recordsData.records)
      setReminders(remindersData)
      setCalendarDays(calendarData.days)
    } catch {
      setNotice('دریافت اطلاعات مالی ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [apiUrl, calendarYear, calendarMonth, preferences.calendarType])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFinancialData()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadFinancialData])

  async function refreshAfterChange() {
    setNotice('عملیات با موفقیت انجام شد.')
    await loadFinancialData()
  }

  function statusLabel(status: string) {
    const labels: Record<string, string> = {
      WAITING_PAYMENT: 'در انتظار پرداخت', PAID: 'پرداخت‌شده', CANCELLED: 'لغوشده',
      WAITING_COLLECTION: 'در انتظار وصول', COLLECTED: 'وصول‌شده', RETURNED: 'برگشت‌خورده',
      UNPAID: 'پرداخت‌نشده', OVERDUE: 'عقب‌افتاده', UNRECEIVED: 'دریافت‌نشده', RECEIVED: 'دریافت‌شده',
    }
    return labels[status] ?? status
  }

  function statusClass(status: string) {
    if (['PAID', 'COLLECTED', 'RECEIVED'].includes(status)) return 'status-badge success'
    if (['CANCELLED', 'RETURNED'].includes(status)) return 'status-badge danger'
    if (['OVERDUE'].includes(status)) return 'status-badge warning'
    return 'status-badge pending'
  }

  async function submitCheck(e: React.FormEvent) {
    e.preventDefault()
    try {
      await authenticatedRequest(checkForm.id ? `/api/financial/checks/${checkForm.id}` : '/api/financial/checks', {
        method: checkForm.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          title: checkForm.title, amount: numericValue(checkForm.amount), type: checkForm.type,
          issueDate: toAsciiDigits(checkForm.issueDate), dueDate: toAsciiDigits(checkForm.dueDate), partyName: checkForm.partyName,
          checkNumber: checkForm.checkNumber, bankName: checkForm.bankName, accountReference: checkForm.accountReference,
          description: checkForm.description, status: checkForm.status || undefined,
        }),
      })
      setCheckModal(false)
      setCheckForm({ ...emptyCheck })
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'ثبت چک ناموفق بود.') }
  }

  async function submitLoan(e: React.FormEvent) {
    e.preventDefault()
    try {
      await authenticatedRequest(loanForm.id ? `/api/financial/loans/${loanForm.id}` : '/api/financial/loans', {
        method: loanForm.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          title: loanForm.title, type: loanForm.type, bankOrStoreName: loanForm.bankOrStoreName,
          totalAmount: numericValue(loanForm.totalAmount), installmentCount: numericValue(loanForm.installmentCount),
          startDate: toAsciiDigits(loanForm.startDate), description: loanForm.description,
        }),
      })
      setLoanModal(false)
      setLoanForm({ ...emptyLoan })
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'ثبت وام ناموفق بود.') }
  }

  async function submitRecord(e: React.FormEvent) {
    e.preventDefault()
    try {
      await authenticatedRequest(recordForm.id ? `/api/financial/records/${recordForm.id}` : '/api/financial/records', {
        method: recordForm.id ? 'PUT' : 'POST',
        body: JSON.stringify({
          title: recordForm.title, type: recordForm.type, counterparty: recordForm.counterparty,
          amount: numericValue(recordForm.amount), recordedAt: recordForm.recordedAt ? toAsciiDigits(recordForm.recordedAt) : undefined,
          dueDate: toAsciiDigits(recordForm.dueDate), description: recordForm.description, status: recordForm.status || undefined,
        }),
      })
      setRecordModal(false)
      setRecordForm({ ...emptyRecord })
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'ثبت بدهی یا طلب ناموفق بود.') }
  }

  async function deleteItem(path: string, confirmText: string) {
    if (!window.confirm(confirmText)) return
    try {
      await authenticatedRequest(path, { method: 'DELETE' })
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'حذف ناموفق بود.') }
  }

  async function submitTransaction(e: React.FormEvent) {
    e.preventDefault()
    if (!transactionRecord) return
    try {
      await authenticatedRequest(`/api/financial/records/${transactionRecord.id}/transactions`, {
        method: 'POST',
        body: JSON.stringify({ amount: numericValue(transactionAmount), transactedAt: transactionDate ? toAsciiDigits(transactionDate) : undefined, description: '' }),
      })
      setTransactionModal(false)
      setTransactionAmount('')
      setTransactionDate('')
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'ثبت پرداخت یا دریافت ناموفق بود.') }
  }

  async function submitInstallment(e: React.FormEvent) {
    e.preventDefault()
    try {
      await authenticatedRequest(`/api/financial/loans/${installmentPlanId}/installments/${installmentForm.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          amount: numericValue(installmentForm.amount), dueDate: toAsciiDigits(installmentForm.dueDate),
          status: installmentForm.status, description: installmentForm.description,
          paidAt: installmentForm.status === 'PAID' ? (transactionDate ? toAsciiDigits(transactionDate) : undefined) : null,
        }),
      })
      setInstallmentModal(false)
      await refreshAfterChange()
    } catch (error) { setNotice(error instanceof Error ? error.message : 'ویرایش قسط ناموفق بود.') }
  }

  const filteredChecks = checks
    .filter((check) => checkTypeFilter === 'ALL' || check.type === checkTypeFilter)
    .filter((check) => checkStatusFilter === 'ALL' || check.status === checkStatusFilter)
    .filter((check) => {
      const query = checkQuery.trim().toLocaleLowerCase()
      if (!query) return true
      return [check.title, check.checkNumber ?? '', check.partyName, String(check.amount)].some((value) => value.toLocaleLowerCase().includes(query))
    })
    .sort((a, b) => a.dueDateJalali.localeCompare(b.dueDateJalali))

  const filteredRecords = records
    .filter((record) => recordTypeFilter === 'ALL' || record.type === recordTypeFilter)
    .filter((record) => {
      const query = recordQuery.trim().toLocaleLowerCase()
      if (!query) return true
      return [record.title, record.counterparty, String(record.amount)].some((value) => value.toLocaleLowerCase().includes(query))
    })

  const { monthLength, firstGregorian } = getCalendarMonth(calendarYear, calendarMonth, preferences.calendarType)
  const weekStartIndex = preferences.weekStartsOn === 'SATURDAY' ? 6 : preferences.weekStartsOn === 'MONDAY' ? 1 : 0
  const startOffset = (firstGregorian.getUTCDay() - weekStartIndex + 7) % 7
  const weekdayLabels = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه']
  const orderedWeekdayLabels = [...weekdayLabels.slice(weekStartIndex), ...weekdayLabels.slice(0, weekStartIndex)]

  function moveMonth(direction: number) {
    let month = calendarMonth + direction
    let year = calendarYear
    if (month > 12) { month = 1; year += 1 }
    if (month < 1) { month = 12; year -= 1 }
    setCalendarDate({ calendarType: preferences.calendarType, month, year })
  }

  return (
    <section className="financial-module">
      {notice && <div className="financial-notice" onClick={() => setNotice('')}><span>{notice}</span><X size={16} /></div>}

      <div className="financial-heading">
        <div>
          <span className="hero-label">مدیریت هوشمند دارایی و تعهدات</span>
          <h1>مدیریت مالی</h1>
        </div>
        <button className="primary-button" onClick={() => {
          if (tab === 'loans') {
            setLoanForm({ ...emptyLoan, startDate: '' })
            setLoanModal(true)
          } else if (tab === 'records') {
            setRecordForm({ ...emptyRecord, recordedAt: '', dueDate: '' })
            setRecordModal(true)
          } else {
            setCheckForm({ ...emptyCheck, issueDate: '', dueDate: '' })
            setCheckModal(true)
          }
        }}>
          <Plus size={17} /> ثبت جدید
        </button>
      </div>

      <div className="financial-tabs">
        <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><WalletCards size={18} />داشبورد</button>
        <button className={tab === 'checks' ? 'active' : ''} onClick={() => setTab('checks')}><ReceiptText size={18} />چک‌ها</button>
        <button className={tab === 'loans' ? 'active' : ''} onClick={() => setTab('loans')}><Landmark size={18} />اقساط و وام‌ها</button>
        <button className={tab === 'records' ? 'active' : ''} onClick={() => setTab('records')}><CircleDollarSign size={18} />بدهی‌ها و طلب‌ها</button>
        <button className={tab === 'calendar' ? 'active' : ''} onClick={() => setTab('calendar')}><CalendarDays size={18} />تقویم</button>
      </div>

      {loading ? <div className="financial-loading">در حال دریافت اطلاعات مالی...</div> : (
        <>
          {tab === 'overview' && summary && (
            <>
              <div className="financial-stats">
                <div className="financial-stat"><div className="stat-icon purple"><ReceiptText size={20} /></div><span>کل چک‌ها</span><strong>{formatNumber(summary.totalChecks, preferences)}</strong></div>
                <div className="financial-stat"><div className="stat-icon blue"><CreditCard size={20} /></div><span>چک‌های پرداختنی</span><strong>{formatNumber(summary.payableChecks, preferences)}</strong></div>
                <div className="financial-stat"><div className="stat-icon green"><CheckCircle2 size={20} /></div><span>چک‌های دریافتی</span><strong>{formatNumber(summary.receivableChecks, preferences)}</strong></div>
                <div className="financial-stat"><div className="stat-icon purple"><Clock3 size={20} /></div><span>اقساط پرداخت‌نشده</span><strong>{formatNumber(summary.unpaidInstallments, preferences)}</strong></div>
                <div className="financial-stat"><div className="stat-icon blue"><span>﷼</span></div><span>بدهی پرداخت‌نشده</span><strong>{formatMoney(summary.unpaidDebt)}</strong></div>
                <div className="financial-stat"><div className="stat-icon green"><span>﷼</span></div><span>طلب دریافت‌نشده</span><strong>{formatMoney(summary.unpaidReceivables)}</strong></div>
                <div className="financial-stat"><div className="stat-icon purple"><CalendarDays size={20} /></div><span>پرداخت‌های سررسیدشده</span><strong>{formatMoney(summary.duePayments)}</strong></div>
                <div className="financial-stat"><div className="stat-icon red"><XCircle size={20} /></div><span>پرداخت‌های عقب‌افتاده</span><strong>{formatMoney(summary.overduePayments)}</strong></div>
              </div>

              <div className="reminders-section">
                <div className="section-heading"><div><h3>سررسیدهای نزدیک</h3><p>امروز، فردا، یک هفته آینده و موارد عقب‌افتاده</p></div></div>
                <div className="reminder-columns">
                  {([
                    ['today', 'امروز', reminders.today], ['tomorrow', 'فردا', reminders.tomorrow],
                    ['next7', '۷ روز آینده', reminders.next7Days], ['overdue', 'عقب‌افتاده', reminders.overdue],
                  ] as Array<[string, string, Reminder[]]>).map(([key, title, items]) => (
                    <div className="reminder-column" key={key}>
                      <h4>{title} <span>{items.length}</span></h4>
                      {items.length ? items.slice(0, 5).map((item) => (
                        <div className="reminder-item" key={item.id}><div><strong>{item.title}</strong><small>{item.type} · {formatDate(item.dueDate, preferences)}</small></div><b>{formatMoney(item.amount)}</b></div>
                      )) : <p className="empty-inline">موردی وجود ندارد</p>}
                    </div>
                  ))}

                </div>
              </div>
            </>
          )}

          {tab === 'checks' && (
            <>
              <div className="financial-toolbar">
                <div className="financial-search"><Search size={18} /><input value={checkQuery} onChange={(e) => setCheckQuery(e.target.value)} placeholder="جست‌وجو عنوان، شماره، شخص یا مبلغ" /></div>
                <div className="financial-filters"><Filter size={17} /><select value={checkTypeFilter} onChange={(e) => setCheckTypeFilter(e.target.value)}><option value="ALL">همه انواع</option><option value="PAYABLE">پرداختنی</option><option value="RECEIVABLE">دریافتی</option></select><select value={checkStatusFilter} onChange={(e) => setCheckStatusFilter(e.target.value)}><option value="ALL">همه وضعیت‌ها</option><option value="WAITING_PAYMENT">در انتظار پرداخت</option><option value="PAID">پرداخت‌شده</option><option value="WAITING_COLLECTION">در انتظار وصول</option><option value="COLLECTED">وصول‌شده</option><option value="RETURNED">برگشت‌خورده</option><option value="CANCELLED">لغوشده</option></select></div>
              </div>
              <div className="financial-table-wrap"><table className="financial-table"><thead><tr><th>عنوان</th><th>مبلغ</th><th>نوع</th><th>طرف حساب</th><th>سررسید</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{filteredChecks.map((check) => <tr key={check.id}><td><strong>{check.title}</strong><small>{check.checkNumber || 'بدون شماره چک'}</small></td><td>{formatMoney(check.amount)}</td><td>{check.type === 'PAYABLE' ? 'پرداختنی' : 'دریافتی'}</td><td>{check.partyName}</td><td dir="ltr">{formatDate(check.dueDateJalali, preferences)}</td><td><span className={statusClass(check.status)}>{statusLabel(check.status)}</span></td><td><div className="table-actions"><button onClick={() => { setCheckForm({ id: check.id, title: check.title, amount: String(check.amount), type: check.type, issueDate: check.issueDateJalali, dueDate: check.dueDateJalali, partyName: check.partyName, checkNumber: check.checkNumber ?? '', bankName: check.bankName, accountReference: check.accountReference ?? '', description: check.description ?? '', status: check.status }); setCheckModal(true) }}><Pencil size={16} /></button><button className="danger-icon" onClick={() => deleteItem(`/api/financial/checks/${check.id}`, `چک «${check.title}» حذف شود؟`)}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!filteredChecks.length && <div className="no-financial-data">چکی پیدا نشد</div>}</div>
            </>
          )}

          {tab === 'loans' && (
            <div className="plan-grid">{loans.map((plan) => {
              const paid = plan.installments.filter((item) => item.status === 'PAID').reduce((sum, item) => sum + item.amount, 0)
              const remaining = plan.installments.filter((item) => item.status !== 'PAID').reduce((sum, item) => sum + item.amount, 0)
              const nearest = plan.installments.filter((item) => item.status !== 'PAID').sort((a, b) => a.dueDateJalali.localeCompare(b.dueDateJalali))[0]
              return <article className="plan-card" key={plan.id}><div className="plan-card-header"><div><span className="plan-type">{plan.type === 'BANK_LOAN' ? 'وام بانکی' : plan.type === 'INSTALLMENT_PURCHASE' ? 'خرید قسطی' : 'سایر'}</span><h3>{plan.title}</h3></div><div className="table-actions"><button onClick={() => { setLoanForm({ id: plan.id, title: plan.title, type: plan.type, bankOrStoreName: plan.bankOrStoreName ?? '', totalAmount: String(plan.totalAmount), installmentCount: String(plan.installmentCount), startDate: plan.startDateJalali, description: plan.description ?? '' }); setLoanModal(true) }}><Pencil size={16} /></button><button className="danger-icon" onClick={() => deleteItem(`/api/financial/loans/${plan.id}`, `قرارداد «${plan.title}» و اقساط آن حذف شود؟`)}><Trash2 size={16} /></button></div></div><div className="plan-summary"><div><span>پرداخت‌شده</span><strong>{formatMoney(paid)}</strong></div><div><span>باقی‌مانده</span><strong>{formatMoney(remaining)}</strong></div><div><span>نزدیک‌ترین قسط</span><strong dir="ltr">{nearest ? formatDate(nearest.dueDateJalali, preferences) : '—'}</strong></div></div><div className="installment-list">{plan.installments.map((item) => <div className="installment-row" key={item.id}><b>{formatNumber(item.number, preferences)}</b><span dir="ltr">{formatDate(item.dueDateJalali, preferences)}</span><strong>{formatMoney(item.amount)}</strong><span className={statusClass(item.status)}>{statusLabel(item.status)}</span><button onClick={() => { setInstallmentPlanId(plan.id); setInstallmentForm({ id: item.id, amount: String(item.amount), dueDate: item.dueDateJalali, status: item.status, description: item.description ?? '' }); setTransactionDate(item.paidAtJalali ?? ''); setInstallmentModal(true) }}><Pencil size={15} /></button></div>)}</div></article>
            })}{!loans.length && <div className="no-financial-data plan-empty">قرارداد اقساطی ثبت نشده است</div>}</div>
          )}

          {tab === 'records' && (
            <>
              <div className="financial-toolbar"><div className="financial-search"><Search size={18} /><input value={recordQuery} onChange={(e) => setRecordQuery(e.target.value)} placeholder="جست‌وجو بدهی یا طلب" /></div><div className="financial-filters"><Filter size={17} /><select value={recordTypeFilter} onChange={(e) => setRecordTypeFilter(e.target.value)}><option value="ALL">همه موارد</option><option value="DEBT">بدهی‌ها</option><option value="RECEIVABLE">طلب‌ها</option></select></div></div>
              <div className="record-grid">{filteredRecords.map((record) => <article className="record-card" key={record.id}><div className="record-card-head"><div><span className={record.type === 'DEBT' ? 'record-type debt' : 'record-type receivable'}>{record.type === 'DEBT' ? 'بدهی' : 'طلب'}</span><h3>{record.title}</h3><p>{record.counterparty}</p></div><div className="table-actions"><button onClick={() => { setRecordForm({ id: record.id, title: record.title, type: record.type, counterparty: record.counterparty, amount: String(record.amount), recordedAt: record.recordedAtJalali, dueDate: record.dueDateJalali, description: record.description ?? '', status: record.status }); setRecordModal(true) }}><Pencil size={16} /></button><button className="danger-icon" onClick={() => deleteItem(`/api/financial/records/${record.id}`, `مورد «${record.title}» حذف شود؟`)}><Trash2 size={16} /></button></div></div><div className="record-amount"><div><span>مبلغ کل</span><strong>{formatMoney(record.amount)}</strong></div><div><span>پرداخت/دریافت‌شده</span><strong>{formatMoney(record.paidAmount)}</strong></div><div><span>مانده</span><strong>{formatMoney(record.remainingAmount)}</strong></div></div><div className="record-footer"><span dir="ltr">سررسید: {formatDate(record.dueDateJalali, preferences)}</span><span className={statusClass(record.status)}>{statusLabel(record.status)}</span></div>{record.transactions.length > 0 && <div className="transaction-history">{record.transactions.map((transaction) => <div key={transaction.id}><span dir="ltr">{formatDate(transaction.transactedAtJalali, preferences)}</span><strong>{formatMoney(transaction.amount)}</strong></div>)}</div>}<button className="outline-button record-pay" onClick={() => { setTransactionRecord(record); setTransactionAmount(''); setTransactionDate(''); setTransactionModal(true) }}>{record.type === 'DEBT' ? 'ثبت پرداخت جزئی' : 'ثبت دریافت جزئی'}</button></article>)}</div>{!filteredRecords.length && <div className="no-financial-data">بدهی یا طلبی پیدا نشد</div>}
            </>
          )}

          {tab === 'calendar' && (
            <div className="financial-calendar"><div className="calendar-header"><button onClick={() => moveMonth(-1)}>‹</button><strong>{getCalendarMonthLabel(calendarYear, calendarMonth, preferences)}</strong><button onClick={() => moveMonth(1)}>›</button></div><div className="calendar-week">{orderedWeekdayLabels.map((label) => <span key={label}>{label}</span>)}</div><div className="calendar-grid">{Array.from({ length: startOffset }, (_, index) => <div className="calendar-day empty" key={`empty-${index}`} />)}{Array.from({ length: monthLength }, (_, index) => { const day = index + 1; const key = preferences.calendarType === 'JALALI' ? `${calendarYear}/${String(calendarMonth).padStart(2, '0')}/${String(day).padStart(2, '0')}` : `${calendarYear}-${String(calendarMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`; const items = calendarDays[key] ?? []; return <div className="calendar-day" key={key}><b>{formatNumber(day, preferences)}</b>{items.length > 0 && <button onClick={() => window.alert(items.map((item) => `${item.type}: ${item.title} — ${formatMoney(item.amount)}`).join('\n'))}><span>{formatNumber(items.length, preferences)}</span> سررسید</button>}</div> })}</div></div>
          )}
        </>
      )}

      {checkModal && <div className="modal-overlay" onClick={() => setCheckModal(false)}><div className="modal financial-modal" onClick={(e) => e.stopPropagation()}><div className="modal-header"><div><h3>{checkForm.id ? 'ویرایش چک' : 'ثبت چک جدید'}</h3><p>اطلاعات تعهد مالی را وارد کنید.</p></div><button className="icon-button" onClick={() => setCheckModal(false)}><X size={20} /></button></div><form onSubmit={submitCheck}><label>عنوان چک</label><input required value={checkForm.title} onChange={(e) => setCheckForm({ ...checkForm, title: e.target.value })} /><div className="financial-form-grid"><label>مبلغ چک<input required type="number" min="1" value={checkForm.amount} onChange={(e) => setCheckForm({ ...checkForm, amount: e.target.value })} /></label><label>نوع چک<select value={checkForm.type} onChange={(e) => setCheckForm({ ...checkForm, type: e.target.value as 'PAYABLE' | 'RECEIVABLE' })}><option value="PAYABLE">پرداختنی</option><option value="RECEIVABLE">دریافتی</option></select></label></div><JalaliDatePicker label="تاریخ صدور" value={checkForm.issueDate} onChange={(value) => setCheckForm({ ...checkForm, issueDate: value })} preferences={preferences} /><JalaliDatePicker label="تاریخ سررسید" value={checkForm.dueDate} onChange={(value) => setCheckForm({ ...checkForm, dueDate: value })} preferences={preferences} /><label>نام صادرکننده یا دریافت‌کننده</label><input required value={checkForm.partyName} onChange={(e) => setCheckForm({ ...checkForm, partyName: e.target.value })} /><div className="financial-form-grid"><label>شماره چک (اختیاری)<input value={checkForm.checkNumber} onChange={(e) => setCheckForm({ ...checkForm, checkNumber: e.target.value })} /></label><label>نام بانک<input required value={checkForm.bankName} onChange={(e) => setCheckForm({ ...checkForm, bankName: e.target.value })} /></label></div><label>شماره حساب یا حساب مرتبط (اختیاری)</label><input value={checkForm.accountReference} onChange={(e) => setCheckForm({ ...checkForm, accountReference: e.target.value })} /><label>توضیحات</label><input value={checkForm.description} onChange={(e) => setCheckForm({ ...checkForm, description: e.target.value })} /><label>وضعیت</label><select value={checkForm.status} onChange={(e) => setCheckForm({ ...checkForm, status: e.target.value })}><option value="">خودکار</option>{checkForm.type === 'PAYABLE' ? <><option value="WAITING_PAYMENT">در انتظار پرداخت</option><option value="PAID">پرداخت‌شده</option><option value="CANCELLED">لغوشده</option></> : <><option value="WAITING_COLLECTION">در انتظار وصول</option><option value="COLLECTED">وصول‌شده</option><option value="RETURNED">برگشت‌خورده</option><option value="CANCELLED">لغوشده</option></>}</select><button className="primary-button submit-button" type="submit">{checkForm.id ? 'ذخیره تغییرات' : 'ثبت چک'}</button></form></div></div>}

      {loanModal && <div className="modal-overlay" onClick={() => setLoanModal(false)}><div className="modal financial-modal" onClick={(e) => e.stopPropagation()}><div className="modal-header"><div><h3>{loanForm.id ? 'ویرایش قرارداد اقساطی' : 'ثبت وام یا خرید قسطی'}</h3><p>اقساط به‌صورت مستقل در سیستم ثبت می‌شوند.</p></div><button className="icon-button" onClick={() => setLoanModal(false)}><X size={20} /></button></div><form onSubmit={submitLoan}><label>عنوان وام یا خرید</label><input required value={loanForm.title} onChange={(e) => setLoanForm({ ...loanForm, title: e.target.value })} /><div className="financial-form-grid"><label>نوع<select value={loanForm.type} onChange={(e) => setLoanForm({ ...loanForm, type: e.target.value as 'BANK_LOAN' | 'INSTALLMENT_PURCHASE' | 'OTHER' })}><option value="BANK_LOAN">وام بانکی</option><option value="INSTALLMENT_PURCHASE">خرید قسطی</option><option value="OTHER">سایر</option></select></label><label>نام بانک یا فروشگاه<input value={loanForm.bankOrStoreName} onChange={(e) => setLoanForm({ ...loanForm, bankOrStoreName: e.target.value })} /></label></div><div className="financial-form-grid"><label>مبلغ کل قرارداد<input required type="number" min="1" value={loanForm.totalAmount} onChange={(e) => setLoanForm({ ...loanForm, totalAmount: e.target.value })} /></label><label>تعداد اقساط<input required type="number" min="1" max="360" value={loanForm.installmentCount} onChange={(e) => setLoanForm({ ...loanForm, installmentCount: e.target.value })} /></label></div><JalaliDatePicker label="تاریخ شروع اقساط" value={loanForm.startDate} onChange={(value) => setLoanForm({ ...loanForm, startDate: value })} preferences={preferences} /><label>توضیحات</label><input value={loanForm.description} onChange={(e) => setLoanForm({ ...loanForm, description: e.target.value })} /><button className="primary-button submit-button" type="submit">{loanForm.id ? 'ذخیره تغییرات' : 'ایجاد اقساط'}</button></form></div></div>}

      {recordModal && <div className="modal-overlay" onClick={() => setRecordModal(false)}><div className="modal financial-modal" onClick={(e) => e.stopPropagation()}><div className="modal-header"><div><h3>{recordForm.id ? 'ویرایش بدهی یا طلب' : 'ثبت بدهی یا طلب جدید'}</h3><p>پرداخت‌ها به‌صورت جزئی و قابل پیگیری ثبت می‌شوند.</p></div><button className="icon-button" onClick={() => setRecordModal(false)}><X size={20} /></button></div><form onSubmit={submitRecord}><label>عنوان</label><input required value={recordForm.title} onChange={(e) => setRecordForm({ ...recordForm, title: e.target.value })} /><div className="financial-form-grid"><label>نوع<select value={recordForm.type} onChange={(e) => setRecordForm({ ...recordForm, type: e.target.value as 'DEBT' | 'RECEIVABLE' })}><option value="DEBT">بدهی</option><option value="RECEIVABLE">طلب</option></select></label><label>نام شخص یا شرکت<input required value={recordForm.counterparty} onChange={(e) => setRecordForm({ ...recordForm, counterparty: e.target.value })} /></label></div><label>مبلغ کل</label><input required type="number" min="1" value={recordForm.amount} onChange={(e) => setRecordForm({ ...recordForm, amount: e.target.value })} /><JalaliDatePicker label="تاریخ ثبت" value={recordForm.recordedAt} onChange={(value) => setRecordForm({ ...recordForm, recordedAt: value })} preferences={preferences} /><JalaliDatePicker label="تاریخ سررسید" value={recordForm.dueDate} onChange={(value) => setRecordForm({ ...recordForm, dueDate: value })} preferences={preferences} /><label>توضیحات</label><input value={recordForm.description} onChange={(e) => setRecordForm({ ...recordForm, description: e.target.value })} /><button className="primary-button submit-button" type="submit">{recordForm.id ? 'ذخیره تغییرات' : 'ثبت مورد'}</button></form></div></div>}

      {transactionModal && transactionRecord && <div className="modal-overlay" onClick={() => setTransactionModal(false)}><div className="modal" onClick={(e) => e.stopPropagation()}><div className="modal-header"><div><h3>{transactionRecord.type === 'DEBT' ? 'ثبت پرداخت بدهی' : 'ثبت دریافت طلب'}</h3><p>مانده فعلی: {formatMoney(transactionRecord.remainingAmount)}</p></div><button className="icon-button" onClick={() => setTransactionModal(false)}><X size={20} /></button></div><form onSubmit={submitTransaction}><label>مبلغ {transactionRecord.type === 'DEBT' ? 'پرداخت' : 'دریافت'}</label><input required type="number" min="1" max={transactionRecord.remainingAmount} value={transactionAmount} onChange={(e) => setTransactionAmount(e.target.value)} /><JalaliDatePicker label="تاریخ پرداخت یا دریافت" value={transactionDate} onChange={setTransactionDate} preferences={preferences} /><button className="primary-button submit-button" type="submit">ثبت تراکنش</button></form></div></div>}

      {installmentModal && <div className="modal-overlay" onClick={() => setInstallmentModal(false)}><div className="modal" onClick={(e) => e.stopPropagation()}><div className="modal-header"><div><h3>ویرایش و پرداخت قسط</h3><p>وضعیت و تاریخ پرداخت قابل تغییر است.</p></div><button className="icon-button" onClick={() => setInstallmentModal(false)}><X size={20} /></button></div><form onSubmit={submitInstallment}><label>مبلغ قسط</label><input required type="number" min="1" value={installmentForm.amount} onChange={(e) => setInstallmentForm({ ...installmentForm, amount: e.target.value })} /><JalaliDatePicker label="تاریخ سررسید" value={installmentForm.dueDate} onChange={(value) => setInstallmentForm({ ...installmentForm, dueDate: value })} preferences={preferences} /><label>وضعیت</label><select value={installmentForm.status} onChange={(e) => setInstallmentForm({ ...installmentForm, status: e.target.value })}><option value="UNPAID">پرداخت‌نشده</option><option value="PAID">پرداخت‌شده</option><option value="OVERDUE">عقب‌افتاده</option></select><JalaliDatePicker label="تاریخ واقعی پرداخت" value={transactionDate} onChange={setTransactionDate} preferences={preferences} /><label>توضیحات</label><input value={installmentForm.description} onChange={(e) => setInstallmentForm({ ...installmentForm, description: e.target.value })} /><button className="primary-button submit-button" type="submit">ذخیره قسط</button></form></div></div>}
    </section>
  )
}
