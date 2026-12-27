import crypto from 'crypto';
import Journey from '../models/Journey.js';
import GPSLocation from '../models/GPSLocation.js';
import Alert from '../models/Alert.js';

export const hashTrackingToken = (rawToken) => {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
};

const validatePublicToken = async (rawToken) => {
  if (!rawToken || rawToken.length < 16) {
    return { error: 'Invalid tracking link.', status: 400 };
  }

  const tokenHash = hashTrackingToken(rawToken);
  const journey = await Journey.findOne({ trackingTokenHash: tokenHash })
    .populate('vehicle', 'registrationNumber vehicleType vehicleModel driverName ownerName')
    .populate('entryCheckpoint', 'checkpointName checkpointCode location');

  if (!journey) {
    return { error: 'Tracking session not found or invalid.', status: 404 };
  }

  if (journey.trackingRevoked) {
    return { error: 'Tracking link has been revoked or vehicle journey has ended.', status: 403 };
  }

  if (journey.status === 'COMPLETED' || journey.status === 'CANCELLED') {
    return { error: 'Vehicle exit already verified. GPS tracking has stopped.', status: 410 };
  }

  if (journey.trackingTokenExpiry && journey.trackingTokenExpiry < new Date()) {
    return { error: 'Tracking link has expired.', status: 403 };
  }

  return { journey };
};

// @desc    Get non-PII journey summary for driver mobile tracking page
// @route   GET /api/tracking/:token
// @access  Public (unguessable token-authenticated)
export const getDriverTrackingSession = async (req, res, next) => {
  try {
    const result = await validatePublicToken(req.params.token);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.error });
    }

    const { journey } = result;

    // Strictly omit driver mobile number, passenger details, and personal notes
    res.json({
      success: true,
      session: {
        journeyId: journey._id,
        journeyCode: journey.journeyCode || journey._id.toString().slice(-8).toUpperCase(),
        registrationNumber: journey.vehicle?.registrationNumber,
        vehicleType: journey.vehicle?.vehicleType,
        vehicleModel: journey.vehicle?.vehicleModel || '',
        driverName: journey.vehicle?.driverName || journey.vehicle?.ownerName || 'Driver',
        entryCheckpointName: journey.entryCheckpoint?.checkpointName,
        entryTime: journey.entryTime,
        expectedReturnTime: journey.expectedReturnTime,
        status: journey.status,
        gpsStatus: journey.gpsStatus,
        lastKnownLocation: journey.lastKnownLocation?.isGpsExact
          ? {
              latitude: journey.lastKnownLocation.latitude,
              longitude: journey.lastKnownLocation.longitude,
              accuracy: journey.lastKnownLocation.accuracy,
              recordedAt: journey.lastKnownLocation.recordedAt,
            }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Submit periodic GPS update from driver's mobile browser
// @route   POST /api/tracking/:token/location
// @access  Public (unguessable token-authenticated)
export const submitDriverLocation = async (req, res, next) => {
  try {
    const result = await validatePublicToken(req.params.token);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.error });
    }

    const { journey } = result;
    const { latitude, longitude, accuracy, timestamp } = req.body;

    const lat = Number(latitude);
    const lng = Number(longitude);
    const acc = accuracy !== undefined && accuracy !== null ? Number(accuracy) : null;

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude coordinates are required.' });
    }

    const now = timestamp ? new Date(timestamp) : new Date();
    const recordedAt = Number.isNaN(now.getTime()) ? new Date() : now;
    const wasDisconnected = journey.gpsStatus === 'DISCONNECTED';

    // Save historical GPS location record
    const gpsRecord = await GPSLocation.create({
      vehicle: journey.vehicle._id,
      journey: journey._id,
      latitude: lat,
      longitude: lng,
      accuracy: Number.isFinite(acc) ? acc : null,
      timestamp: recordedAt,
      source: 'DRIVER_MOBILE',
      eventType: wasDisconnected ? 'RECONNECTED' : 'UPDATE',
    });

    journey.lastKnownLocation = {
      latitude: lat,
      longitude: lng,
      accuracy: Number.isFinite(acc) ? acc : null,
      isGpsExact: true,
      recordedAt,
    };
    journey.gpsStatus = 'ACTIVE';
    await journey.save();

    const io = req.app.get('io');

    // If previously disconnected, auto-resolve open disconnection alert and notify reconnection
    if (wasDisconnected) {
      const resolvedAlert = await Alert.findOneAndUpdate(
        {
          journey: journey._id,
          alertType: 'GPS_DISCONNECTED',
          status: { $in: ['OPEN', 'INVESTIGATING'] },
        },
        {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolutionNotes: `Driver GPS reconnected at ${recordedAt.toLocaleTimeString()}.`,
        },
        { new: true }
      ).populate('vehicle');

      if (io) {
        io.emit('gps:reconnected', {
          journeyId: journey._id,
          journeyCode: journey.journeyCode,
          registrationNumber: journey.vehicle?.registrationNumber,
          latitude: lat,
          longitude: lng,
          recordedAt,
          message: `GPS signal reconnected for ${journey.vehicle?.registrationNumber}`,
        });
        if (resolvedAlert) {
          io.emit('alert:updated', {
            alert: resolvedAlert,
            message: `GPS reconnection confirmed for ${journey.vehicle?.registrationNumber}`,
          });
        }
      }
    }

    if (io) {
      io.emit('gps:update', {
        journeyId: journey._id,
        journeyCode: journey.journeyCode,
        vehicleReg: journey.vehicle?.registrationNumber,
        latitude: lat,
        longitude: lng,
        accuracy: Number.isFinite(acc) ? acc : null,
        gpsStatus: 'ACTIVE',
        recordedAt,
      });
    }

    res.json({
      success: true,
      reconnected: wasDisconnected,
      gpsStatus: journey.gpsStatus,
      location: {
        id: gpsRecord._id,
        latitude: lat,
        longitude: lng,
        accuracy: Number.isFinite(acc) ? acc : null,
        recordedAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Driver stops location sharing on mobile tracking page
// @route   POST /api/tracking/:token/stop
// @access  Public (token-authenticated)
export const stopDriverLocationSharing = async (req, res, next) => {
  try {
    const result = await validatePublicToken(req.params.token);
    if (result.error) {
      return res.status(result.status).json({ success: false, message: result.error });
    }

    const { journey } = result;
    journey.gpsStatus = 'STOPPED';
    await journey.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('gps:update', {
        journeyId: journey._id,
        vehicleReg: journey.vehicle?.registrationNumber,
        gpsStatus: 'STOPPED',
        recordedAt: new Date(),
      });
    }

    res.json({
      success: true,
      gpsStatus: 'STOPPED',
      message: 'Location sharing stopped by driver.',
    });
  } catch (err) {
    next(err);
  }
};
