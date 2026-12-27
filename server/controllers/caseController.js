import EmergencyCase from '../models/EmergencyCase.js';
import Journey from '../models/Journey.js';
import Alert from '../models/Alert.js';

const RESOLVED_STATUSES = ['Resolved', 'Closed', 'RESOLVED', 'CLOSED'];

const VALID_CASE_STATUSES = [
  'Pending Verification',
  'Confirmed Emergency',
  'Assigned',
  'Rescue Team Dispatched',
  'Search in Progress',
  'Vehicle Located',
  'Rescue in Progress',
  'Resolved',
  'Closed',
  'Acknowledged',
  'Rescue In Progress',
  'DISPATCHED',
  'EN_ROUTE',
  'ON_SITE',
  'LOCATED',
  'RESCUED',
  'RESOLVED',
  'CLOSED',
];

// @desc    Get all emergency cases (filtered by role)
// @route   GET /api/cases
// @access  Private
export const getEmergencyCases = async (req, res, next) => {
  try {
    const { status, priority } = req.query;
    const filter = {};

    if (req.user.role === 'rescue') {
      filter.assignedRescueTeam = req.user._id;
    }

    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const cases = await EmergencyCase.find(filter)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
        ],
      })
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('resolvedBy', 'name badgeNumber')
      .populate('progressNotes.author', 'name role badgeNumber')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: cases.length,
      cases,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single emergency case details
