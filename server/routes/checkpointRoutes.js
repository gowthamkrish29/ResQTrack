import express from 'express';
import {
  getCheckpoints,
  getCheckpointById,
  createCheckpoint,
  updateCheckpoint,
  getCheckpointVehicles,
} from '../controllers/checkpointController.js';
import { protect, authorize, enforceCheckpointAccess } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/', getCheckpoints);
router.get('/:id', getCheckpointById);
router.get('/:id/vehicles', enforceCheckpointAccess, getCheckpointVehicles);
router.post('/', authorize('police'), createCheckpoint);
router.put('/:id', authorize('police'), updateCheckpoint);

export default router;
