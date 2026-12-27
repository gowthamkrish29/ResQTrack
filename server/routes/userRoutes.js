import express from 'express';
import {
  getUsers,
  createUser,
  updateUser,
} from '../controllers/userController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.use(authorize('police'));

router.get('/', getUsers);
router.post('/', createUser);
router.put('/:id', updateUser);

export default router;
