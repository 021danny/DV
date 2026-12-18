import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BellRing, CalendarDays, Eye, EyeOff, LoaderCircle, LockKeyhole, Save, Settings2, ShieldCheck, UserRound, WalletCards, X } from 'lucide-react'
import type { Profile, UserSettings } from './types/settings'

type RequestResult = { settings: UserSettings; profile: Profile; message?: string; csrfToken?: string }
type Request = (path: string, options?: RequestInit, token?: string) => Promise<RequestResult>
type Props = {
  authenticatedRequest: Request
  profile: Profile
  preferences: UserSettings
  onProfileChange: (profile: Profile) => void
  onPreferencesChange: (preferences: UserSettings) => void
  onCsrfTokenChange: (token: string) => void
}

type Section = 'account' | 'financial' | 'notifications'
const reminderOptions = [
  { value: 0, label: 'روز سررسید' },
  { value: 1, label: 'یک روز قبل' },
  { value: 3, label: 'سه روز قبل' },
  { value: 7, label: 'هفت روز قبل' },
] as const

export default function SettingsModule({ authenticatedRequest, profile: initialProfile, preferences, onProfileChange, onPreferencesChange, onCsrfTokenChange }: Props) {
  const [section, setSection] = useState<Section>('account')
  const [profile, setProfile] = useState(initialProfile)
  const [settings, setSettings] = useState(preferences)
  const [firstName, setFirstName] = useState(initialProfile.firstName)
  const [lastName, setLastName] = useState(initialProfile.lastName)
  const [email, setEmail] = useState(initialProfile.email)
  const [avatar, setAvatar] = useState<string | null>(initialProfile.avatar)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const avatarInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    Promise.all([
      authenticatedRequest('/api/settings/profile'),
      authenticatedRequest('/api/settings'),
    ]).then(([profileData, settingsData]) => {
      if (!alive) return
      const loadedProfile = profileData.profile
      setProfile(loadedProfile)
      setFirstName(loadedProfile.firstName)
      setLastName(loadedProfile.lastName)
      setEmail(loadedProfile.email)
      setAvatar(loadedProfile.avatar)
      setSettings(settingsData.settings)
      onProfileChange(loadedProfile)
      onPreferencesChange(settingsData.settings)
    }).catch((error: unknown) => {
      if (alive) setNotice({ type: 'error', text: error instanceof Error ? error.message : 'دریافت تنظیمات ناموفق بود.' })
    }).finally(() => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [authenticatedRequest, onPreferencesChange, onProfileChange])

  function updateSettings<K extends keyof UserSettings>(key: K, value: UserSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  async function savePreferences(keys: Array<keyof UserSettings>) {
    setSaving('preferences')
    setNotice(null)
    try {
      const patch = Object.fromEntries(keys.map((key) => [key, settings[key]]))
      const result = await authenticatedRequest('/api/settings', { method: 'PUT', body: JSON.stringify(patch) })
      setSettings(result.settings)
      onPreferencesChange(result.settings)
      setNotice({ type: 'success', text: 'تنظیمات با موفقیت ذخیره شد.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'ذخیره تنظیمات ناموفق بود.' })
    } finally {
      setSaving('')
    }
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving('profile')
    setNotice(null)
    try {
      const result = await authenticatedRequest('/api/settings/profile', {
        method: 'PUT',
        body: JSON.stringify({ firstName, lastName, email }),
      })
      const updated = { ...result.profile, avatar }
      setProfile(updated)
      onProfileChange(updated)
      setNotice({ type: 'success', text: 'اطلاعات حساب ذخیره شد.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'ذخیره اطلاعات حساب ناموفق بود.' })
    } finally {
      setSaving('')
    }
  }

  async function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotice({ type: 'error', text: 'فرمت تصویر باید JPEG، PNG یا WebP باشد.' })
      return
    }
    if (file.size > 300 * 1024) {
      setNotice({ type: 'error', text: 'حجم تصویر باید حداکثر ۳۰۰ کیلوبایت باشد.' })
      return
    }
    setSaving('avatar')
    setNotice(null)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('خواندن تصویر ناموفق بود.'))
        reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('تصویر معتبر نیست.'))
        reader.readAsDataURL(file)
      })
      await authenticatedRequest('/api/settings/profile/avatar', { method: 'PUT', body: JSON.stringify({ dataUrl }) })
      setAvatar(dataUrl)
      const updated = { ...profile, avatar: dataUrl }
      setProfile(updated)
      onProfileChange(updated)
      setNotice({ type: 'success', text: 'تصویر پروفایل ذخیره شد.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'ذخیره تصویر ناموفق بود.' })
    } finally {
      setSaving('')
    }
  }

  async function deleteAvatar() {
    setSaving('avatar')
    setNotice(null)
    try {
      await authenticatedRequest('/api/settings/profile/avatar', { method: 'DELETE' })
      setAvatar(null)
      const updated = { ...profile, avatar: null }
      setProfile(updated)
      onProfileChange(updated)
      setNotice({ type: 'success', text: 'تصویر پروفایل حذف شد.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'حذف تصویر ناموفق بود.' })
    } finally {
      setSaving('')
    }
  }

  async function submitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      setNotice({ type: 'error', text: 'رمز عبور جدید و تکرار آن یکسان نیستند.' })
      return
    }
    setSaving('password')
    setNotice(null)
    try {
      const result = await authenticatedRequest('/api/settings/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      })
      if (typeof result.csrfToken === 'string') onCsrfTokenChange(result.csrfToken)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice({ type: 'success', text: result.message || 'رمز عبور با موفقیت تغییر کرد.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'تغییر رمز عبور ناموفق بود.' })
    } finally {
      setSaving('')
    }
  }

  function passwordField(label: string, key: string, value: string, onChange: (value: string) => void) {
    const visible = Boolean(visiblePasswords[key])
    return <label className="settings-field"><span>{label}</span><div className="settings-password"><input type={visible ? 'text' : 'password'} required minLength={key === 'current' ? 1 : 10} maxLength={72} autoComplete={key === 'current' ? 'current-password' : 'new-password'} value={value} onChange={(event) => onChange(event.target.value)} dir="ltr" /><button type="button" aria-label={visible ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'} onClick={() => setVisiblePasswords((current) => ({ ...current, [key]: !current[key] }))}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
  }

  if (loading) return <section className="settings-page"><div className="settings-loading"><LoaderCircle className="spin" size={22} /> در حال بارگذاری تنظیمات حساب...</div></section>

  const nav = [
    { id: 'account' as const, label: 'حساب کاربری', help: 'اطلاعات و امنیت حساب', icon: UserRound },
    { id: 'financial' as const, label: 'تنظیمات مالی', help: 'واحد پول، تقویم و اعداد', icon: WalletCards },
    { id: 'notifications' as const, label: 'اعلان‌ها و یادآوری‌ها', help: 'مدیریت سررسیدها', icon: BellRing },
  ]

  return <section className="settings-page" dir="rtl">
    <header className="settings-heading"><div><span className="hero-label">حساب خود را مطابق نیازتان تنظیم کنید</span><h1>تنظیمات</h1><p>اطلاعات شخصی، نمایش مالی و یادآوری‌های Vault را مدیریت کنید.</p></div><div className="settings-heading-icon"><Settings2 size={26} /></div></header>
    {notice && <div className={`settings-notice ${notice.type}`} role="status"><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="بستن پیام"><X size={17} /></button></div>}
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="بخش‌های تنظیمات">{nav.map(({ id, label, help, icon: Icon }) => <button key={id} type="button" className={section === id ? 'active' : ''} onClick={() => setSection(id)}><Icon size={19} /><span><strong>{label}</strong><small>{help}</small></span></button>)}</nav>
      <div className="settings-content">
        {section === 'account' && <>
          <article className="settings-card"><div className="settings-card-heading"><div className="settings-card-icon"><UserRound size={20} /></div><div><h2>اطلاعات شخصی</h2><p>نام و ایمیل برای این حساب کاربری استفاده می‌شود.</p></div></div>
            <div className="avatar-editor"><div className="profile-avatar-large">{avatar ? <img src={avatar} alt="تصویر پروفایل" /> : <span>{profile.firstName.slice(0, 1)}</span>}</div><div><strong>تصویر پروفایل</strong><small>JPEG، PNG یا WebP، حداکثر ۳۰۰ کیلوبایت</small><div className="avatar-actions"><input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={changeAvatar} /><button type="button" className="outline-button" disabled={saving === 'avatar'} onClick={() => avatarInput.current?.click()}>{saving === 'avatar' ? <LoaderCircle className="spin" size={16} /> : null} بارگذاری تصویر</button>{avatar && <button type="button" className="settings-text-button danger-text" disabled={saving === 'avatar'} onClick={deleteAvatar}>حذف تصویر</button>}</div></div></div>
            <form onSubmit={saveProfile} className="settings-form"><div className="settings-grid"><label className="settings-field"><span>نام</span><input required minLength={2} maxLength={50} value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label><label className="settings-field"><span>نام خانوادگی</span><input required minLength={2} maxLength={50} value={lastName} onChange={(event) => setLastName(event.target.value)} /></label><label className="settings-field full"><span>ایمیل</span><input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></label></div><div className="settings-form-footer"><span><ShieldCheck size={15} /> تغییر ایمیل نشست فعلی را حفظ می‌کند.</span><button className="primary-button" type="submit" disabled={saving === 'profile'}>{saving === 'profile' ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />} ذخیره اطلاعات</button></div></form>
          </article>
          <article className="settings-card"><div className="settings-card-heading"><div className="settings-card-icon"><LockKeyhole size={20} /></div><div><h2>تغییر رمز عبور</h2><p>برای تغییر رمز، ابتدا رمز فعلی خود را تأیید کنید.</p></div></div><form onSubmit={submitPassword} className="settings-form"><div className="settings-grid">{passwordField('رمز عبور فعلی', 'current', currentPassword, setCurrentPassword)}{passwordField('رمز عبور جدید', 'new', newPassword, setNewPassword)}{passwordField('تکرار رمز عبور جدید', 'confirm', confirmPassword, setConfirmPassword)}</div><p className="settings-hint">رمز جدید باید حداقل ۱۰ نویسه داشته باشد و با رمز فعلی متفاوت باشد.</p><div className="settings-form-footer"><span><ShieldCheck size={15} /> رمز عبور به‌صورت امن Hash می‌شود.</span><button className="primary-button" type="submit" disabled={saving === 'password'}>{saving === 'password' ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />} تغییر رمز عبور</button></div></form></article>
        </>}
        {section === 'financial' && <article className="settings-card"><div className="settings-card-heading"><div className="settings-card-icon"><WalletCards size={20} /></div><div><h2>تنظیمات مالی</h2><p>این گزینه‌ها فقط نحوه نمایش را تغییر می‌دهند و داده‌های ذخیره‌شده را دست‌کاری نمی‌کنند.</p></div></div>
          <div className="settings-option"><div><strong>واحد پول</strong><small>مبالغ پایه بر حسب تومان هستند؛ نمایش ریال با ضریب ۱۰ انجام می‌شود.</small></div><div className="settings-segment"><button type="button" className={settings.currency === 'TOMAN' ? 'active' : ''} onClick={() => updateSettings('currency', 'TOMAN')}>تومان</button><button type="button" className={settings.currency === 'RIAL' ? 'active' : ''} onClick={() => updateSettings('currency', 'RIAL')}>ریال</button></div></div>
          <div className="settings-option"><div><strong>تقویم</strong><small>تاریخ‌ها در دیتابیس تغییر نمی‌کنند و فقط در رابط کاربری تبدیل می‌شوند.</small></div><div className="settings-segment"><button type="button" className={settings.calendarType === 'JALALI' ? 'active' : ''} onClick={() => updateSettings('calendarType', 'JALALI')}>شمسی</button><button type="button" className={settings.calendarType === 'GREGORIAN' ? 'active' : ''} onClick={() => updateSettings('calendarType', 'GREGORIAN')}>میلادی</button></div></div>
          <div className="settings-option"><div><strong>شروع هفته</strong><small>روز آغاز هفته در تقویم سررسیدها.</small></div><select className="settings-select" value={settings.weekStartsOn} onChange={(event) => updateSettings('weekStartsOn', event.target.value as UserSettings['weekStartsOn'])}><option value="SATURDAY">شنبه</option><option value="SUNDAY">یکشنبه</option><option value="MONDAY">دوشنبه</option></select></div>
          <div className="settings-option"><div><strong>نحوه نمایش اعداد</strong><small>در مبالغ، تاریخ‌ها و شاخص‌های مالی اعمال می‌شود.</small></div><div className="settings-segment"><button type="button" className={settings.numberFormat === 'PERSIAN' ? 'active' : ''} onClick={() => updateSettings('numberFormat', 'PERSIAN')}>فارسی</button><button type="button" className={settings.numberFormat === 'ENGLISH' ? 'active' : ''} onClick={() => updateSettings('numberFormat', 'ENGLISH')}>انگلیسی</button></div></div>
          <div className="settings-form-footer"><span><CalendarDays size={15} /> نمایش تاریخ و مبالغ در بخش مالی به‌روز می‌شود.</span><button className="primary-button" type="button" disabled={saving === 'preferences'} onClick={() => savePreferences(['currency', 'calendarType', 'weekStartsOn', 'numberFormat'])}>{saving === 'preferences' ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />} ذخیره تنظیمات مالی</button></div>
        </article>}
        {section === 'notifications' && <article className="settings-card"><div className="settings-card-heading"><div className="settings-card-icon"><BellRing size={20} /></div><div><h2>اعلان‌ها و یادآوری‌ها</h2><p>یادآوری‌های داخل برنامه طبق سررسید واقعی محاسبه می‌شوند؛ پیام خارجی ارسال نمی‌شود.</p></div></div>
          <ReminderOption title="چک‌ها" description="چک‌های پرداختنی و دریافتیِ فعال" enabled={settings.checkRemindersEnabled} days={settings.checkReminderDays} onToggle={(value) => updateSettings('checkRemindersEnabled', value)} onDays={(value) => updateSettings('checkReminderDays', value)} />
          <ReminderOption title="اقساط" description="قسط‌های پرداخت‌نشده" enabled={settings.installmentRemindersEnabled} days={settings.installmentReminderDays} onToggle={(value) => updateSettings('installmentRemindersEnabled', value)} onDays={(value) => updateSettings('installmentReminderDays', value)} />
          <ReminderOption title="بدهی‌ها" description="بدهی‌های باز و پرداخت‌نشده" enabled={settings.debtRemindersEnabled} days={settings.debtReminderDays} onToggle={(value) => updateSettings('debtRemindersEnabled', value)} onDays={(value) => updateSettings('debtReminderDays', value)} />
          <ReminderOption title="طلب‌ها" description="طلب‌های باز و دریافت‌نشده" enabled={settings.receivableRemindersEnabled} days={settings.receivableReminderDays} onToggle={(value) => updateSettings('receivableRemindersEnabled', value)} onDays={(value) => updateSettings('receivableReminderDays', value)} />
          <div className="settings-form-footer"><span><BellRing size={15} /> وضعیت خوانده‌نشده در زنگوله بالای صفحه نمایش داده می‌شود.</span><button className="primary-button" type="button" disabled={saving === 'preferences'} onClick={() => savePreferences(['checkRemindersEnabled', 'installmentRemindersEnabled', 'debtRemindersEnabled', 'receivableRemindersEnabled', 'checkReminderDays', 'installmentReminderDays', 'debtReminderDays', 'receivableReminderDays'])}>{saving === 'preferences' ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />} ذخیره یادآوری‌ها</button></div>
        </article>}
      </div>
    </div>
  </section>
}

function ReminderOption({ title, description, enabled, days, onToggle, onDays }: { title: string; description: string; enabled: boolean; days: UserSettings['checkReminderDays']; onToggle: (value: boolean) => void; onDays: (value: UserSettings['checkReminderDays']) => void }) {
  return <div className="reminder-settings-row"><div className="reminder-settings-title"><div><strong>{title}</strong><small>{description}</small></div><button type="button" role="switch" aria-checked={enabled} className={`settings-switch ${enabled ? 'on' : ''}`} onClick={() => onToggle(!enabled)}><span /></button></div><label className="settings-field compact"><span>زمان یادآوری</span><select value={days} disabled={!enabled} onChange={(event) => onDays(Number(event.target.value) as UserSettings['checkReminderDays'])}>{reminderOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
}
