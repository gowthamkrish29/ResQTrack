import Journey from '../models/Journey.js';
import Checkpoint from '../models/Checkpoint.js';
import EmergencyCase from '../models/EmergencyCase.js';
import GPSLocation from '../models/GPSLocation.js';
import User from '../models/User.js';

// @desc    Get live GPS and checkpoint spatial positions for map
// @route   GET /api/gps/live
// @access  Private
export const getLiveGpsData = async (req, res, next) => {
  try {
    const journeyFilter = { status: { $in: ['ACTIVE', 'OVERDUE'] } };

    if (req.user.role === 'checkpoint' && req.user.assignedCheckpoint) {
      const assignedId = req.user.assignedCheckpoint._id || req.user.assignedCheckpoint;
      journeyFilter.$or = [
        { entryCheckpoint: assignedId },
        { lastRecordedCheckpoint: assignedId },
        { expectedExitCheckpoint: assignedId },
      ];
    }

    const [checkpoints, activeJourneys, rescueUnits] = await Promise.all([
      Checkpoint.find({ isActive: true }),
      Journey.find(journeyFilter)
        .populate('vehicle')
        .populate('entryCheckpoint', 'checkpointName checkpointCode location latitude longitude')
        .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location latitude longitude')
        .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude'),
      User.find({
        role: 'rescue',
        isActive: true,
        'currentLocation.latitude': { $ne: null },
        'currentLocation.longitude': { $ne: null },
      }).select('name badgeNumber contactPhone currentLocation'),
    ]);

    let assignedJourneyIds = new Set();
    if (req.user.role === 'rescue') {
      const assignedCases = await EmergencyCase.find({ assignedRescueTeam: req.user._id }).select('journey');
      assignedJourneyIds = new Set(assignedCases.map((c) => c.journey.toString()));
    }

    const vehiclesOnMap = activeJourneys.map((j) => {
      const hasExactGps = Boolean(
        j.lastKnownLocation &&
          j.lastKnownLocation.isGpsExact &&
          j.lastKnownLocation.latitude !== null &&
          j.lastKnownLocation.longitude !== null
      );

      const cpLat = j.lastRecordedCheckpoint?.latitude || j.entryCheckpoint?.latitude || null;
      const cpLng = j.lastRecordedCheckpoint?.longitude || j.entryCheckpoint?.longitude || null;

      let contactNumber = j.vehicle?.contactNumber;
      if (req.user.role === 'rescue' && !assignedJourneyIds.has(j._id.toString())) {
        contactNumber = 'Restricted (Assigned Unit Only)';
      }

      return {
        journeyId: j._id,
        journeyCode: j.journeyCode || j._id.toString().slice(-8).toUpperCase(),
        vehicleId: j.vehicle?._id,
        registrationNumber: j.vehicle?.registrationNumber,
        vehicleType: j.vehicle?.vehicleType,
        vehicleModel: j.vehicle?.vehicleModel || '',
        ownerName: j.vehicle?.ownerName,
        contactNumber,
        passengerCount: j.vehicle?.passengerCount,
        status: j.status,
        gpsStatus: j.gpsStatus || (hasExactGps ? 'ACTIVE' : 'NOT_STARTED'),
        entryTime: j.entryTime,
        expectedReturnTime: j.expectedReturnTime,
        entryCheckpointName: j.entryCheckpoint?.checkpointName,
        lastCheckpointName: j.lastRecordedCheckpoint?.checkpointName,
        lastCheckpointLat: cpLat,
        lastCheckpointLng: cpLng,
        lastCheckpointTime: j.lastRecordedTime || j.entryTime,
        expectedExitName: j.expectedExitCheckpoint?.checkpointName,
        gpsLatitude: hasExactGps ? j.lastKnownLocation.latitude : null,
        gpsLongitude: hasExactGps ? j.lastKnownLocation.longitude : null,
        gpsAccuracy: hasExactGps ? j.lastKnownLocation.accuracy : null,
        gpsUpdatedAt: hasExactGps ? j.lastKnownLocation.recordedAt : null,
        isGpsExact: hasExactGps,
        trackingSource: hasExactGps ? 'ACTUAL_GPS_COORDINATES' : 'LAST_CHECKPOINT_ONLY',
      };
    });

    res.json({
      success: true,
      checkpoints,
      vehicles: vehiclesOnMap,
      rescueTeams: rescueUnits.map((u) => ({
        id: u._id,
        name: u.name,
        badgeNumber: u.badgeNumber,
        contactPhone: u.contactPhone,
        latitude: u.currentLocation.latitude,
        longitude: u.currentLocation.longitude,
        updatedAt: u.currentLocation.updatedAt,
      })),
      metadata: {
        totalCheckpoints: checkpoints.length,
        activeVehiclesCount: vehiclesOnMap.filter((v) => v.status === 'ACTIVE').length,
        overdueVehiclesCount: vehiclesOnMap.filter((v) => v.status === 'OVERDUE').length,
        gpsAvailableCount: vehiclesOnMap.filter((v) => v.isGpsExact).length,
        gpsUnavailableCount: vehiclesOnMap.filter(
          (v) => !v.isGpsExact || v.gpsStatus === 'DISCONNECTED' || v.gpsStatus === 'NOT_STARTED'
        ).length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get GPS breadcrumb history for a journey
// @route   GET /api/gps/history/:journeyId
// @access  Private
export const getJourneyGpsHistory = async (req, res, next) => {
  try {
    const journey = await Journey.findById(req.params.journeyId).populate('vehicle', 'registrationNumber');
    if (!journey) {
      return res.status(404).json({ success: false, message: 'Journey not found' });
    }

    if (req.user.role === 'checkpoint') {
      const assignedId = req.user.assignedCheckpoint?._id
        ? req.user.assignedCheckpoint._id.toString()
        : req.user.assignedCheckpoint?.toString();
      const related = [
        journey.entryCheckpoint?.toString(),
        journey.lastRecordedCheckpoint?.toString(),
        journey.actualExitCheckpoint?.toString(),
      ];
      if (!assignedId || !related.includes(assignedId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Journey does not belong to your checkpoint.',
        });
      }
    }

    const history = await GPSLocation.find({ journey: journey._id })
      .sort({ timestamp: 1 })
      .limit(200);

    res.json({
      success: true,
      journeyId: journey._id,
      journeyCode: journey.journeyCode,
      registrationNumber: journey.vehicle?.registrationNumber,
      gpsStatus: journey.gpsStatus,
      count: history.length,
      history,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Ingest real GPS device/browser geolocation coordinates for a journey
// @route   POST /api/gps/telemetry
// @access  Private
export const updateVehicleGpsTelemetry = async (req, res, next) => {
  try {
    const { journeyId, latitude, longitude, accuracy } = req.body;
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: 'Valid numeric latitude and longitude are required' });
    }

    const journey = await Journey.findById(journeyId).populate('vehicle');
    if (!journey) {
      return res.status(404).json({ success: false, message: 'Journey not found' });
    }

    const now = new Date();
    await GPSLocation.create({
      vehicle: journey.vehicle._id,
      journey: journey._id,
      latitude: lat,
      longitude: lng,
      accuracy: accuracy ? Number(accuracy) : null,
      timestamp: now,
      source: 'DEVICE',
    });

    journey.lastKnownLocation = {
      latitude: lat,
      longitude: lng,
      accuracy: accuracy ? Number(accuracy) : null,
      isGpsExact: true,
      recordedAt: now,
    };
    journey.gpsStatus = 'ACTIVE';

    await journey.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('gps:update', {
        journeyId: journey._id,
        vehicleReg: journey.vehicle?.registrationNumber,
        latitude: lat,
        longitude: lng,
        gpsStatus: 'ACTIVE',
        recordedAt: now,
      });
    }

    res.json({
      success: true,
      message: 'GPS coordinates updated successfully',
      lastKnownLocation: journey.lastKnownLocation,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update Rescue Team member's real geolocation coordinates
// @route   POST /api/gps/rescue-location
// @access  Private (Rescue & Police)
export const updateRescueLocation = async (req, res, next) => {
  try {
    const { latitude, longitude } = req.body;
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: 'Valid GPS coordinates are required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        currentLocation: {
          latitude: lat,
          longitude: lng,
          updatedAt: new Date(),
        },
      },
      { new: true }
    ).select('name badgeNumber currentLocation');

    const io = req.app.get('io');
    if (io) {
      io.emit('gps:rescue-update', {
        userId: user._id,
        name: user.name,
        badgeNumber: user.badgeNumber,
        latitude: lat,
        longitude: lng,
        updatedAt: user.currentLocation.updatedAt,
      });
    }

    res.json({
      success: true,
      message: 'Rescue unit GPS position updated',
      location: user.currentLocation,
    });
  } catch (err) {
    next(err);
  }
};
