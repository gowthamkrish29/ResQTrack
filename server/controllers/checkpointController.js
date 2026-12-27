import Checkpoint from '../models/Checkpoint.js';
import Journey from '../models/Journey.js';

// @desc    Get all checkpoints
// @route   GET /api/checkpoints
// @access  Private
export const getCheckpoints = async (req, res, next) => {
  try {
    const checkpoints = await Checkpoint.find()
      .populate('assignedStaff', 'name email role contactPhone')
      .sort({ checkpointName: 1 });

    res.json({
      success: true,
      count: checkpoints.length,
      checkpoints,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single checkpoint
// @route   GET /api/checkpoints/:id
// @access  Private
export const getCheckpointById = async (req, res, next) => {
  try {
    const checkpoint = await Checkpoint.findById(req.params.id)
      .populate('assignedStaff', 'name email role contactPhone badgeNumber');

    if (!checkpoint) {
      return res.status(404).json({ success: false, message: 'Checkpoint not found' });
    }

    res.json({
      success: true,
      checkpoint,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create checkpoint
// @route   POST /api/checkpoints
// @access  Private (Police only)
export const createCheckpoint = async (req, res, next) => {
  try {
    const { checkpointName, checkpointCode, location, latitude, longitude, checkpointType, contactNumber } = req.body;

    const existing = await Checkpoint.findOne({ checkpointCode: checkpointCode.toUpperCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Checkpoint code already exists' });
    }

    const checkpoint = await Checkpoint.create({
      checkpointName,
      checkpointCode,
      location,
      latitude,
      longitude,
      checkpointType,
      contactNumber,
    });

    res.status(201).json({
      success: true,
      checkpoint,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update checkpoint
// @route   PUT /api/checkpoints/:id
// @access  Private (Police only)
export const updateCheckpoint = async (req, res, next) => {
  try {
    const checkpoint = await Checkpoint.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!checkpoint) {
      return res.status(404).json({ success: false, message: 'Checkpoint not found' });
    }

    res.json({
      success: true,
      checkpoint,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get active/overdue vehicles at specific checkpoint
// @route   GET /api/checkpoints/:id/vehicles
// @access  Private
export const getCheckpointVehicles = async (req, res, next) => {
  try {
    const journeys = await Journey.find({
      $or: [
        { entryCheckpoint: req.params.id },
        { lastRecordedCheckpoint: req.params.id },
      ],
      status: { $in: ['ACTIVE', 'OVERDUE'] },
    })
      .populate('vehicle')
      .populate('entryCheckpoint', 'checkpointName checkpointCode')
      .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode')
      .sort({ entryTime: -1 });

    res.json({
      success: true,
      count: journeys.length,
      journeys,
    });
  } catch (err) {
    next(err);
  }
};
