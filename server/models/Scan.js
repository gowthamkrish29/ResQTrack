import mongoose from 'mongoose';

const scanSchema = new mongoose.Schema(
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
    checkpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
      required: true,
      index: true,
    },
    scanType: {
      type: String,
      enum: ['ENTRY', 'EXIT', 'INTERMEDIATE'],
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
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
    isGpsExact: {
      type: Boolean,
      default: false,
    },
    scannedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    plateSnapshotUrl: {
      type: String,
      default: '',
    },
    ocrConfidence: {
      type: Number,
      default: 1.0,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

scanSchema.index({ vehicle: 1, timestamp: -1 });

const Scan = mongoose.model('Scan', scanSchema);
export default Scan;
