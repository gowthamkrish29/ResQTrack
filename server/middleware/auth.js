import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'resqtrack_secure_jwt_key_987654321_secret'
      );

      const user = await User.findById(decoded.id)
        .select('-password')
        .populate('assignedCheckpoint', 'checkpointName checkpointCode location checkpointType');

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User no longer exists or session is invalid',
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Account has been deactivated. Contact an administrator.',
        });
      }

      req.user = user;
      next();
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authorization token',
      });
    }
  } else {
    return res.status(401).json({
      success: false,
      message: 'Authorization token is required to access this endpoint',
    });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Role '${req.user ? req.user.role : 'unauthorized'}' is not authorized to perform this action.`,
      });
    }
    next();
  };
};

export const enforceCheckpointAccess = (req, res, next) => {
  // Police officers can access any checkpoint
  if (req.user.role === 'police') {
    return next();
  }

  // Checkpoint staff can only access their assigned checkpoint
  if (req.user.role === 'checkpoint') {
    const requestedCheckpointId = req.body.checkpoint || req.query.checkpointId || req.params.checkpointId;
    
    if (requestedCheckpointId && req.user.assignedCheckpoint) {
      const assignedId = req.user.assignedCheckpoint._id
        ? req.user.assignedCheckpoint._id.toString()
        : req.user.assignedCheckpoint.toString();

      if (assignedId !== requestedCheckpointId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Checkpoint staff can only manage operations at their assigned checkpoint.',
        });
      }
    }
  }

  next();
};
