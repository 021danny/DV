export type UserSettings = {
  currency: 'TOMAN' | 'RIAL'
  calendarType: 'JALALI' | 'GREGORIAN'
  weekStartsOn: 'SATURDAY' | 'SUNDAY' | 'MONDAY'
  numberFormat: 'PERSIAN' | 'ENGLISH'
  checkRemindersEnabled: boolean
  installmentRemindersEnabled: boolean
  debtRemindersEnabled: boolean
  receivableRemindersEnabled: boolean
  checkReminderDays: 0 | 1 | 3 | 7
  installmentReminderDays: 0 | 1 | 3 | 7
  debtReminderDays: 0 | 1 | 3 | 7
  receivableReminderDays: 0 | 1 | 3 | 7
}

export type Profile = {
  id: string
  firstName: string
  lastName: string
  email: string
  avatar: string | null
}

export type InAppNotification = {
  id: string
  title: string
  amount: number
  type: 'CHECK' | 'INSTALLMENT' | 'DEBT' | 'RECEIVABLE'
  status: string
  dueDate: string
  scheduledFor: string
  readAt: string | null
  createdAt: string
}

export const defaultUserSettings: UserSettings = {
  currency: 'TOMAN',
  calendarType: 'JALALI',
  weekStartsOn: 'SATURDAY',
  numberFormat: 'PERSIAN',
  checkRemindersEnabled: true,
  installmentRemindersEnabled: true,
  debtRemindersEnabled: true,
  receivableRemindersEnabled: true,
  checkReminderDays: 1,
  installmentReminderDays: 1,
  debtReminderDays: 1,
  receivableReminderDays: 1,
}
