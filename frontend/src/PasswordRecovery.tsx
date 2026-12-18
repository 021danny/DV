import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, LoaderCircle, Mail, ShieldCheck, Wallet } from 'lucide-react'

type Mode = 'forgot' | 'reset'
type Props = {
  mode: Mode
  apiUrl: string
  onBackToLogin: () => void
  onResetSuccess: () => void
}

function readAndClearResetToken() {
  const params = new URLSearchParams(window.location.hash.slice(1))
  const token = params.get('token') ?? new URLSearchParams(window.location.search).get('token') ?? ''
  if (token) window.history.replaceState(null, '', window.location.pathname)
  return token
}

export default function PasswordRecovery({ mode, apiUrl, onBackToLogin, onResetSuccess }: Props) {
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [token] = useState(readAndClearResetToken)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setError('')
    setMessage('')

    if (mode === 'reset' && !token) {
      setError('لینک بازیابی معتبر نیست یا منقضی شده است. دوباره درخواست بازیابی رمز بدهید.')
      return
    }
    if (mode === 'reset' && newPassword !== confirmPassword) {
      setError('رمز عبور جدید و تکرار آن یکسان نیستند.')
      return
    }
    if (mode === 'reset' && new TextEncoder().encode(newPassword).length > 72) {
      setError('رمز عبور جدید بیش از حد مجاز است.')
      return
    }

    setLoading(true)
    try {
      const csrfResponse = await fetch(`${apiUrl}/api/auth/csrf`, { credentials: 'include' })
      const csrfData = await csrfResponse.json().catch(() => ({}))
      if (!csrfResponse.ok || typeof csrfData.csrfToken !== 'string') {
        throw new Error(csrfData.message || 'دریافت توکن امنیتی ناموفق بود.')
      }

      const body = mode === 'forgot'
        ? { email }
        : { token, newPassword, confirmPassword }
      const response = await fetch(`${apiUrl}/api/auth/${mode === 'forgot' ? 'forgot-password' : 'reset-password'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfData.csrfToken },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'درخواست انجام نشد. دوباره تلاش کنید.')

      if (mode === 'forgot') {
        setMessage(data.message || 'اگر ایمیلی با این نشانی ثبت شده باشد، لینک بازیابی برای آن ارسال خواهد شد.')
      } else {
        setMessage(data.message || 'رمز عبور تغییر کرد. اکنون با رمز جدید وارد شوید.')
        setNewPassword('')
        setConfirmPassword('')
        onResetSuccess()
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'ارتباط با سرور ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  const isForgot = mode === 'forgot'
  return <div className="auth-shell" dir="rtl">
    <div className="auth-card recovery-card">
      <div className="brand auth-brand"><div className="brand-icon"><Wallet size={24} /></div><span>Vault</span></div>
      <div className="recovery-title-icon">{isForgot ? <Mail size={21} /> : <KeyRound size={21} />}</div>
      <h2>{isForgot ? 'بازیابی رمز عبور' : 'انتخاب رمز عبور جدید'}</h2>
      <p className="auth-subtitle">{isForgot ? 'ایمیل حساب خود را وارد کنید تا لینک بازیابی برایتان ارسال شود.' : 'رمز جدیدی انتخاب کنید تا دوباره به حساب Vault دسترسی داشته باشید.'}</p>

      {message && <div className="recovery-success" role="status">{message}</div>}
      {error && <div className="auth-error" role="alert">{error}</div>}

      {!(mode === 'reset' && message) && <form className="auth-form" onSubmit={submit}>
        {isForgot ? <><label htmlFor="recovery-email">ایمیل</label><input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></> : <>
          <label htmlFor="new-password">رمز عبور جدید</label>
          <div className="password-field"><input id="new-password" type={showPasswords ? 'text' : 'password'} required minLength={10} maxLength={72} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} dir="ltr" /><button type="button" className="password-toggle" aria-label={showPasswords ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'} onClick={() => setShowPasswords((show) => !show)}>{showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
          <label htmlFor="confirm-password">تکرار رمز عبور جدید</label>
          <div className="password-field"><input id="confirm-password" type={showPasswords ? 'text' : 'password'} required minLength={10} maxLength={72} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} dir="ltr" /></div>
          <p className="recovery-hint"><ShieldCheck size={15} /> حداقل ۱۰ نویسه؛ حداکثر ۷۲ بایت در رمزگذاری امن.</p>
        </>}
        <button className="primary-button auth-submit" type="submit" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> در حال پردازش...</> : isForgot ? 'ارسال لینک بازیابی' : 'تغییر رمز عبور'}</button>
      </form>}

      <button type="button" className="recovery-back" onClick={onBackToLogin}><ArrowRight size={16} /> بازگشت به ورود</button>
    </div>
  </div>
}
