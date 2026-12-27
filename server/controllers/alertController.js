import Alert from '../models/Alert.js';
import EmergencyCase from '../models/EmergencyCase.js';
import { checkOverdueJourneys } from '../services/overdueMonitor.js';

const getAssignedCheckpointId = (user) => {
  if (!user?.assignedCheckpoint) return null;
  return user.assignedCheckpoint._id
    ? user.assignedCheckpoint._id.toString()
    : user.assignedCheckpoint.toString();
};

// @desc    Get all alerts with role-based filtering and contact privacy
// @route   GET /api/alerts
// @access  Private
export const getAlerts = async (req, res, next) => {
  try {
    const { status, alertType, priority, limit = 100 } = req.query;
    const filter = {};

    if (status && status !== 'ALL') filter.status = status;
    if (alertType) filter.alertType = alertType;
    if (priority) filter.priority = priority;

    const alerts = await Alert.find(filter)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
          { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
        ],
      })
      .populate('lastKnownCheckpoint', 'checkpointName checkpointCode location latitude longitude')
      .populate('assignedOfficer', 'name badgeNumber email')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit, 10));

    let filteredAlerts = alerts.map((a) => a.toObject());

    // Checkpoint staff: only view alerts related to their assigned checkpoint
    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      filteredAlerts = filteredAlerts.filter((a) => {
        if (!assignedId) return false;
        const j = a.journey;
        return (
          j?.entryCheckpoint?._id?.toString() === assignedId ||
          j?.expectedExitCheckpoint?._id?.toString() === assignedId ||
          j?.lastRecordedCheckpoint?._id?.toString() === assignedId ||
          a.lastKnownCheckpoint?._id?.toString() === assignedId
        );
      });
    }

    // Rescue team: display visitor contact info only if assigned to an emergency case for this journey/vehicle
    if (req.user.role === 'rescue') {
      const assignedCases = await EmergencyCase.find({ assignedRescueTeam: req.user._id }).select('journey vehicle');
      const assignedJourneyIds = new Set(assignedCases.map((c) => c.journey?.toString()));

      filteredAlerts = filteredAlerts.map((a) => {
        const isAuthorizedForContact = assignedJourneyIds.has(a.journey?._id?.toString());
        if (!isAuthorizedForContact && a.vehicle) {
          a.vehicle.contactNumber = 'Authorized Police / Assigned Rescue Only';
        }
        return a;
      });
    }

    res.json({
      success: true,
      count: filteredAlerts.length,
      alerts: filteredAlerts,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single alert
// @route   GET /api/alerts/:id
// @access  Private
export const getAlertById = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint' },
          { path: 'lastRecordedCheckpoint' },
          { path: 'expectedExitCheckpoint' },
        ],
      })
      .populate('lastKnownCheckpoint')
      .populate('assignedOfficer', 'name badgeNumber contactPhone');

    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    const alertObj = alert.toObject();

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      const j = alertObj.journey;
      const hasAccess =
        assignedId &&
        (j?.entryCheckpoint?._id?.toString() === assignedId ||
          j?.expectedExitCheckpoint?._id?.toString() === assignedId ||
          j?.lastRecordedCheckpoint?._id?.toString() === assignedId);
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Alert belongs to an unauthorized checkpoint.',
        });
      }
    }

    if (req.user.role === 'rescue') {
      const isAssigned = await EmergencyCase.exists({
        journey: alertObj.journey?._id,
        assignedRescueTeam: req.user._id,
      });
      if (!isAssigned && alertObj.vehicle) {
        alertObj.vehicle.contactNumber = 'Authorized Police / Assigned Rescue Only';
      }
    }

    res.json({
      success: true,
      alert: alertObj,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update alert status / resolve alert
// @route   PUT /api/alerts/:id/status
// @access  Private (Police & Staff for their checkpoint)
export const updateAlertStatus = async (req, res, next) => {
  try {
    const { status, resolutionNotes, assignedOfficer } = req.body;

    if (req.user.role === 'rescue') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Police Officers or Checkpoint Staff can update verification alert status.',
      });
    }

    const alert = await Alert.findById(req.params.id).populate('journey');
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      const j = alert.journey;
      const isStationAlert =
        assignedId &&
        (j?.entryCheckpoint?.toString() === assignedId ||
          j?.lastRecordedCheckpoint?.toString() === assignedId ||
          j?.expectedExitCheckpoint?.toString() === assignedId);
      if (!isStationAlert) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cannot modify alerts from another checkpoint.',
        });
      }
    }

    if (status) alert.status = status;
    if (resolutionNotes !== undefined) alert.resolutionNotes = resolutionNotes;
    if (assignedOfficer) alert.assignedOfficer = assignedOfficer;
    if (status === 'RESOLVED' || status === 'DISMISSED') {
      alert.resolvedAt = new Date();
    }

    await alert.save();

    const populatedAlert = await Alert.findById(alert._id)
      .populate('vehicle')
      .populate({
        path: 'journey',
        populate: [
          { path: 'entryCheckpoint', select: 'checkpointName checkpointCode' },
          { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode' },
        ],
      })
      .populate('assignedOfficer', 'name badgeNumber');

    const io = req.app.get('io');
    if (io) {
      io.emit('alert:updated', {
        alert: populatedAlert,
        message: `Alert for ${populatedAlert.vehicle?.registrationNumber || 'vehicle'} marked as ${status}`,
      });
    }

    res.json({
      success: true,
      alert: populatedAlert,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Manual check trigger for overdue vehicles
// @route   POST /api/alerts/check-overdue
// @access  Private
export const triggerOverdueCheck = async (req, res, next) => {
  try {
    const newAlerts = await checkOverdueJourneys();
    res.json({
      success: true,
      message: `Overdue check cycle completed. ${newAlerts.length} new alert(s) generated.`,
      newAlerts,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create manual SOS / checkpoint distress alert
// @route   POST /api/alerts/manual
// @access  Private
export const createManualAlert = async (req, res, next) => {
  try {
    const { vehicleId, journeyId, alertType, priority, description, checkpointId } = req.body;

    const alert = await Alert.create({
      vehicle: vehicleId,
      journey: journeyId,
      alertType: alertType || 'MANUAL_SOS',
      priority: priority || 'HIGH',
      description,
      lastKnownCheckpoint: checkpointId,
      assignedOfficer: req.user.role === 'police' ? req.user._id : null,
    });

    const populatedAlert = await Alert.findById(alert._id)
      .populate('vehicle')
      .populate('journey')
      .populate('lastKnownCheckpoint');

    const io = req.app.get('io');
    if (io) {
      io.emit('alert:new', {
        alert: populatedAlert,
        message: `High Priority Alert generated: ${description}`,
      });
    }

    res.status(201).json({
      success: true,
      alert: populatedAlert,
    });
  } catch (err) {
    next(err);
  }
};