// @route   GET /api/cases/:id
// @access  Private
export const getEmergencyCaseById = async (req, res, next) => {
  try {
    const emergencyCase = await EmergencyCase.findById(req.params.id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint' },
          { path: 'lastRecordedCheckpoint' },
          { path: 'expectedExitCheckpoint' },
        ],
      })
      .populate('alert')
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('resolvedBy', 'name badgeNumber')
      .populate('progressNotes.author', 'name role badgeNumber');

    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }

    if (req.user.role === 'rescue' && emergencyCase.assignedRescueTeam?._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only view emergency cases assigned to your team.',
      });
    }

    res.json({
      success: true,
      emergencyCase,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create new emergency case
// @route   POST /api/cases
// @access  Private (Police only)
export const createEmergencyCase = async (req, res, next) => {
  try {
    const {
      vehicleId,
      journeyId,
      alertId,
      assignedRescueTeam,
      incidentDescription,
      priority,
      status,
      lastKnownLocation,
    } = req.body;

    const journey = await Journey.findById(journeyId)
      .populate('vehicle')
      .populate('lastRecordedCheckpoint');

    if (!journey) {
      return res.status(404).json({ success: false, message: 'Referenced journey not found' });
    }

    const count = await EmergencyCase.countDocuments();
    const caseNumber = `CASE-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const hasExactGps = Boolean(journey.lastKnownLocation?.isGpsExact && journey.lastKnownLocation?.latitude);
    const locationData = lastKnownLocation || {
      latitude: hasExactGps ? journey.lastKnownLocation.latitude : null,
      longitude: hasExactGps ? journey.lastKnownLocation.longitude : null,
      checkpointName: journey.lastRecordedCheckpoint?.checkpointName || 'Unknown Checkpoint',
      isGpsExact: hasExactGps,
      recordedAt: hasExactGps ? journey.lastKnownLocation.recordedAt : journey.lastRecordedTime,
    };

    const initialStatus =
      status && VALID_CASE_STATUSES.includes(status)
        ? status
        : assignedRescueTeam
        ? 'Assigned'
        : 'Pending Verification';

    const emergencyCase = await EmergencyCase.create({
      caseNumber,
      vehicle: vehicleId || journey.vehicle._id,
      journey: journeyId,
      alert: alertId || null,
      assignedRescueTeam: assignedRescueTeam || null,
      incidentDescription,
      priority: priority || 'HIGH',
      lastKnownLocation: locationData,
      status: initialStatus,
      openedBy: req.user._id,
      progressNotes: [
        {
          note: `Emergency case initiated by Officer ${req.user.name}.`,
          timestamp: new Date(),
          author: req.user._id,
          previousStatus: '',
          statusAtNote: initialStatus,
        },
      ],
    });

    if (alertId) {
      await Alert.findByIdAndUpdate(alertId, {
        status: 'INVESTIGATING',
        assignedOfficer: req.user._id,
      });
    }

    const populatedCase = await EmergencyCase.findById(emergencyCase._id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
        ],
      })
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('progressNotes.author', 'name role badgeNumber');

    const io = req.app.get('io');
    if (io) {
      io.emit('case:new', {
        caseItem: populatedCase,
        message: `Emergency Case ${caseNumber} assigned (${priority || 'HIGH'} Priority)`,
      });
    }

    res.status(201).json({
      success: true,
      message: `Emergency Case ${caseNumber} successfully initiated.`,
      case: populatedCase,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Add progress note and optional status update to emergency case (append-only history)
// @route   POST /api/cases/:id/notes
// @access  Private (Rescue & Police)
export const addProgressNote = async (req, res, next) => {
  try {
    const { note, updateStatus } = req.body;

    if (!note || !note.trim()) {
      return res.status(400).json({ success: false, message: 'Progress note cannot be empty' });
    }

    const emergencyCase = await EmergencyCase.findById(req.params.id);
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }

    if (req.user.role === 'rescue' && emergencyCase.assignedRescueTeam?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized for this emergency case' });
    }

    const previousStatus = emergencyCase.status;

    if (updateStatus && VALID_CASE_STATUSES.includes(updateStatus)) {
      emergencyCase.status = updateStatus;
      if (RESOLVED_STATUSES.includes(updateStatus)) {
        emergencyCase.resolvedAt = new Date();
        emergencyCase.resolvedBy = req.user._id;
        if (emergencyCase.alert) {
          await Alert.findByIdAndUpdate(emergencyCase.alert, {
            status: 'RESOLVED',
            resolvedAt: new Date(),
            resolutionNotes: `Resolved via Emergency Case ${emergencyCase.caseNumber}`,
          });
        }
      }
    }

    emergencyCase.progressNotes.push({
      note: note.trim(),
      timestamp: new Date(),
      author: req.user._id,
      previousStatus,
      statusAtNote: emergencyCase.status,
    });

    await emergencyCase.save();

    const populatedCase = await EmergencyCase.findById(emergencyCase._id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
        ],
      })
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('progressNotes.author', 'name role badgeNumber');

    const io = req.app.get('io');
    if (io) {
      io.emit('case:updated', {
        caseItem: populatedCase,
        message: `Case ${emergencyCase.caseNumber} updated [${emergencyCase.status}] by ${req.user.name}`,
      });
    }

    res.json({
      success: true,
      message: 'Progress note added successfully',
      case: populatedCase,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update emergency case status
// @route   PUT /api/cases/:id/status
// @access  Private (Rescue & Police)
export const updateCaseStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;

    if (!status || !VALID_CASE_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid case status value.' });
    }

    const emergencyCase = await EmergencyCase.findById(req.params.id);
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Case not found' });
    }

    if (req.user.role === 'rescue' && emergencyCase.assignedRescueTeam?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized for this emergency case' });
    }

    const previousStatus = emergencyCase.status;
    emergencyCase.status = status;

    if (RESOLVED_STATUSES.includes(status)) {
      emergencyCase.resolvedAt = new Date();
      emergencyCase.resolvedBy = req.user._id;
      if (emergencyCase.alert) {
        await Alert.findByIdAndUpdate(emergencyCase.alert, {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolutionNotes: `Resolved via Emergency Case ${emergencyCase.caseNumber}`,
        });
      }
    }

    emergencyCase.progressNotes.push({
      note: note?.trim() ? note.trim() : `Status changed from ${previousStatus} to ${status}.`,
      timestamp: new Date(),
      author: req.user._id,
      previousStatus,
      statusAtNote: status,
    });

    await emergencyCase.save();

    const populatedCase = await EmergencyCase.findById(emergencyCase._id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
        ],
      })
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('progressNotes.author', 'name role badgeNumber');

    const io = req.app.get('io');
    if (io) {
      io.emit('case:updated', {
        caseItem: populatedCase,
        message: `Case ${emergencyCase.caseNumber} status updated to ${status}`,
      });
    }

    res.json({
      success: true,
      case: populatedCase,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Reassign rescue team to case
// @route   PUT /api/cases/:id/assign
// @access  Private (Police only)
export const assignRescueTeam = async (req, res, next) => {
  try {
    const { rescueTeamId } = req.body;

    const emergencyCase = await EmergencyCase.findById(req.params.id);
    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found' });
    }

    const previousStatus = emergencyCase.status;
    emergencyCase.assignedRescueTeam = rescueTeamId;
    if (emergencyCase.status === 'Pending Verification' || emergencyCase.status === 'Confirmed Emergency') {
      emergencyCase.status = 'Assigned';
    }

    emergencyCase.progressNotes.push({
      note: `Rescue team assigned/reassigned by Officer ${req.user.name}.`,
      timestamp: new Date(),
      author: req.user._id,
      previousStatus,
      statusAtNote: emergencyCase.status,
    });

    await emergencyCase.save();

    const populatedCase = await EmergencyCase.findById(emergencyCase._id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
        ],
      })
      .populate('assignedRescueTeam', 'name email contactPhone badgeNumber')
      .populate('openedBy', 'name badgeNumber contactPhone')
      .populate('progressNotes.author', 'name role badgeNumber');

    const io = req.app.get('io');
    if (io) {
      io.emit('case:updated', {
        caseItem: populatedCase,
        message: `Rescue team assigned for ${emergencyCase.caseNumber}`,
      });
    }

    res.json({
      success: true,
      message: 'Rescue team assigned successfully',
      case: populatedCase,
    });
  } catch (err) {
    next(err);
  }
};
