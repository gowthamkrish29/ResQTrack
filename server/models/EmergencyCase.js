import mongoose from 'mongoose';

const progressNoteSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    previousStatus: {
      type: String,
      default: '',
    },
    statusAtNote: {
      type: String,
      default: '',
    },
  },
  { _id: true }
);

const emergencyCaseSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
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
    },
    alert: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert',
      default: null,
    },
    assignedRescueTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    incidentDescription: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
    },
    lastKnownLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      checkpointName: { type: String, default: 'Unknown Checkpoint' },
      isGpsExact: { type: Boolean, default: false },
      recordedAt: { type: Date, default: null },
    },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      default: 'HIGH',
    },
    status: {
      type: String,
      enum: [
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
      ],
      default: 'Assigned',
      index: true,
    },
    progressNotes: [progressNoteSchema],
    openedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

emergencyCaseSchema.index({ status: 1, priority: 1 });

const EmergencyCase = mongoose.model('EmergencyCase', emergencyCaseSchema);
export default EmergencyCase;
