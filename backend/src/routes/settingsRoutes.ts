import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  changePassword,
  getNotifications,
  getProfile,
  getSettings,
  markNotificationRead,
  removeAvatar,
  saveAvatar,
  updateProfile,
  updateSettings,
} from '../controllers/settingsController.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'تلاش‌های تغییر رمز زیاد است؛ کمی بعد دوباره امتحان کنید.' },
})

router.use(requireAuth)
router.get('/', getSettings)
router.put('/', updateSettings)
router.get('/profile', getProfile)
router.put('/profile', updateProfile)
router.put('/profile/avatar', saveAvatar)
router.delete('/profile/avatar', removeAvatar)
router.post('/password', passwordChangeLimiter, changePassword)
router.get('/notifications', getNotifications)
router.patch('/notifications/:id/read', markNotificationRead)

export default router
