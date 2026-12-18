import * as jalaali from 'jalaali-js'
import type { UserSettings } from '../types/settings'

export function toGregorianDate(value: string) {
  const jalali = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(value)
  if (jalali) {
    const converted = jalaali.toGregorian(Number(jalali[1]), Number(jalali[2]), Number(jalali[3]))
    return new Date(Date.UTC(converted.gy, converted.gm - 1, converted.gd, 12))
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12))
}

export function formatDate(value: string, preferences: UserSettings) {
  const date = toGregorianDate(value)
  if (!date) return value
  const calendar = preferences.calendarType === 'JALALI' ? 'persian' : 'gregory'
  const locale = preferences.numberFormat === 'PERSIAN' ? `fa-IR-u-ca-${calendar}-nu-arabext` : `en-US-u-ca-${calendar}-nu-latn`
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' }).format(date)
}

export function formatNumber(value: number | bigint, preferences: UserSettings) {
  const locale = preferences.numberFormat === 'PERSIAN' ? 'fa-IR-u-nu-arabext' : 'en-US-u-nu-latn'
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)
}

export function formatMoney(value: number, preferences: UserSettings) {
  const displayedValue = preferences.currency === 'RIAL' ? BigInt(value) * 10n : value
  const currencyName = preferences.currency === 'RIAL' ? 'ریال' : 'تومان'
  return `${formatNumber(displayedValue, preferences)} ${currencyName}`
}

export function getCalendarMonth(year: number, month: number, calendarType: UserSettings['calendarType']) {
  if (calendarType === 'JALALI') {
    const first = jalaali.toGregorian(year, month, 1)
    return {
      monthLength: jalaali.jalaaliMonthLength(year, month),
      firstGregorian: new Date(Date.UTC(first.gy, first.gm - 1, first.gd, 12)),
    }
  }
  return {
    monthLength: new Date(Date.UTC(year, month, 0)).getUTCDate(),
    firstGregorian: new Date(Date.UTC(year, month - 1, 1, 12)),
  }
}

export function getCalendarMonthLabel(year: number, month: number, preferences: UserSettings) {
  const date = preferences.calendarType === 'JALALI'
    ? toGregorianDate(`${year}/${String(month).padStart(2, '0')}/01`)
    : new Date(Date.UTC(year, month - 1, 1, 12))
  if (!date) return `${month} / ${year}`
  const calendar = preferences.calendarType === 'JALALI' ? 'persian' : 'gregory'
  const locale = preferences.numberFormat === 'PERSIAN' ? `fa-IR-u-ca-${calendar}-nu-arabext` : `en-US-u-ca-${calendar}-nu-latn`
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(date)
}

export function currentCalendarMonth(calendarType: UserSettings['calendarType']) {
  const now = new Date()
  if (calendarType === 'JALALI') {
    const converted = jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate())
    return { year: converted.jy, month: converted.jm }
  }
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}
