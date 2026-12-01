# Vault

Vault یک داشبورد RTL برای مدیریت امن حساب‌های بانکی آزمایشگاهی است.

## ساختار

- `frontend/`: React، TypeScript و Vite
- `backend/`: Express، TypeScript، PostgreSQL و Prisma

## نصب

```bash
cd frontend
npm install

cd ../backend
npm install
npm run prisma:generate
cp .env.example .env
```

## تنظیمات PostgreSQL

مقدار `DATABASE_URL` را در `backend/.env` قرار دهید:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/vault?schema=public"
SESSION_SECRET="یک-رمز-تصادفی-بلند"
FRONTEND_URL="http://localhost:5173"
COOKIE_SECURE=false
COOKIE_SAME_SITE="lax"
PORT=4000
```

برای HTTPS انتشار، `COOKIE_SECURE=true` و در صورت دامنه‌های مختلف `COOKIE_SAME_SITE=none` تنظیم کنید.

## Migration

```bash
cd backend
npm run prisma:migrate
npm run prisma:generate
```

برای اجرای Migration از روی پوشه migration آماده شده:

```bash
npm run prisma:deploy
```

## اجرا

بک‌اند:

```bash
cd backend
npm run dev
```

فرانت‌اند:

```bash
cd frontend
npm run dev
```

پورت‌ها:

- فرانت‌اند: `5173`
- بک‌اند: `4000`

## امنیت

- Cvv2 و PAN کامل ذخیره نمی‌شوند.
- فقط چهار رقم پایانی کارت آزمایشگاهی نگهداری می‌شود.
- رمز عبور کاربران با bcrypt هش می‌شود.
- نشست‌ها در PostgreSQL نگهداری می‌شوند و در کوکی HttpOnly قرار می‌گیرند.
- درخواست‌های تغییر داده با Origin و CSRF token محافظت می‌شوند.
