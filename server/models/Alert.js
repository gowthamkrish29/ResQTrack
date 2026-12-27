import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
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
    alertType: {
      type: String,
      enum: ['OVERDUE', 'GPS_DISCONNECTED', 'EMERGENCY', 'ROUTE_DEVIATION', 'MANUAL_SOS', 'PROLONGED_STOPPAGE'],
      required: true,
      default: 'OVERDUE',
    },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'HIGH',
    },
    description: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'INVESTIGATING', 'RESOLVED', 'DISMISSED'],
      default: 'OPEN',
      index: true,
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastKnownCheckpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

alertSchema.index({ status: 1, createdAt: -1 });
alertSchema.index(
  { journey: 1, alertType: 1 },
  { unique: true, partialFilterExpression: { alertType: 'OVERDUE' } }
);

const Alert = mongoose.model('Alert', alertSchema);
export default Alert;
