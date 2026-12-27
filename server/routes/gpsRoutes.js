import express from 'express';
import {
  getLiveGpsData,
  getJourneyGpsHistory,
  updateVehicleGpsTelemetry,
  updateRescueLocation,
} from '../controllers/gpsController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/live', getLiveGpsData);
router.get('/history/:journeyId', getJourneyGpsHistory);
router.post('/telemetry', updateVehicleGpsTelemetry);
router.post('/rescue-location', authorize('rescue', 'police'), updateRescueLocation);

export default router;
