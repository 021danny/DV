import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import {
  createCheck,
  createLoan,
  createRecord,
  createRecordTransaction,
  deleteCheck,
  deleteLoan,
  deleteRecord,
  getCalendar,
  getDashboard,
  getReminders,
  listChecks,
  listLoans,
  listRecords,
  updateCheck,
  updateInstallment,
  updateLoan,
  updateRecord,
} from '../controllers/financialController.js'

const router = Router()
router.use(requireAuth)

router.get('/dashboard', getDashboard)
router.get('/calendar', getCalendar)
router.get('/reminders', getReminders)

router.get('/checks', listChecks)
router.post('/checks', createCheck)
router.put('/checks/:id', updateCheck)
router.delete('/checks/:id', deleteCheck)

router.get('/loans', listLoans)
router.post('/loans', createLoan)
router.put('/loans/:id', updateLoan)
router.delete('/loans/:id', deleteLoan)
router.put('/loans/:planId/installments/:installmentId', updateInstallment)

router.get('/records', listRecords)
router.post('/records', createRecord)
router.put('/records/:id', updateRecord)
router.delete('/records/:id', deleteRecord)
router.post('/records/:id/transactions', createRecordTransaction)

export default router
