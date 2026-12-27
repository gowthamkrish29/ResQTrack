import Journey from '../models/Journey.js';
import Vehicle from '../models/Vehicle.js';
import Checkpoint from '../models/Checkpoint.js';
import Scan from '../models/Scan.js';
import Alert from '../models/Alert.js';
import EmergencyCase from '../models/EmergencyCase.js';
import User from '../models/User.js';

const RESOLVED_CASE_STATUSES = ['Resolved', 'Closed', 'RESOLVED', 'CLOSED'];
const PENDING_CASE_STATUSES = ['Pending Verification', 'Confirmed Emergency', 'Assigned', 'DISPATCHED'];

// @desc    Get Police Command Dashboard Statistics
// @route   GET /api/dashboard/police
// @access  Private (Police)
export const getPoliceDashboardStats = async (req, res, next) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      totalRegisteredVehicles,
      totalEnteredToday,
      vehiclesExitedToday,
      completedJourneys,
      currentlyInside,
      overdueVehicles,
      gpsUnavailableCount,
      activeCases,
      resolvedCases,
      availableRescueTeams,
      recentJourneys,
      recentScans,
      overdueList,
      recentAlerts,
      checkpoints,
    ] = await Promise.all([
      Vehicle.countDocuments(),
      Journey.countDocuments({ entryTime: { $gte: todayStart } }),
      Journey.countDocuments({ status: 'COMPLETED', actualExitTime: { $gte: todayStart } }),
      Journey.countDocuments({ status: 'COMPLETED' }),
      Journey.countDocuments({ status: 'ACTIVE' }),
      Journey.countDocuments({ status: 'OVERDUE' }),
      Journey.countDocuments({
        status: { $in: ['ACTIVE', 'OVERDUE'] },
        gpsStatus: { $in: ['DISCONNECTED', 'NOT_STARTED'] },
      }),
      EmergencyCase.countDocuments({ status: { $nin: RESOLVED_CASE_STATUSES } }),
      EmergencyCase.countDocuments({ status: { $in: RESOLVED_CASE_STATUSES } }),
      User.countDocuments({ role: 'rescue', isActive: true }),
      Journey.find()
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
        .populate('actualExitCheckpoint', 'checkpointName checkpointCode')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode')
        .sort({ entryTime: -1 })
        .limit(8),
      Scan.find()
        .populate('vehicle', 'registrationNumber vehicleType')
        .populate('checkpoint', 'checkpointName checkpointCode location')
        .populate('scannedBy', 'name role')
        .sort({ timestamp: -1 })
        .limit(10),
      Journey.find({ status: 'OVERDUE' })
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
        .sort({ expectedReturnTime: 1 })
        .limit(10),
      Alert.find({ status: { $in: ['OPEN', 'INVESTIGATING'] } })
        .populate('vehicle')
        .populate({
          path: 'journey',
          populate: [
            { path: 'entryCheckpoint', select: 'checkpointName checkpointCode' },
            { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode' },
          ],
        })
        .populate('lastKnownCheckpoint', 'checkpointName checkpointCode')
        .sort({ createdAt: -1 })
        .limit(8),
      Checkpoint.find({ isActive: true }),
    ]);

    const scansLast24h = await Scan.find({
      timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    }).populate('checkpoint', 'checkpointName');

    const activityByCheckpoint = {};
    checkpoints.forEach((cp) => {
      activityByCheckpoint[cp.checkpointName] = { entries: 0, exits: 0, intermediates: 0 };
    });

    scansLast24h.forEach((s) => {
      const name = s.checkpoint?.checkpointName;
      if (name && activityByCheckpoint[name]) {
        if (s.scanType === 'ENTRY') activityByCheckpoint[name].entries += 1;
        else if (s.scanType === 'EXIT') activityByCheckpoint[name].exits += 1;
        else activityByCheckpoint[name].intermediates += 1;
      }
    });

    const chartData = Object.keys(activityByCheckpoint).map((cpName) => ({
      name: cpName,
      entries: activityByCheckpoint[cpName].entries,
      exits: activityByCheckpoint[cpName].exits,
      intermediates: activityByCheckpoint[cpName].intermediates,
    }));

    const statusDistribution = [
      { name: 'Active', value: currentlyInside, color: '#198754' },
      { name: 'Completed', value: completedJourneys, color: '#1D5D91' },
      { name: 'Overdue', value: overdueVehicles, color: '#C62828' },
    ];

    res.json({
      success: true,
      stats: {
        totalRegisteredVehicles,
        totalEnteredToday,
        vehiclesExitedToday,
        completedJourneys,
        currentlyInside,
        overdueVehicles,
        gpsUnavailableCount,
        activeEmergencyCases: activeCases,
        resolvedEmergencyCases: resolvedCases,
        availableRescueTeams,
      },
      recentJourneys,
      recentScans,
      overdueList,
      recentAlerts,
      chartData,
      statusDistribution,
      checkpointsCount: checkpoints.length,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Checkpoint Staff Dashboard Statistics
// @route   GET /api/dashboard/checkpoint
// @access  Private (Checkpoint staff & Police)
export const getCheckpointDashboardStats = async (req, res, next) => {
  try {
    const checkpointId = req.query.checkpointId || req.user.assignedCheckpoint?._id || req.user.assignedCheckpoint;

    if (!checkpointId) {
      return res.status(400).json({ success: false, message: 'No checkpoint specified or assigned' });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = req.user.assignedCheckpoint?._id
        ? req.user.assignedCheckpoint._id.toString()
        : req.user.assignedCheckpoint?.toString();
      if (assignedId !== checkpointId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cannot access dashboard metrics for another checkpoint.',
        });
      }
    }

    const checkpoint = await Checkpoint.findById(checkpointId);
    if (!checkpoint) {
      return res.status(404).json({ success: false, message: 'Checkpoint not found' });
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      entriesToday,
      exitsToday,
      currentlyRegistered,
      relevantOverdue,
      recentCheckpointScans,
      stationJourneys,
    ] = await Promise.all([
      Scan.countDocuments({
        checkpoint: checkpointId,
        scanType: 'ENTRY',
        timestamp: { $gte: todayStart },
      }),
      Scan.countDocuments({
        checkpoint: checkpointId,
        scanType: 'EXIT',
        timestamp: { $gte: todayStart },
      }),
      Journey.countDocuments({
        $or: [{ entryCheckpoint: checkpointId }, { lastRecordedCheckpoint: checkpointId }],
        status: 'ACTIVE',
      }),
      Journey.find({
        $or: [
          { entryCheckpoint: checkpointId },
          { lastRecordedCheckpoint: checkpointId },
          { expectedExitCheckpoint: checkpointId },
        ],
        status: 'OVERDUE',
      })
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode')
        .sort({ expectedReturnTime: 1 }),
      Scan.find({ checkpoint: checkpointId })
        .populate('vehicle', 'registrationNumber vehicleType driverName ownerName contactNumber')
        .populate('scannedBy', 'name')
        .sort({ timestamp: -1 })
        .limit(15),
      Journey.find({
        $or: [
          { entryCheckpoint: checkpointId },
          { lastRecordedCheckpoint: checkpointId },
          { actualExitCheckpoint: checkpointId },
        ],
      })
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
        .populate('actualExitCheckpoint', 'checkpointName checkpointCode')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode')
        .sort({ entryTime: -1 })
        .limit(50),
    ]);

    res.json({
      success: true,
      checkpoint,
      stats: {
        entriesToday,
        exitsToday,
        currentlyRegistered,
        overdueCount: relevantOverdue.length,
      },
      relevantOverdue,
      recentScans: recentCheckpointScans,
      stationJourneys,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Rescue Team Dashboard Statistics
// @route   GET /api/dashboard/rescue
// @access  Private (Rescue & Police)
export const getRescueDashboardStats = async (req, res, next) => {
  try {
    const isRescueRole = req.user.role === 'rescue';
    const filter = isRescueRole ? { assignedRescueTeam: req.user._id } : {};

    const [
      assignedCasesCount,
      pendingCases,
      inProgressCases,
      completedCases,
      criticalCases,
      myCases,
      latestAlertsRaw,
    ] = await Promise.all([
      EmergencyCase.countDocuments(filter),
      EmergencyCase.countDocuments({ ...filter, status: { $in: PENDING_CASE_STATUSES } }),
      EmergencyCase.countDocuments({
        ...filter,
        status: { $nin: [...PENDING_CASE_STATUSES, ...RESOLVED_CASE_STATUSES] },
      }),
      EmergencyCase.countDocuments({ ...filter, status: { $in: RESOLVED_CASE_STATUSES } }),
      EmergencyCase.countDocuments({ ...filter, priority: 'CRITICAL', status: { $nin: RESOLVED_CASE_STATUSES } }),
      EmergencyCase.find(filter)
        .populate('vehicle')
        .populate({
          path: 'journey',
          populate: [
            { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
            { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
            { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
          ],
        })
        .populate('openedBy', 'name badgeNumber contactPhone')
        .populate('assignedRescueTeam', 'name contactPhone badgeNumber')
        .populate('progressNotes.author', 'name role badgeNumber')
        .sort({ createdAt: -1 }),
      Alert.find({ status: { $in: ['OPEN', 'INVESTIGATING'] } })
        .populate('vehicle')
        .populate({
          path: 'journey',
          populate: [
            { path: 'entryCheckpoint', select: 'checkpointName checkpointCode' },
            { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode' },
            { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode' },
          ],
        })
        .populate('lastKnownCheckpoint', 'checkpointName checkpointCode')
        .sort({ createdAt: -1 })
        .limit(12),
    ]);

    const gpsUnavailableCasesCount = myCases.filter(
      (c) =>
        !RESOLVED_CASE_STATUSES.includes(c.status) &&
        (!c.journey?.lastKnownLocation?.isGpsExact ||
          c.journey?.gpsStatus === 'DISCONNECTED' ||
          c.journey?.gpsStatus === 'NOT_STARTED')
    ).length;

    const assignedJourneyIds = new Set(myCases.map((c) => c.journey?._id?.toString()));
    const latestAlerts = latestAlertsRaw.map((a) => {
      const obj = a.toObject();
      if (isRescueRole && !assignedJourneyIds.has(obj.journey?._id?.toString()) && obj.vehicle) {
        obj.vehicle.contactNumber = 'Authorized Police / Assigned Unit Only';
        obj.vehicle.driverMobile = 'Authorized Police / Assigned Unit Only';
        obj.vehicle.passengerDetails = [];
      }
      return obj;
    });

    res.json({
      success: true,
      stats: {
        newAlertsCount: latestAlerts.length,
        assignedCasesCount,
        assignedActiveCases: pendingCases + inProgressCases,
        activeRescueOpsCount: inProgressCases,
        pendingCases,
        inProgressCases,
        resolvedCases: completedCases,
        criticalCases,
        gpsUnavailableCasesCount,
      },
      cases: myCases,
      latestAlerts,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get Advanced Analytics and Reports
// @route   GET /api/dashboard/reports
// @access  Private
export const getReportsAndAnalytics = async (req, res, next) => {
  try {
    const { timeRange = '7d' } = req.query;
    const days = timeRange === '30d' ? 30 : 7;
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [journeys, vehicles, cases] = await Promise.all([
      Journey.find({ entryTime: { $gte: startDate } }).populate('entryCheckpoint lastRecordedCheckpoint'),
      Vehicle.find(),
      EmergencyCase.find({ createdAt: { $gte: startDate } }),
    ]);

    const vehicleTypeMap = {};
    vehicles.forEach((v) => {
      vehicleTypeMap[v.vehicleType] = (vehicleTypeMap[v.vehicleType] || 0) + 1;
    });

    const vehicleTypeData = Object.keys(vehicleTypeMap).map((k) => ({
      name: k,
      count: vehicleTypeMap[k],
    }));

    const dailyMap = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000);
      const key = d.toISOString().split('T')[0];
      dailyMap[key] = { date: key, entries: 0, exits: 0, overdue: 0 };
    }

    journeys.forEach((j) => {
      const entryKey = j.entryTime.toISOString().split('T')[0];
      if (dailyMap[entryKey]) {
        dailyMap[entryKey].entries += 1;
        if (j.status === 'OVERDUE') dailyMap[entryKey].overdue += 1;
      }
      if (j.actualExitTime) {
        const exitKey = j.actualExitTime.toISOString().split('T')[0];
        if (dailyMap[exitKey]) {
          dailyMap[exitKey].exits += 1;
        }
      }
    });

    const trendData = Object.values(dailyMap);

    res.json({
      success: true,
      timeRange,
      totalJourneys: journeys.length,
      totalVehicles: vehicles.length,
      totalEmergencyCases: cases.length,
      vehicleTypeData,
      trendData,
    });
  } catch (err) {
    next(err);
  }
};
