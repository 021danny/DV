import { useCallback, useEffect, useState } from 'react'
import {
  LayoutDashboard,
  CreditCard,
  Settings,
  Bell,
  Plus,
  Wallet,
  ArrowUpLeft,
  Search,
  X,
  Pencil,
  Trash2,
  LogOut,
  Eye,
  EyeOff,
  CircleCheck,
} from 'lucide-react'
import FinancialModule from './FinancialModule'
import SettingsModule from './SettingsModule'
import PasswordRecovery from './PasswordRecovery'
import { defaultUserSettings, type InAppNotification, type Profile, type UserSettings } from './types/settings'
import { formatDate, formatMoney, formatNumber } from './utils/locale'

type Account = {
  id: string
  bank: string
  title: string
  expiryMonth: string
  expiryYear: string
  cardNumber: string
  color: string
}

type User = {
  id: string
  firstName: string
  lastName: string
  email: string
}

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000'

function App() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [showModal, setShowModal] = useState(false)
  const [expiryMonth, setExpiryMonth] = useState('')
  const [expiryYear, setExpiryYear] = useState('')
  const [bank, setBank] = useState('بانک ملت')
  const [title, setTitle] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState<Account | null>(null)

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgot' | 'reset'>(() => {
    if (window.location.pathname === '/forgot-password') return 'forgot'
    if (window.location.pathname === '/reset-password') return 'reset'
    return 'login'
  })
  const [authError, setAuthError] = useState('')
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false)
  const [csrfToken, setCsrfToken] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeView, setActiveView] = useState<'dashboard' | 'financial' | 'settings'>('dashboard')
  const [financialTab, setFinancialTab] = useState<'overview' | 'checks' | 'loans' | 'records' | 'calendar'>('overview')
  const [preferences, setPreferences] = useState<UserSettings>(defaultUserSettings)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [notifications, setNotifications] = useState<InAppNotification[]>([])
  const [showNotifications, setShowNotifications] = useState(false)

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === '/forgot-password') setAuthView('forgot')
      else if (window.location.pathname === '/reset-password') setAuthView('reset')
      else setAuthView('login')
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function accountFromApi(account: {
    id: string
    bankName: string
    title: string
    cardNumber: string
    expiryMonth: string
    expiryYear: string
    color: string
  }): Account {
    return {
      id: account.id,
      bank: account.bankName,
      title: account.title,
      cardNumber: account.cardNumber,
      expiryMonth: account.expiryMonth,
      expiryYear: account.expiryYear,
      color: account.color,
    }
  }

  async function loadAccounts() {
    const response = await fetch(`${API_URL}/api/accounts`, { credentials: 'include' })
    if (!response.ok) return
    const data = await response.json()
    setAccounts(data.accounts.map(accountFromApi))
  }

  useEffect(() => {
    async function checkSession() {
      try {
        const csrfResponse = await fetch(`${API_URL}/api/auth/csrf`, { credentials: 'include' })
        if (csrfResponse.ok) {
          const csrfData = await csrfResponse.json()
          setCsrfToken(csrfData.csrfToken)
        }

        const meResponse = await fetch(`${API_URL}/api/auth/me`, { credentials: 'include' })
        if (meResponse.ok) {
          const meData = await meResponse.json()
          setCurrentUser(meData.user)
          setProfile({ ...meData.user, avatar: null })

          const accountsResponse = await fetch(`${API_URL}/api/accounts`, { credentials: 'include' })
          if (accountsResponse.ok) {
            const accountsData = await accountsResponse.json()
            setAccounts(accountsData.accounts.map((account: {
              id: string
              bankName: string
              title: string
              cardNumber: string
              expiryMonth: string
              expiryYear: string
              color: string
            }) => ({
              id: account.id,
              bank: account.bankName,
              title: account.title,
              cardNumber: account.cardNumber,
              expiryMonth: account.expiryMonth,
              expiryYear: account.expiryYear,
              color: account.color,
            })))
          }
        }
      } finally {
        setAuthChecked(true)
      }
    }
    void checkSession()
  }, [])

  const refreshCsrfToken = useCallback(async () => {
    const response = await fetch(`${API_URL}/api/auth/csrf`, { credentials: 'include' })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || typeof data.csrfToken !== 'string') {
      throw new Error(data.message || 'دریافت توکن امنیتی ناموفق بود.')
    }
    setCsrfToken(data.csrfToken)
    return data.csrfToken as string
  }, [])

  const authenticatedRequest = useCallback(async (path: string, options: RequestInit = {}, token = csrfToken) => {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
        ...options.headers,
      },
    })

    if (response.status === 204) return null
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      if (Array.isArray(data.errors)) {
        console.error('[API validation failed]', { path, errors: data.errors })
      }
      throw new Error(data.message || 'درخواست ناموفق بود.')
    }
    return data
  }, [csrfToken])

  const updateProfile = useCallback((value: Profile) => {
    setProfile(value)
    setCurrentUser((user) => user && (user.firstName !== value.firstName || user.lastName !== value.lastName || user.email !== value.email)
      ? { ...user, firstName: value.firstName, lastName: value.lastName, email: value.email }
      : user)
  }, [])

  const loadNotifications = useCallback(async () => {
    try {
      const data = await authenticatedRequest('/api/settings/notifications')
      setNotifications(data.notifications)
    } catch {
      setNotifications([])
    }
  }, [authenticatedRequest])

  const handlePreferencesChange = useCallback((value: UserSettings) => {
    setPreferences(value)
    void loadNotifications()
  }, [loadNotifications])

  useEffect(() => {
    if (!currentUser) return
    let active = true
    Promise.all([
      authenticatedRequest('/api/settings'),
      authenticatedRequest('/api/settings/profile'),
      authenticatedRequest('/api/settings/notifications'),
    ]).then(([settingsData, profileData, notificationData]) => {
      if (!active) return
      setPreferences(settingsData.settings)
      setProfile(profileData.profile)
      setNotifications(notificationData.notifications)
      setCurrentUser((user) => user && (user.firstName !== profileData.profile.firstName || user.lastName !== profileData.profile.lastName || user.email !== profileData.profile.email)
        ? { ...user, firstName: profileData.profile.firstName, lastName: profileData.profile.lastName, email: profileData.profile.email }
        : user)
    }).catch(() => {
      if (active) setNotifications([])
    })
    return () => { active = false }
  }, [currentUser, authenticatedRequest])

  async function markNotificationRead(notification: InAppNotification) {
    if (notification.readAt) return
    try {
      await authenticatedRequest(`/api/settings/notifications/${notification.id}/read`, { method: 'PATCH' })
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item))
    } catch {
      // Keep the notification unread if the update fails; the next refresh will retry.
    }
  }

  async function addAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      const data = await authenticatedRequest('/api/accounts', {
        method: 'POST',
        body: JSON.stringify({
          bankName: bank,
          title,
          cardNumber,
          expiryMonth,
          expiryYear,
          color: '#8b5cf6',
        }),
      })
      setAccounts((currentAccounts) => [accountFromApi(data.account), ...currentAccounts])
      setTitle('')
      setCardNumber('')
      setExpiryMonth('')
      setExpiryYear('')
      setShowModal(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'ثبت حساب ناموفق بود.')
    }
  }

  function openAccountDetails(account: Account) {
    setSelectedAccount(account)
    setEditForm({ ...account })
    setIsEditing(false)
  }

  async function saveAccountEdits(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editForm) return

    try {
      const data = await authenticatedRequest(`/api/accounts/${editForm.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          bankName: editForm.bank,
          title: editForm.title,
          cardNumber: editForm.cardNumber,
          expiryMonth: editForm.expiryMonth,
          expiryYear: editForm.expiryYear,
          color: editForm.color,
        }),
      })
      const updated = accountFromApi(data.account)
      setAccounts((currentAccounts) =>
        currentAccounts.map((account) => account.id === updated.id ? updated : account),
      )
      setSelectedAccount(updated)
      setIsEditing(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'ویرایش حساب ناموفق بود.')
    }
  }

  async function deleteAccount() {
    if (!selectedAccount) return

    if (!window.confirm(`حساب «${selectedAccount.title || selectedAccount.bank}» حذف شود؟`)) return

    try {
      await authenticatedRequest(`/api/accounts/${selectedAccount.id}`, { method: 'DELETE' })
      setAccounts((currentAccounts) =>
        currentAccounts.filter((account) => account.id !== selectedAccount.id),
      )
      setSelectedAccount(null)
      setEditForm(null)
      setIsEditing(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'حذف حساب ناموفق بود.')
    }
  }

  async function submitAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (isAuthSubmitting) return

    setAuthError('')
    setIsAuthSubmitting(true)

    try {
      const isRegister = authView === 'register'
      const body = isRegister
        ? { firstName, lastName, email, password, confirmPassword }
        : { email, password }

      const freshCsrfToken = await refreshCsrfToken()
      const data = await authenticatedRequest(
        isRegister ? '/api/auth/register' : '/api/auth/login',
        { method: 'POST', body: JSON.stringify(body) },
        freshCsrfToken,
      )

      if (typeof data.csrfToken === 'string') {
        setCsrfToken(data.csrfToken)
      }
      setCurrentUser(data.user)
      setProfile({ ...data.user, avatar: null })
      setPassword('')
      setConfirmPassword('')
      await loadAccounts()
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'ورود ناموفق بود.')
      await refreshCsrfToken().catch(() => {})
    } finally {
      setIsAuthSubmitting(false)
    }
  }

  async function logout() {
    if (isAuthSubmitting) return
    setIsAuthSubmitting(true)

    try {
      await authenticatedRequest('/api/auth/logout', { method: 'POST' })
      setCurrentUser(null)
      setProfile(null)
      setPreferences(defaultUserSettings)
      setNotifications([])
      setAccounts([])
      setSearchQuery('')
      setActiveView('dashboard')
      setFinancialTab('overview')
      setSelectedAccount(null)
      setEditForm(null)
      setAuthView('login')
      setEmail('')
      setPassword('')
      await refreshCsrfToken()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'خروج ناموفق بود.')
    } finally {
      setIsAuthSubmitting(false)
    }
  }

  function navigateAuthView(view: 'login' | 'forgot' | 'reset') {
    setAuthView(view)
    const path = view === 'forgot' ? '/forgot-password' : view === 'reset' ? '/reset-password' : '/'
    window.history.pushState(null, '', path)
  }

  if (!authChecked) {
    return <div className="auth-shell" dir="rtl"><div className="auth-card">در حال بررسی نشست...</div></div>
  }

  if (authView === 'forgot' || authView === 'reset') {
    return <PasswordRecovery
      mode={authView}
      apiUrl={API_URL}
      onBackToLogin={() => navigateAuthView('login')}
      onResetSuccess={() => {
        setCurrentUser(null)
        setProfile(null)
        setPreferences(defaultUserSettings)
        setNotifications([])
        setAccounts([])
      }}
    />
  }

  if (!currentUser) {
    return (
      <div className="auth-shell" dir="rtl">
        <div className="auth-card">
          <div className="brand auth-brand">
            <div className="brand-icon"><Wallet size={24} /></div>
            <span>Vault</span>
          </div>
          <h2>{authView === 'login' ? 'ورود به Vault' : 'ایجاد حساب کاربری'}</h2>
          <p className="auth-subtitle">
            {authView === 'login' ? 'برای مدیریت حساب‌های خود وارد شوید.' : 'اطلاعات کاربری خود را وارد کنید.'}
          </p>

          <form className="auth-form" onSubmit={submitAuth}>
            {authView === 'register' && (
              <div className="auth-grid">
                <div>
                  <label>نام</label>
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                </div>
                <div>
                  <label>نام خانوادگی</label>
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                </div>
              </div>
            )}

            <label>ایمیل</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />

            <label>رمز عبور</label>
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                title={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {authView === 'register' && (
              <>
                <label>تکرار رمز عبور</label>
                <div className="password-field">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    dir="ltr"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? 'مخفی کردن تکرار رمز عبور' : 'نمایش تکرار رمز عبور'}
                    title={showConfirmPassword ? 'مخفی کردن تکرار رمز عبور' : 'نمایش تکرار رمز عبور'}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}

            {authError && <div className="auth-error">{authError}</div>}

            {authView === 'login' && <button type="button" className="forgot-password-link" onClick={() => navigateAuthView('forgot')}>رمز عبور را فراموش کرده‌ام؟</button>}

            <button className="primary-button auth-submit" type="submit" disabled={isAuthSubmitting}>
              {isAuthSubmitting ? 'در حال پردازش...' : (authView === 'login' ? 'ورود' : 'ثبت‌نام')}
            </button>
          </form>

          <button
            type="button"
            className="auth-switch"
            onClick={() => {
              setAuthError('')
              setAuthView(authView === 'login' ? 'register' : 'login')
            }}
          >
            {authView === 'login' ? 'حساب ندارید؟ ثبت‌نام کنید' : 'قبلاً حساب دارید؟ وارد شوید'}
          </button>
        </div>
      </div>
    )
  }

  const normalizedSearchQuery = searchQuery.trim().toLocaleLowerCase()
  const filteredAccounts = normalizedSearchQuery
    ? accounts.filter((account) => {
        const lastFourDigits = account.cardNumber.slice(-4)
        return account.bank.toLocaleLowerCase().includes(normalizedSearchQuery)
          || account.title.toLocaleLowerCase().includes(normalizedSearchQuery)
          || lastFourDigits.includes(normalizedSearchQuery)
      })
    : accounts

  return (
    <div className="app" dir="rtl">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Wallet size={24} /></div>
          <span>Vault</span>
        </div>

        <div className="menu-label">منوی اصلی</div>

        <nav>
          <a
            className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <LayoutDashboard size={20} />
            <span>داشبورد</span>
          </a>
          <a
            className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <CreditCard size={20} />
            <span>حساب‌های بانکی</span>
          </a>
          <div className="financial-sidebar-group">
            <a
              className={`nav-item ${activeView === 'financial' ? 'active' : ''}`}
              onClick={() => {
                setActiveView('financial')
                setFinancialTab('overview')
              }}
            >
              <Wallet size={20} />
              <span>مدیریت مالی</span>
            </a>
            {activeView === 'financial' && (
              <div className="financial-submenu">
                <button type="button" className={financialTab === 'checks' ? 'active' : ''} onClick={() => setFinancialTab('checks')}>چک‌ها</button>
                <button type="button" className={financialTab === 'loans' ? 'active' : ''} onClick={() => setFinancialTab('loans')}>اقساط</button>
                <button type="button" className={financialTab === 'records' ? 'active' : ''} onClick={() => setFinancialTab('records')}>بدهی‌ها و طلب‌ها</button>
              </div>
            )}
          </div>
          <a
            className={`nav-item ${activeView === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveView('settings')}
          >
            <Settings size={20} />
            <span>تنظیمات</span>
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">{profile?.avatar ? <img src={profile.avatar} alt="" /> : currentUser.firstName.charAt(0).toUpperCase()}</div>
            <div>
              <strong>{currentUser.firstName} {currentUser.lastName}</strong>
              <small>{currentUser.email}</small>
            </div>
          </div>
          <button type="button" className="logout-button" onClick={logout} disabled={isAuthSubmitting}>
            <LogOut size={17} />
            خروج از حساب
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="welcome">خوش آمدید 👋</span>
            <h2>{activeView === 'financial' ? 'مدیریت مالی' : activeView === 'settings' ? 'تنظیمات' : 'داشبورد'}</h2>
          </div>

          <div className="top-actions">
            <button className="icon-button"><Search size={19} /></button>
            <div className="notification-anchor">
              <button className="icon-button notification-button" aria-label="اعلان‌ها" onClick={() => { setShowNotifications((shown) => !shown); if (!showNotifications) void loadNotifications() }}><Bell size={19} />{notifications.some((item) => !item.readAt) && <i />}</button>
              {showNotifications && <div className="notification-popover"><div className="notification-popover-heading"><strong>اعلان‌های سررسید</strong><span>{notifications.filter((item) => !item.readAt).length} خوانده‌نشده</span></div>{notifications.length ? notifications.map((item) => <button type="button" className={`notification-entry ${item.readAt ? 'read' : 'unread'}`} key={item.id} onClick={() => void markNotificationRead(item)}><span className="notification-entry-icon"><CircleCheck size={17} /></span><span className="notification-entry-copy"><strong>{item.title}</strong><small>{formatDate(item.dueDate, preferences)} · {formatMoney(item.amount, preferences)}</small><small>{item.type === 'CHECK' ? 'چک' : item.type === 'INSTALLMENT' ? 'قسط' : item.type === 'DEBT' ? 'بدهی' : 'طلب'}</small></span>{!item.readAt && <i />}</button>) : <p className="notification-empty">اعلان سررسید فعالی وجود ندارد.</p>}</div>}
            </div>
            <div className="avatar">{profile?.avatar ? <img src={profile.avatar} alt="" /> : currentUser.firstName.charAt(0).toUpperCase()}</div>
          </div>
        </header>

        <nav className="mobile-app-nav" aria-label="ناوبری اصلی">
          <button type="button" className={activeView === 'dashboard' ? 'active' : ''} onClick={() => setActiveView('dashboard')}><LayoutDashboard size={17} />داشبورد</button>
          <button type="button" className={activeView === 'financial' ? 'active' : ''} onClick={() => { setActiveView('financial'); setFinancialTab('overview') }}><Wallet size={17} />مالی</button>
          <button type="button" className={activeView === 'settings' ? 'active' : ''} onClick={() => setActiveView('settings')}><Settings size={17} />تنظیمات</button>
        </nav>

        {activeView === 'financial' ? (
          <FinancialModule
            key={financialTab}
            apiUrl={API_URL}
            authenticatedRequest={authenticatedRequest}
            initialTab={financialTab}
            preferences={preferences}
          />
        ) : activeView === 'settings' ? (
          <SettingsModule
            authenticatedRequest={authenticatedRequest}
            profile={profile ?? { ...currentUser, avatar: null }}
            preferences={preferences}
            onProfileChange={updateProfile}
            onPreferencesChange={handlePreferencesChange}
            onCsrfTokenChange={setCsrfToken}
          />
        ) : (
          <>
            <section className="hero">
              <div>
                <span className="hero-label">مدیریت هوشمند اطلاعات بانکی</span>
                <h1>همه حساب‌هایت، یک‌جا!</h1>
                <p>اطلاعات حساب‌های بانکی خود را ساده و امن مدیریت کن.</p>
                <button className="primary-button" onClick={() => setShowModal(true)}>
                  <Plus size={19} />
                  افزودن حساب جدید
                </button>
              </div>
              <div className="hero-icon"><Wallet size={100} /></div>
            </section>

            <section className="stats">
              <div className="stat-card">
                <div className="stat-icon purple"><Wallet size={22} /></div>
                <span>تعداد حساب‌ها</span>
                <strong>{formatNumber(accounts.length, preferences)}</strong>
                <small>حساب بانکی ثبت‌شده</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon blue"><CreditCard size={22} /></div>
                <span>کارت‌های بانکی</span>
                <strong>{formatNumber(accounts.length, preferences)}</strong>
                <small>کارت ثبت‌شده</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon green"><ArrowUpLeft size={22} /></div>
                <span>وضعیت حساب</span>
                <strong className="status-text">فعال</strong>
                <small>مدیریت اطلاعات شخصی</small>
              </div>
            </section>

            <section className="accounts-section">
              <div className="section-heading">
                <div>
                  <h3>حساب‌های بانکی من</h3>
                  <p>لیست حساب‌های ثبت‌شده شما</p>
                </div>
                <button className="outline-button" onClick={() => setShowModal(true)}>
                  <Plus size={17} />
                  حساب جدید
                </button>
              </div>

              <div className="account-search">
                <Search className="search-icon" size={19} aria-hidden="true" />
                <input
                  id="account-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جست‌وجو بر اساس بانک، عنوان حساب یا چهار رقم آخر کارت"
                  aria-label="جست‌وجو در حساب‌های بانکی"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="clear-search"
                    onClick={() => setSearchQuery('')}
                    aria-label="پاک کردن عبارت جست‌وجو"
                    title="پاک کردن جست‌وجو"
                  >
                    <X size={17} />
                  </button>
                )}
              </div>

              <div className="accounts-grid">
                {filteredAccounts.length > 0 ? (
                  filteredAccounts.map((account) => (
                    <div className="bank-card" key={account.id}>
                      <div className="bank-card-top">
                        <div className="bank-logo" style={{ background: account.color }}>
                          <Wallet size={23} />
                        </div>
                        <span className="card-status">فعال</span>
                      </div>

                      <h4>{account.bank}</h4>
                      <p>{account.title}</p>

                      <div className="card-number">
                        <strong>{account.cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}</strong>
                      </div>

                      <button
                        className="outline-button"
                        onClick={() => openAccountDetails(account)}
                      >
                        مشاهده اطلاعات
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="no-results">
                    <Search size={28} aria-hidden="true" />
                    <p>هیچ حسابی پیدا نشد</p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>افزودن حساب بانکی</h3>
                <p>اطلاعات حساب جدید را وارد کن.</p>
              </div>
              <button className="icon-button" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={addAccount}>
              <label>نام بانک</label>
              <input type="text"
              required
              
              onChange={(e) => setBank(e.target.value)}
              placeholder="مثلاً بانک ملت" />
              {/* <select value={bank} onChange={(e) => setBank(e.target.value)}>
                <option>بانک ملت</option>
                <option>بانک سامان</option>
                <option>بانک ملی</option>
                <option>بانک تجارت</option>
                <option>بانک صادرات</option>
                <option>بانک کشاورزی</option>
              </select> */}

              <label>عنوان حساب</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً حساب پس‌انداز"
              />

             <label>شماره کارت (۱۶ رقم)</label>
<input
  type="text"
  required
  maxLength={16}
  inputMode="numeric"
  pattern="[0-9]{16}"
  value={cardNumber}
  onChange={(e) => {
    setCardNumber(e.target.value.replace(/\D/g, '').slice(0, 16))
  }}
  placeholder="6219861000000001"
  dir="ltr"
/>


<div className="expiry-fields">
  <div>
    <label>ماه انقضا</label>
    <input
      type="text"
      required
      inputMode="numeric"
      maxLength={2}
      pattern="0[1-9]|1[0-2]"
      value={expiryMonth}
      onChange={(e) => {
        setExpiryMonth(e.target.value.replace(/\D/g, '').slice(0, 2))
      }}
      placeholder="MM"
      dir="ltr"
    />
  </div>

  <div>
    <label>سال انقضا</label>
    <input
      type="text"
      required
      inputMode="numeric"
      maxLength={2}
      pattern="[0-9]{2}"
      value={expiryYear}
      onChange={(e) => {
        setExpiryYear(e.target.value.replace(/\D/g, '').slice(0, 2))
      }}
      placeholder="YY"
      dir="ltr"
    />
  </div>
</div>



              <button className="primary-button submit-button" type="submit">
                ثبت حساب
              </button>
            </form>
          </div>
        </div>
      )}


{selectedAccount && editForm && (
  <div
    className="modal-overlay"
    onClick={() => setSelectedAccount(null)}
  >
    <div
      className="modal account-modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-header">
        <div>
          <h3>{isEditing ? 'ویرایش حساب بانکی' : 'جزئیات حساب بانکی'}</h3>
          <p>{isEditing ? 'اطلاعات حساب را تغییر دهید.' : 'اطلاعات حساب انتخاب‌شده'}</p>
        </div>

        <button
          className="icon-button"
          onClick={() => setSelectedAccount(null)}
          aria-label="بستن"
        >
          <X size={20} />
        </button>
      </div>

      {isEditing ? (
        <form className="edit-account-form" onSubmit={saveAccountEdits}>
          <label>نام بانک</label>
          <input
            required
            value={editForm.bank}
            onChange={(e) => setEditForm({ ...editForm, bank: e.target.value })}
            placeholder="مثلاً بانک ملت"
          />

          <label>عنوان حساب</label>
          <input
            required
            value={editForm.title}
            onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            placeholder="مثلاً حساب پس‌انداز"
          />

          <label>شماره کارت (۱۶ رقم)</label>
          <input
            required
            maxLength={16}
            inputMode="numeric"
            pattern="[0-9]{16}"
            dir="ltr"
            value={editForm.cardNumber}
            onChange={(e) =>
              setEditForm({
                ...editForm,
                cardNumber: e.target.value.replace(/\D/g, '').slice(0, 16),
              })
            }
            placeholder="6219861000000001"
          />

          <div className="expiry-fields">
            <div>
              <label>ماه انقضا</label>
              <input
                required
                maxLength={2}
                inputMode="numeric"
                pattern="0[1-9]|1[0-2]"
                value={editForm.expiryMonth}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    expiryMonth: e.target.value.replace(/\D/g, '').slice(0, 2),
                  })
                }
                dir="ltr"
              />
            </div>
            <div>
              <label>سال انقضا</label>
              <input
                required
                maxLength={2}
                inputMode="numeric"
                pattern="[0-9]{2}"
                value={editForm.expiryYear}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    expiryYear: e.target.value.replace(/\D/g, '').slice(0, 2),
                  })
                }
                dir="ltr"
              />
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="outline-button"
              onClick={() => {
                setEditForm({ ...selectedAccount })
                setIsEditing(false)
              }}
            >
              انصراف
            </button>
            <button className="primary-button" type="submit">ذخیره تغییرات</button>
          </div>
        </form>
      ) : (
        <>
          <div className="account-details">
            <div className="detail-item">
              <span>نام بانک</span>
              <strong>{selectedAccount.bank}</strong>
            </div>

            <div className="detail-item">
              <span>عنوان حساب</span>
              <strong>{selectedAccount.title}</strong>
            </div>

            <div className="detail-item">
              <span>شماره کارت</span>
              <strong dir="ltr">
                {selectedAccount.cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}
              </strong>
            </div>

            <div className="detail-item">
              <span>انقضا</span>
              <strong dir="ltr">
                {selectedAccount.expiryMonth}/{selectedAccount.expiryYear}
              </strong>
            </div>
          </div>

          <div className="account-actions">
            <button
              className="primary-button edit-button"
              onClick={() => setIsEditing(true)}
            >
              <Pencil size={17} />
              ویرایش اطلاعات
            </button>

            <button
              type="button"
              className="danger-button"
              onClick={deleteAccount}
            >
              <Trash2 size={17} />
              حذف حساب
            </button>
          </div>
        </>
      )}
    </div>
  </div>
)}

    </div>
  )
}

export default App
