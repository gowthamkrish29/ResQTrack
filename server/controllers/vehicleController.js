import crypto from 'crypto';
import Vehicle from '../models/Vehicle.js';
import Journey from '../models/Journey.js';
import Scan from '../models/Scan.js';
import Checkpoint from '../models/Checkpoint.js';
import Alert from '../models/Alert.js';
import EmergencyCase from '../models/EmergencyCase.js';
import GPSLocation from '../models/GPSLocation.js';
import { hashTrackingToken } from './trackingController.js';

const RESOLVED_CASE_STATUSES = ['Resolved', 'Closed', 'RESOLVED', 'CLOSED'];

const getAssignedCheckpointId = (user) => {
  if (!user?.assignedCheckpoint) return null;
  return user.assignedCheckpoint._id
    ? user.assignedCheckpoint._id.toString()
    : user.assignedCheckpoint.toString();
};

const parseValidCoord = (lat, lng) => {
  if (lat === undefined || lat === null || lat === '' || lng === undefined || lng === null || lng === '') {
    return null;
  }
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (
    Number.isFinite(numLat) &&
    Number.isFinite(numLng) &&
    numLat >= -90 &&
    numLat <= 90 &&
    numLng >= -180 &&
    numLng <= 180
  ) {
    return { latitude: numLat, longitude: numLng };
  }
  return null;
};

