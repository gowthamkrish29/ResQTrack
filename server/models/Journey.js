import mongoose from 'mongoose';

const journeySchema = new mongoose.Schema(
  {
    journeyCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    entryCheckpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
      required: true,
    },
    expectedExitCheckpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
      required: true,
    },
    actualExitCheckpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
      default: null,
    },
    entryTime: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expectedReturnTime: {
      type: Date,
      required: true,
    },
    actualExitTime: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'OVERDUE', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    lastRecordedCheckpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Checkpoint',
      required: true,
    },
    lastRecordedTime: {
      type: Date,
      default: Date.now,
    },
    lastKnownLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      isGpsExact: { type: Boolean, default: false },
      recordedAt: { type: Date, default: null },
    },
    gpsStatus: {
      type: String,
      enum: ['NOT_STARTED', 'ACTIVE', 'DISCONNECTED', 'STOPPED'],
      default: 'NOT_STARTED',
      index: true,
    },
    trackingTokenHash: {
      type: String,
      default: null,
      index: true,
    },
    trackingTokenExpiry: {
      type: Date,
      default: null,
    },
    trackingRevoked: {
      type: Boolean,
      default: false,
    },
    destination: {
      type: String,
      trim: true,
      default: '',
    },
    purposeOfVisit: {
      type: String,
      trim: true,
      default: 'Tourism & Sightseeing',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    authorizedException: {
      type: Boolean,
      default: false,
    },
    exceptionReason: {
      type: String,
      trim: true,
      default: '',
    },
    scannedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

journeySchema.index({ status: 1, expectedReturnTime: 1 });
journeySchema.index({ vehicle: 1, status: 1 });

const Journey = mongoose.model('Journey', journeySchema);
export default Journey;
