import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { csrf, login, logout, me, register } from '../controllers/authController.js'
import { requestPasswordReset, resetPassword } from '../controllers/passwordResetController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'تعداد تلاش‌ها زیاد است؛ چند دقیقه دیگر امتحان کنید.' },
})
const passwordResetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'درخواست‌های بازیابی بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.' },
})
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'تلاش‌های تغییر رمز بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.' },
})

router.get('/csrf', csrf)
router.post('/register', authLimiter, register)
router.post('/login', authLimiter, login)
router.post('/forgot-password', passwordResetRequestLimiter, requestPasswordReset)
router.post('/reset-password', passwordResetLimiter, resetPassword)
router.post('/logout', requireAuth, logout)
router.get('/me', requireAuth, me)

export default router
