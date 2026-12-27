import express from 'express';
import {
  getDriverTrackingSession,
  submitDriverLocation,
  stopDriverLocationSharing,
} from '../controllers/trackingController.js';

const router = express.Router();

router.get('/:token', getDriverTrackingSession);
router.post('/:token/location', submitDriverLocation);
router.post('/:token/stop', stopDriverLocationSharing);

export default router;
