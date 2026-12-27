import cron from 'node-cron';
import Journey from '../models/Journey.js';
import Alert from '../models/Alert.js';

let ioInstance = null;

export const setSocketIOInstance = (io) => {
  ioInstance = io;
};

// Check for overdue journeys AND GPS disconnections
export const checkOverdueJourneys = async () => {
  try {
    const now = new Date();
    const newAlerts = [];

    // 1. Overdue Journey Detection: Current time > Expected return time AND actual exit not recorded
    const overdueJourneys = await Journey.find({
      status: 'ACTIVE',
      expectedReturnTime: { $lt: now },
      actualExitTime: null,
    })
      .populate('vehicle')
      .populate('entryCheckpoint', 'checkpointName checkpointCode location latitude longitude')
      .populate('expectedExitCheckpoint', 'checkpointName checkpointCode location')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude');

    if (overdueJourneys.length > 0) {
      console.log(`[Overdue Monitor] Detected ${overdueJourneys.length} overdue journey(s) at ${now.toISOString()}`);
    }

    for (const journey of overdueJourneys) {
      journey.status = 'OVERDUE';
      await journey.save();

      const existingAlert = await Alert.findOne({
        journey: journey._id,
        alertType: 'OVERDUE',
      });

      if (!existingAlert) {
        const vehicleReg = journey.vehicle ? journey.vehicle.registrationNumber : 'Unknown Vehicle';
        const entryName = journey.entryCheckpoint ? journey.entryCheckpoint.checkpointName : 'Unknown Entry';
        const lastRecordedName = journey.lastRecordedCheckpoint ? journey.lastRecordedCheckpoint.checkpointName : 'Unknown Checkpoint';
        const returnTimeStr = new Date(journey.expectedReturnTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        try {
          const newAlert = await Alert.create({
            vehicle: journey.vehicle ? journey.vehicle._id : null,
            journey: journey._id,
            alertType: 'OVERDUE',
            priority: 'HIGH',
            status: 'OPEN',
            lastKnownCheckpoint: journey.lastRecordedCheckpoint ? journey.lastRecordedCheckpoint._id : null,
            description: `Verification Alert: Vehicle ${vehicleReg} entered via ${entryName} and missed its expected return time (${returnTimeStr}). Last recorded checkpoint: ${lastRecordedName}. Initiate verification contact.`,
          });

          const populatedAlert = await Alert.findById(newAlert._id)
            .populate('vehicle')
            .populate({
              path: 'journey',
              populate: [
                { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
                { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
                { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
              ],
            })
            .populate('lastKnownCheckpoint', 'checkpointName checkpointCode location latitude longitude');

          newAlerts.push(populatedAlert);

          if (ioInstance) {
            ioInstance.emit('alert:overdue', {
              alert: populatedAlert,
              journey,
              message: `Overdue Alert: ${vehicleReg} missed return deadline (${returnTimeStr}). Last checkpoint: ${lastRecordedName}.`,
            });
          }
        } catch (dupErr) {
          if (dupErr.code !== 11000) throw dupErr;
        }
      }
    }

    // 2. GPS Disconnection Detection (configurable threshold, default 5 minutes)
    const disconnectMinutes = Number(process.env.GPS_DISCONNECT_MINUTES) || 5;
    const staleThreshold = new Date(now.getTime() - disconnectMinutes * 60 * 1000);

    const staleGpsJourneys = await Journey.find({
      status: { $in: ['ACTIVE', 'OVERDUE'] },
      gpsStatus: 'ACTIVE',
      'lastKnownLocation.recordedAt': { $lt: staleThreshold },
    })
      .populate('vehicle')
      .populate('entryCheckpoint', 'checkpointName checkpointCode location')
      .populate('lastRecordedCheckpoint', 'checkpointName checkpointCode location latitude longitude');

    for (const journey of staleGpsJourneys) {
      journey.gpsStatus = 'DISCONNECTED';
      await journey.save();

      const existingOpenGpsAlert = await Alert.findOne({
        journey: journey._id,
        alertType: 'GPS_DISCONNECTED',
        status: { $in: ['OPEN', 'INVESTIGATING'] },
      });

      if (!existingOpenGpsAlert) {
        const vehicleReg = journey.vehicle ? journey.vehicle.registrationNumber : 'Unknown Vehicle';
        const lastTimeStr = journey.lastKnownLocation?.recordedAt
          ? new Date(journey.lastKnownLocation.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : 'Unknown';

        const gpsAlert = await Alert.create({
          vehicle: journey.vehicle ? journey.vehicle._id : null,
          journey: journey._id,
          alertType: 'GPS_DISCONNECTED',
          priority: 'MEDIUM',
          status: 'OPEN',
          lastKnownCheckpoint: journey.lastRecordedCheckpoint ? journey.lastRecordedCheckpoint._id : null,
          description: `GPS Unavailable Alert: Mobile GPS updates for ${vehicleReg} stopped for over ${disconnectMinutes} minutes (last update at ${lastTimeStr}).`,
        });

        const populatedGpsAlert = await Alert.findById(gpsAlert._id)
          .populate('vehicle')
          .populate({
            path: 'journey',
            populate: [
              { path: 'entryCheckpoint', select: 'checkpointName checkpointCode location' },
              { path: 'expectedExitCheckpoint', select: 'checkpointName checkpointCode location' },
              { path: 'lastRecordedCheckpoint', select: 'checkpointName checkpointCode location latitude longitude' },
            ],
          })
          .populate('lastKnownCheckpoint', 'checkpointName checkpointCode location latitude longitude');

        newAlerts.push(populatedGpsAlert);

        if (ioInstance) {
          ioInstance.emit('alert:gps-disconnected', {
            alert: populatedGpsAlert,
            journeyId: journey._id,
            message: `GPS Disconnection: No location updates from ${vehicleReg} since ${lastTimeStr}.`,
          });
        }
      }
    }

    return newAlerts;
  } catch (err) {
    console.error('[Overdue Monitor Error]:', err);
    return [];
  }
};

export const initOverdueScheduler = (io) => {
  if (io) setSocketIOInstance(io);

  const cronPattern = process.env.CRON_SCHEDULE || '* * * * *';
  console.log(`[Overdue Monitor] Server-side cron scheduler active (${cronPattern})`);

  cron.schedule(cronPattern, async () => {
    await checkOverdueJourneys();
  });
};
