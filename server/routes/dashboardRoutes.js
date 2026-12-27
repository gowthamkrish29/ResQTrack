import express from 'express';
import {
  getPoliceDashboardStats,
  getCheckpointDashboardStats,
  getRescueDashboardStats,
  getReportsAndAnalytics,
} from '../controllers/dashboardController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

router.get('/police', authorize('police'), getPoliceDashboardStats);
router.get('/checkpoint', authorize('checkpoint', 'police'), getCheckpointDashboardStats);
router.get('/rescue', authorize('rescue', 'police'), getRescueDashboardStats);
router.get('/reports', getReportsAndAnalytics);

export default router;