// @desc    Register a vehicle and initiate journey at entry checkpoint
// @route   POST /api/vehicles/register
// @access  Private (Checkpoint staff & Police)
export const registerVehicleAndJourney = async (req, res, next) => {
  try {
    const {
      registrationNumber,
      vehicleType,
      vehicleModel,
      driverName,
      ownerName,
      driverMobile,
      contactNumber,
      passengerCount,
      passengerDetails,
      entryCheckpoint,
      expectedExitCheckpoint,
      entryTime,
      expectedReturnTime,
      entryLatitude,
      entryLongitude,
      destination,
      purposeOfVisit,
      notes,
      plateSnapshotUrl,
      authorizedException,
      exceptionReason,
    } = req.body;

    const regNoUpper = registrationNumber ? registrationNumber.toUpperCase().trim() : '';
    const resolvedDriverName = (driverName || ownerName || '').trim();
    const resolvedDriverMobile = (driverMobile || contactNumber || '').trim();

    if (
      !regNoUpper ||
      !resolvedDriverName ||
      !resolvedDriverMobile ||
      !entryCheckpoint ||
      !expectedExitCheckpoint ||
      !expectedReturnTime
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Please provide all mandatory fields: registration number, driver name, driver mobile, checkpoints, and return deadline.',
      });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      if (!assignedId) {
        return res.status(403).json({
          success: false,
          message: 'No checkpoint assigned to your account. Contact a Police Administrator.',
        });
      }
      if (assignedId !== entryCheckpoint.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Checkpoint staff can only register vehicles at their assigned checkpoint.',
        });
      }
    }

    const [checkpointDoc, exitCheckpointDoc] = await Promise.all([
      Checkpoint.findById(entryCheckpoint),
      Checkpoint.findById(expectedExitCheckpoint),
    ]);

    if (!checkpointDoc) {
      return res.status(404).json({ success: false, message: 'Entry checkpoint not found' });
    }
    if (!exitCheckpointDoc) {
      return res.status(404).json({ success: false, message: 'Expected exit checkpoint not found' });
    }

    const cleanPassengers = Array.isArray(passengerDetails)
      ? passengerDetails
          .filter((p) => p && (p.name?.trim() || p.contact?.trim()))
          .map((p) => ({ name: (p.name || '').trim(), contact: (p.contact || '').trim() }))
      : [];

    // 1. Create or update shared Vehicle record
    let vehicle = await Vehicle.findOne({ registrationNumber: regNoUpper });
    if (!vehicle) {
      vehicle = await Vehicle.create({
        registrationNumber: regNoUpper,
        vehicleType: vehicleType || 'Car',
        vehicleModel: (vehicleModel || '').trim(),
        ownerName: resolvedDriverName,
        driverName: resolvedDriverName,
        contactNumber: resolvedDriverMobile,
        driverMobile: resolvedDriverMobile,
        passengerCount: Number(passengerCount) || 1,
        passengerDetails: cleanPassengers,
        notes: notes || '',
      });
    } else {
      vehicle.ownerName = resolvedDriverName;
      vehicle.driverName = resolvedDriverName;
      vehicle.contactNumber = resolvedDriverMobile;
      vehicle.driverMobile = resolvedDriverMobile;
      vehicle.vehicleType = vehicleType || vehicle.vehicleType;
      if (vehicleModel !== undefined) vehicle.vehicleModel = (vehicleModel || '').trim();
      vehicle.passengerCount = Number(passengerCount) || vehicle.passengerCount;
      if (cleanPassengers.length > 0) vehicle.passengerDetails = cleanPassengers;
      if (notes) vehicle.notes = notes;
      await vehicle.save();
    }

    // 2. Prevent duplicate active journeys unless Police records an authorized exception
    const existingActiveJourney = await Journey.findOne({
      vehicle: vehicle._id,
      status: { $in: ['ACTIVE', 'OVERDUE'] },
    });

    if (existingActiveJourney) {
      const allowException = Boolean(authorizedException && req.user.role === 'police' && exceptionReason?.trim());
      if (!allowException) {
        return res.status(400).json({
          success: false,
          message: `Vehicle ${regNoUpper} already has an active or overdue journey in progress (${existingActiveJourney.journeyCode || existingActiveJourney._id}). Record an exit scan before starting a new journey.`,
        });
      }
    }

    // 3. Validate entry time and return deadline
    const entryDate = entryTime ? new Date(entryTime) : new Date();
    const returnDeadline = new Date(expectedReturnTime);

    if (Number.isNaN(entryDate.getTime()) || Number.isNaN(returnDeadline.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid entry time or return deadline timestamp.',
      });
    }

    if (returnDeadline <= entryDate) {
      return res.status(400).json({
        success: false,
        message: 'Expected return deadline must be later than the entry time.',
      });
    }

    const gpsCoords = parseValidCoord(entryLatitude, entryLongitude);

    // 4. Generate unique Journey Code and secure driver tracking token
    const journeyCount = await Journey.countDocuments();
    const journeyCode = `JRN-${new Date().getFullYear()}-${String(journeyCount + 1).padStart(4, '0')}`;
    const rawTrackingToken = crypto.randomBytes(24).toString('hex');
    const trackingTokenHash = hashTrackingToken(rawTrackingToken);
    const trackingTokenExpiry = new Date(returnDeadline.getTime() + 24 * 60 * 60 * 1000);

    const journey = await Journey.create({
      journeyCode,
      vehicle: vehicle._id,
      entryCheckpoint,
      expectedExitCheckpoint,
      entryTime: entryDate,
      expectedReturnTime: returnDeadline,
      status: 'ACTIVE',
      lastRecordedCheckpoint: entryCheckpoint,
      lastRecordedTime: entryDate,
      lastKnownLocation: gpsCoords
        ? {
            latitude: gpsCoords.latitude,
            longitude: gpsCoords.longitude,
            accuracy: null,
            isGpsExact: true,
            recordedAt: new Date(),
          }
        : {
            latitude: null,
            longitude: null,
            accuracy: null,
            isGpsExact: false,
            recordedAt: null,
          },
      gpsStatus: gpsCoords ? 'ACTIVE' : 'NOT_STARTED',
      trackingTokenHash,
      trackingTokenExpiry,
      trackingRevoked: false,
      destination: (destination || '').trim(),
      purposeOfVisit: purposeOfVisit || destination || 'Tourism & Sightseeing',
      notes: notes || '',
      authorizedException: Boolean(existingActiveJourney && authorizedException),
      exceptionReason: existingActiveJourney && authorizedException ? exceptionReason.trim() : '',
      scannedBy: req.user._id,
    });

    if (gpsCoords) {
      await GPSLocation.create({
        vehicle: vehicle._id,
        journey: journey._id,
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        timestamp: entryDate,
        source: 'DEVICE',
      });
    }

    // 5. Record Entry Scan
    const scan = await Scan.create({
      vehicle: vehicle._id,
      journey: journey._id,
      checkpoint: entryCheckpoint,
      scanType: 'ENTRY',
      timestamp: entryDate,
      latitude: gpsCoords ? gpsCoords.latitude : checkpointDoc.latitude,
      longitude: gpsCoords ? gpsCoords.longitude : checkpointDoc.longitude,
      isGpsExact: Boolean(gpsCoords),
      scannedBy: req.user._id,
      plateSnapshotUrl: plateSnapshotUrl || '',
      ocrConfidence: plateSnapshotUrl ? 0.95 : 1.0,
      notes: notes ? `Entry at ${checkpointDoc.checkpointName}: ${notes}` : `Entry registered at ${checkpointDoc.checkpointName}`,
    });

    const populatedJourney = await Journey.findById(journey._id)
      .populate('vehicle')
      .populate('entryCheckpoint', 'checkpointName checkpointCode location latitude longitude')
      .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude')
      .populate('scannedBy', 'name role');

    const io = req.app.get('io');
    if (io) {
      io.emit('vehicle:entered', {
        journey: populatedJourney,
        scan,
        message: `Vehicle ${regNoUpper} registered at ${checkpointDoc.checkpointName} (${journeyCode})`,
      });
    }

    res.status(201).json({
      success: true,
      message: `Vehicle ${regNoUpper} registered successfully at ${checkpointDoc.checkpointName}`,
      vehicle,
      journey: populatedJourney,
      scan,
      trackingToken: rawTrackingToken,
      trackingPath: `/track/${rawTrackingToken}`,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Regenerate or revoke a driver's mobile GPS tracking link
// @route   POST /api/vehicles/journeys/:id/tracking-token
// @access  Private (Checkpoint staff & Police)
export const regenerateTrackingToken = async (req, res, next) => {
  try {
    const { revoke } = req.body;
    const journey = await Journey.findById(req.params.id).populate('vehicle');
    if (!journey) {
      return res.status(404).json({ success: false, message: 'Journey not found' });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      if (
        !assignedId ||
        (journey.entryCheckpoint?.toString() !== assignedId &&
          journey.lastRecordedCheckpoint?.toString() !== assignedId)
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Cannot manage tracking links for another checkpoint.',
        });
      }
    }

    if (revoke) {
      journey.trackingRevoked = true;
      journey.gpsStatus = 'STOPPED';
      await journey.save();
      return res.json({
        success: true,
        message: 'Driver tracking link revoked and session stopped.',
      });
    }

    if (journey.status === 'COMPLETED' || journey.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: 'Cannot generate a tracking link for a completed or cancelled journey.',
      });
    }

    const rawTrackingToken = crypto.randomBytes(24).toString('hex');
    journey.trackingTokenHash = hashTrackingToken(rawTrackingToken);
    journey.trackingTokenExpiry = new Date(
      Math.max(Date.now(), new Date(journey.expectedReturnTime).getTime()) + 24 * 60 * 60 * 1000
    );
    journey.trackingRevoked = false;
    await journey.save();

    res.json({
      success: true,
      message: 'New secure driver tracking link generated.',
      trackingToken: rawTrackingToken,
      trackingPath: `/track/${rawTrackingToken}`,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Record a scan at a checkpoint (Exit or Intermediate)
// @route   POST /api/vehicles/scan
// @access  Private (Checkpoint staff & Police)
export const recordCheckpointScan = async (req, res, next) => {
  try {
    const { registrationNumber, checkpointId, journeyId, scanType, notes, plateSnapshotUrl, latitude, longitude } = req.body;

    const regNoUpper = registrationNumber ? registrationNumber.toUpperCase().trim() : '';

    if ((!regNoUpper && !journeyId) || !checkpointId || !scanType) {
      return res.status(400).json({
        success: false,
        message: 'Registration number (or Journey ID), checkpoint ID, and scan type (EXIT or INTERMEDIATE) are required.',
      });
    }

    if (!['EXIT', 'INTERMEDIATE'].includes(scanType)) {
      return res.status(400).json({
        success: false,
        message: 'Scan type must be EXIT or INTERMEDIATE.',
      });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      if (!assignedId) {
        return res.status(403).json({
          success: false,
          message: 'No checkpoint assigned to your account.',
        });
      }
      if (assignedId !== checkpointId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Checkpoint staff can only log scans at their assigned checkpoint.',
        });
      }
    }

    const checkpoint = await Checkpoint.findById(checkpointId);
    if (!checkpoint) {
      return res.status(404).json({ success: false, message: 'Checkpoint not found' });
    }

    let journey = null;
    let vehicle = null;

    if (journeyId) {
      journey = await Journey.findById(journeyId).populate('vehicle');
      if (!journey) {
        return res.status(404).json({ success: false, message: 'Journey not found' });
      }
      vehicle = journey.vehicle;
    } else {
      vehicle = await Vehicle.findOne({ registrationNumber: regNoUpper });
      if (!vehicle) {
        return res.status(404).json({
          success: false,
          message: `Vehicle with registration number ${regNoUpper} not found. Please register the vehicle first.`,
        });
      }

      journey = await Journey.findOne({
        vehicle: vehicle._id,
        status: { $in: ['ACTIVE', 'OVERDUE'] },
      }).sort({ entryTime: -1 });
    }

    if (!journey || !['ACTIVE', 'OVERDUE'].includes(journey.status)) {
      return res.status(400).json({
        success: false,
        message: `No active journey found for vehicle ${vehicle?.registrationNumber || regNoUpper}. It may have already exited.`,
      });
    }

    if (scanType === 'EXIT') {
      const existingExit = await Scan.findOne({ journey: journey._id, scanType: 'EXIT' });
      if (existingExit || journey.status === 'COMPLETED') {
        return res.status(400).json({
          success: false,
          message: `Duplicate exit prevented: Exit scan already recorded for ${vehicle.registrationNumber}.`,
        });
      }
    }

    const now = new Date();
    const gpsCoords = parseValidCoord(latitude, longitude);
    const scanLat = gpsCoords ? gpsCoords.latitude : checkpoint.latitude;
    const scanLng = gpsCoords ? gpsCoords.longitude : checkpoint.longitude;

    const scan = await Scan.create({
      vehicle: vehicle._id,
      journey: journey._id,
      checkpoint: checkpoint._id,
      scanType,
      timestamp: now,
      latitude: scanLat,
      longitude: scanLng,
      isGpsExact: Boolean(gpsCoords),
      scannedBy: req.user._id,
      plateSnapshotUrl: plateSnapshotUrl || '',
      notes: notes || '',
    });

    journey.lastRecordedCheckpoint = checkpoint._id;
    journey.lastRecordedTime = now;

    if (gpsCoords) {
      journey.lastKnownLocation = {
        latitude: gpsCoords.latitude,
        longitude: gpsCoords.longitude,
        accuracy: null,
        isGpsExact: true,
        recordedAt: now,
      };
    }

    let resolvedAlert = null;
    let escalatedCasesUpdated = [];

    if (scanType === 'EXIT') {
      journey.status = 'COMPLETED';
      journey.actualExitTime = now;
      journey.actualExitCheckpoint = checkpoint._id;
      journey.gpsStatus = 'STOPPED';
      journey.trackingRevoked = true;

      // Check if an emergency case is open for this journey
      const openCases = await EmergencyCase.find({
        journey: journey._id,
        status: { $nin: RESOLVED_CASE_STATUSES },
      });

      if (openCases.length > 0) {
        // Prompt requirement: record exit and notify Police and Rescue Team rather than silently deleting or resolving the case
        for (const ec of openCases) {
          ec.progressNotes.push({
            note: `Vehicle exit verified at ${checkpoint.checkpointName} (${now.toLocaleString()}). Case remains open for Police/Rescue verification and closure.`,
            timestamp: now,
            author: req.user._id,
            previousStatus: ec.status,
            statusAtNote: ec.status,
          });
          await ec.save();
          const populatedCase = await EmergencyCase.findById(ec._id)
            .populate('vehicle')
            .populate('assignedRescueTeam', 'name contactPhone badgeNumber');
          escalatedCasesUpdated.push(populatedCase);
        }
      } else {
        // Auto-resolve open overdue/gps alerts only when no emergency case is escalated
        resolvedAlert = await Alert.findOneAndUpdate(
          {
            journey: journey._id,
            alertType: { $in: ['OVERDUE', 'GPS_DISCONNECTED'] },
            status: { $in: ['OPEN', 'INVESTIGATING'] },
          },
          {
            status: 'RESOLVED',
            resolvedAt: now,
            resolutionNotes: `Vehicle exit verified at ${checkpoint.checkpointName} (${now.toLocaleTimeString()}).`,
          },
          { new: true }
        ).populate('vehicle');
      }
    }

    await journey.save();

    const populatedJourney = await Journey.findById(journey._id)
      .populate('vehicle')
      .populate('entryCheckpoint', 'checkpointName checkpointCode location latitude longitude')
      .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location')
      .populate('actualExitCheckpoint', 'checkpointName checkpointCode location')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude');

    const io = req.app.get('io');
    if (io) {
      io.emit('checkpoint:scanned', {
        journey: populatedJourney,
        scan,
        scanType,
        checkpointName: checkpoint.checkpointName,
        message: `Vehicle ${vehicle.registrationNumber} scanned at ${checkpoint.checkpointName} (${scanType})`,
      });

      if (resolvedAlert) {
        io.emit('alert:updated', {
          alert: resolvedAlert,
          message: `Alert resolved: ${vehicle.registrationNumber} exited at ${checkpoint.checkpointName}`,
        });
      }

      for (const ec of escalatedCasesUpdated) {
        io.emit('case:updated', {
          caseItem: ec,
          message: `Exit recorded for escalated case ${ec.caseNumber} (${vehicle.registrationNumber}) at ${checkpoint.checkpointName}`,
        });
      }
    }

    res.json({
      success: true,
      message:
        escalatedCasesUpdated.length > 0
          ? `Exit logged for ${vehicle.registrationNumber}. Note: Linked emergency case remains open and Police/Rescue have been notified.`
          : `Scan successfully logged for ${vehicle.registrationNumber} at ${checkpoint.checkpointName} (${scanType})`,
      scan,
      journey: populatedJourney,
      escalatedCaseNotified: escalatedCasesUpdated.length > 0,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Search vehicles by number plate, owner, or contact
// @route   GET /api/vehicles/search
// @access  Private
export const searchVehicles = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.json({ success: true, vehicles: [] });
    }

    const regex = new RegExp(q.trim(), 'i');
    const vehicles = await Vehicle.find({
      $or: [
        { registrationNumber: regex },
        { ownerName: regex },
        { driverName: regex },
        { contactNumber: regex },
      ],
    }).limit(15);

    let assignedVehicleIds = new Set();
    if (req.user.role === 'rescue') {
      const assignedCases = await EmergencyCase.find({ assignedRescueTeam: req.user._id }).select('vehicle');
      assignedVehicleIds = new Set(assignedCases.map((c) => c.vehicle.toString()));
    }

    const vehiclesWithStatus = await Promise.all(
      vehicles.map(async (v) => {
        const activeJourney = await Journey.findOne({
          vehicle: v._id,
          status: { $in: ['ACTIVE', 'OVERDUE'] },
        })
          .sort({ entryTime: -1 })
          .populate('entryCheckpoint', 'checkpointName checkpointCode location')
          .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location')
          .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location');

        const vObj = v.toObject();
        if (req.user.role === 'rescue' && !assignedVehicleIds.has(v._id.toString())) {
          vObj.contactNumber = 'Restricted (Assigned Unit Only)';
          vObj.driverMobile = 'Restricted (Assigned Unit Only)';
          vObj.passengerDetails = [];
        }

        return {
          ...vObj,
          activeJourney,
        };
      })
    );

    res.json({
      success: true,
      vehicles: vehiclesWithStatus,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get vehicle details with full journey and scan history
// @route   GET /api/vehicles/:id
// @access  Private
export const getVehicleById = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    const journeyFilter = { vehicle: vehicle._id };
    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      if (assignedId) {
        journeyFilter.$or = [
          { entryCheckpoint: assignedId },
          { lastRecordedCheckpoint: assignedId },
          { actualExitCheckpoint: assignedId },
        ];
      }
    }

    const journeys = await Journey.find(journeyFilter)
      .populate('entryCheckpoint', 'checkpointName checkpointCode')
      .populate('expectedExitCheckpoint', 'checkpointName checkpointCode')
      .populate('actualExitCheckpoint', 'checkpointName checkpointCode')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode')
      .sort({ entryTime: -1 });

    const scans = await Scan.find({
      vehicle: vehicle._id,
      journey: { $in: journeys.map((j) => j._id) },
    })
      .populate('checkpoint', 'checkpointName checkpointCode location')
      .populate('scannedBy', 'name role')
      .sort({ timestamp: -1 });

    const vObj = vehicle.toObject();
    if (req.user.role === 'rescue') {
      const hasAssignedCase = await EmergencyCase.exists({
        vehicle: vehicle._id,
        assignedRescueTeam: req.user._id,
      });
      if (!hasAssignedCase) {
        vObj.contactNumber = 'Restricted (Assigned Unit Only)';
        vObj.driverMobile = 'Restricted (Assigned Unit Only)';
        vObj.passengerDetails = [];
      }
    }

    res.json({
      success: true,
      vehicle: vObj,
      journeys,
      scans,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get journeys with search, filters, sorting, pagination, and role scoping
// @route   GET /api/vehicles/journeys
// @access  Private
export const getJourneys = async (req, res, next) => {
  try {
    const {
      status,
      checkpointId,
      q,
      sortBy = 'entryTime',
      sortOrder = 'desc',
      limit = 50,
      page = 1,
    } = req.query;

    const filter = {};

    if (status && status !== 'ALL') {
      filter.status = status;
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      if (!assignedId) {
        return res.json({ success: true, total: 0, page: 1, totalPages: 1, journeys: [] });
      }
      filter.$or = [
        { entryCheckpoint: assignedId },
        { lastRecordedCheckpoint: assignedId },
        { actualExitCheckpoint: assignedId },
      ];
    } else if (checkpointId) {
      filter.$or = [
        { entryCheckpoint: checkpointId },
        { lastRecordedCheckpoint: checkpointId },
        { expectedExitCheckpoint: checkpointId },
        { actualExitCheckpoint: checkpointId },
      ];
    }

    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      const matchingVehicles = await Vehicle.find({
        $or: [{ registrationNumber: regex }, { ownerName: regex }, { driverName: regex }],
      }).select('_id');
      const vehicleIds = matchingVehicles.map((v) => v._id);
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [{ vehicle: { $in: vehicleIds } }, { journeyCode: regex }],
      });
    }

    const allowedSortFields = {
      entryTime: 'entryTime',
      expectedReturnTime: 'expectedReturnTime',
      actualExitTime: 'actualExitTime',
      status: 'status',
    };
    const sortField = allowedSortFields[sortBy] || 'entryTime';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const parsedLimit = Math.max(1, Math.min(200, parseInt(limit, 10) || 50));
    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const skip = (parsedPage - 1) * parsedLimit;

    const [journeys, total] = await Promise.all([
      Journey.find(filter)
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode location latitude longitude')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location')
        .populate('actualExitCheckpoint', 'checkpointName checkpointCode location')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude')
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(parsedLimit),
      Journey.countDocuments(filter),
    ]);

    let resultJourneys = journeys.map((j) => j.toObject());
    if (req.user.role === 'rescue') {
      const assignedCases = await EmergencyCase.find({ assignedRescueTeam: req.user._id }).select('journey');
      const assignedJourneyIds = new Set(assignedCases.map((c) => c.journey.toString()));
      resultJourneys = resultJourneys.map((j) => {
        if (!assignedJourneyIds.has(j._id.toString()) && j.vehicle) {
          j.vehicle.contactNumber = 'Restricted (Assigned Unit Only)';
          j.vehicle.driverMobile = 'Restricted (Assigned Unit Only)';
          j.vehicle.passengerDetails = [];
        }
        return j;
      });
    }

    res.json({
      success: true,
      total,
      page: parsedPage,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      journeys: resultJourneys,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single journey details with scan timeline
// @route   GET /api/vehicles/journeys/:id
// @access  Private
export const getJourneyById = async (req, res, next) => {
  try {
    const journey = await Journey.findById(req.params.id)
      .populate('vehicle')
      .populate('entryCheckpoint')
      .populate('expectedExitCheckpoint')
      .populate('actualExitCheckpoint')
      .populate('lastRecordedCheckpoint')
      .populate('scannedBy', 'name role');

    if (!journey) {
      return res.status(404).json({ success: false, message: 'Journey not found' });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = getAssignedCheckpointId(req.user);
      const relatedIds = [
        journey.entryCheckpoint?._id?.toString(),
        journey.lastRecordedCheckpoint?._id?.toString(),
        journey.actualExitCheckpoint?._id?.toString(),
      ];
      if (!assignedId || !relatedIds.includes(assignedId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: This journey is not registered at your assigned checkpoint.',
        });
      }
    }

    const scans = await Scan.find({ journey: journey._id })
      .populate('checkpoint')
      .populate('scannedBy', 'name role')
      .sort({ timestamp: 1 });

    const journeyObj = journey.toObject();
    if (req.user.role === 'rescue') {
      const isAssigned = await EmergencyCase.exists({
        journey: journey._id,
        assignedRescueTeam: req.user._id,
      });
      if (!isAssigned && journeyObj.vehicle) {
        journeyObj.vehicle.contactNumber = 'Restricted (Assigned Unit Only)';
        journeyObj.vehicle.driverMobile = 'Restricted (Assigned Unit Only)';
        journeyObj.vehicle.passengerDetails = [];
      }
    }

    res.json({
      success: true,
      journey: journeyObj,
      scans,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Simulate/Handle camera-based OCR scan
// @route   POST /api/vehicles/ocr-simulate
// @access  Private
export const simulateOCR = async (req, res, next) => {
  try {
    const samplePlates = ['KA-04-ME-2041', 'KL-11-BH-9823', 'TN-38-AF-4512', 'MH-12-PQ-7711', 'TN-01-AB-1234'];
    const detectedPlate = samplePlates[Math.floor(Math.random() * samplePlates.length)];

    res.json({
      success: true,
      ocrDetectedPlate: detectedPlate,
      confidence: 0.94,
      processingTimeMs: 142,
      note: 'OCR pipeline ready for OpenCV integration',
    });
  } catch (err) {
    next(err);
  }
};
