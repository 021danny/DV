import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { csrf, login, logout, me, register } from '../controllers/authController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'تعداد تلاش‌ها زیاد است؛ چند دقیقه دیگر امتحان کنید.' },
})

router.get('/csrf', csrf)
router.post('/register', authLimiter, register)
router.post('/login', authLimiter, login)
router.post('/logout', requireAuth, logout)
router.get('/me', requireAuth, me)

export default router
