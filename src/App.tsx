
import { useState } from 'react'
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
} from 'lucide-react'

type Account = {
  id: number
  bank: string
  title: string
  expiryMonth: string
  expiryYear: string
  personalCode: string
  cardNumber: string
  color: string
}

function App() {
  const [accounts, setAccounts] = useState<Account[]>([
    
  ])

  const [showModal, setShowModal] = useState(false)
  const [personalCode, setPersonalCode] = useState('')
  const [expiryMonth, setExpiryMonth] = useState('')
  const [expiryYear, setExpiryYear] = useState('')
  const [bank, setBank] = useState('بانک ملت')
  const [title, setTitle] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)

  function addAccount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const newAccount: Account = {
      id: Date.now(),
      bank,
      title,
      cardNumber,
      color: '#8b5cf6',
      personalCode: personalCode,
      expiryMonth,
      expiryYear,
    }

    setAccounts([...accounts, newAccount])
    setTitle('')
    setCardNumber('')
    setExpiryMonth('')
    setExpiryYear('')
    setPersonalCode('')
    setShowModal(false)
  }

  return (
    <div className="app" dir="rtl">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Wallet size={24} /></div>
          <span>Vault</span>
        </div>

        <div className="menu-label">منوی اصلی</div>

        <nav>
          <a className="nav-item active">
            <LayoutDashboard size={20} />
            <span>داشبورد</span>
          </a>
          <a className="nav-item">
            <CreditCard size={20} />
            <span>حساب‌های بانکی</span>
          </a>
          <a className="nav-item">
            <Settings size={20} />
            <span>تنظیمات</span>
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">D</div>
            <div>
              <strong>کاربر مهمان</strong>
              <small>حساب شخصی</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="welcome">خوش آمدید 👋</span>
            <h2>داشبورد</h2>
          </div>

          <div className="top-actions">
            <button className="icon-button"><Search size={19} /></button>
            <button className="icon-button"><Bell size={19} /></button>
            <div className="avatar">D</div>
          </div>
        </header>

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
            <strong>{accounts.length}</strong>
            <small>حساب بانکی ثبت‌شده</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue"><CreditCard size={22} /></div>
            <span>کارت‌های بانکی</span>
            <strong>{accounts.length}</strong>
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

          <div className="accounts-grid">
            {accounts.map((account) => (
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
    <span>•••• •••• ••••</span>
    <strong>{account.cardNumber.slice(-4)}</strong>
  </div>

  <button
    className="outline-button"
    onClick={() => setSelectedAccount(account)}
  >
    مشاهده اطلاعات
  </button>
</div>
            ))}
          </div>
        </section>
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

             <label>شماره کارت</label>
<input
  type="text"
  required
  maxLength={19}
  inputMode="numeric"
  value={cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}
  onChange={(e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 16)
    setCardNumber(value)
  }}
  placeholder="6104 3376 9458 6487"
  dir="ltr"
/>


<label>Cvv2</label>
<input
  type="password"
  required
  minLength={3}
  maxLength={4}
  inputMode="numeric"
  pattern="[0-9]{3,4}"
  value={personalCode}
  onChange={(e) => {
    setPersonalCode(e.target.value.replace(/\D/g, '').slice(0, 4))
  }}
  placeholder="کد ۳ یا ۴ رقمی"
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


{selectedAccount && (
  <div
    className="modal-overlay"
    onClick={() => setSelectedAccount(null)}
  >
    <div
      className="modal"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-header">
        <div>
          <h3>جزئیات حساب بانکی</h3>
          <p>اطلاعات حساب انتخاب‌شده</p>
        </div>

        <button
          className="icon-button"
          onClick={() => setSelectedAccount(null)}
        >
          <X size={20} />
        </button>
      </div>

      <div className="account-details">
        <label>نام بانک</label>
        <div>{selectedAccount.bank}</div>

        <label>عنوان حساب</label>
        <div>{selectedAccount.title}</div>

        <label>شماره کارت</label>
        <div dir="ltr" className="detail-card-number">
          {selectedAccount.cardNumber.replace(
            /(\d{4})(?=\d)/g,
            '$1 '
          )}
        </div>

        <div className="detail-item">
        <span>کد شخصی کارت</span>
       <div>{selectedAccount.personalCode}</div>
      </div>
      </div>
    </div>
  </div>
)}



    </div>
  )
}

export default App
