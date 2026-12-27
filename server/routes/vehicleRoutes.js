import express from 'express';
import {
  registerVehicleAndJourney,
  regenerateTrackingToken,
  recordCheckpointScan,
  searchVehicles,
  getVehicleById,
  getJourneys,
  getJourneyById,
  simulateOCR,
} from '../controllers/vehicleController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.post('/register', authorize('police', 'checkpoint'), registerVehicleAndJourney);
router.post('/scan', authorize('police', 'checkpoint'), recordCheckpointScan);
router.get('/search', searchVehicles);
router.get('/journeys', getJourneys);
router.get('/journeys/:id', getJourneyById);
router.post('/journeys/:id/tracking-token', authorize('police', 'checkpoint'), regenerateTrackingToken);
router.post('/ocr-simulate', simulateOCR);
router.get('/:id', getVehicleById);

export default router;
