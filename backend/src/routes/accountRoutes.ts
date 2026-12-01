import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import {
  createAccount,
  deleteAccount,
  getAccount,
  listAccounts,
  updateAccount,
} from '../controllers/accountsController.js'

const router = Router()
router.use(requireAuth)
router.get('/', listAccounts)
router.post('/', createAccount)
router.get('/:id', getAccount)
router.put('/:id', updateAccount)
router.delete('/:id', deleteAccount)

export default router
