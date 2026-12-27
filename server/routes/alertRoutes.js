import express from 'express';
import {
  getAlerts,
  getAlertById,
  updateAlertStatus,
  triggerOverdueCheck,
  createManualAlert,
} from '../controllers/alertController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getAlerts);
router.post('/check-overdue', triggerOverdueCheck);
router.post('/manual', createManualAlert);
router.get('/:id', getAlertById);
router.put('/:id/status', updateAlertStatus);

export default router;
