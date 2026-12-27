import express from 'express';
import {
  getEmergencyCases,
  getEmergencyCaseById,
  createEmergencyCase,
  addProgressNote,
  updateCaseStatus,
  assignRescueTeam,
} from '../controllers/caseController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getEmergencyCases);
router.get('/:id', getEmergencyCaseById);
router.post('/', authorize('police'), createEmergencyCase);
router.post('/:id/notes', authorize('rescue', 'police'), addProgressNote);
router.put('/:id/status', authorize('rescue', 'police'), updateCaseStatus);
router.put('/:id/assign', authorize('police'), assignRescueTeam);

export default router;
