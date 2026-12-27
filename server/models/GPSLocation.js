import mongoose from 'mongoose';

const gpsLocationSchema = new mongoose.Schema(
  {
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    journey: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Journey',
      required: true,
      index: true,
    },
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    accuracy: {
      type: Number,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    source: {
      type: String,
      enum: ['DRIVER_MOBILE', 'DEVICE', 'CHECKPOINT'],
      default: 'DRIVER_MOBILE',
    },
    eventType: {
      type: String,
      enum: ['UPDATE', 'RECONNECTED'],
      default: 'UPDATE',
    },
  },
  {
    timestamps: true,
  }
);

gpsLocationSchema.index({ journey: 1, timestamp: -1 });

const GPSLocation = mongoose.model('GPSLocation', gpsLocationSchema);
export default GPSLocation;
