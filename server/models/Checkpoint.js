import mongoose from 'mongoose';

const checkpointSchema = new mongoose.Schema(
  {
    checkpointName: {
      type: String,
      required: [true, 'Checkpoint name is required'],
      trim: true,
    },
    checkpointCode: {
      type: String,
      required: [true, 'Checkpoint code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    location: {
      type: String,
      required: [true, 'Location description is required'],
      trim: true,
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
    },
    checkpointType: {
      type: String,
      enum: ['Entry', 'Exit', 'Intermediate'],
      required: true,
      default: 'Intermediate',
    },
    assignedStaff: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    contactNumber: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

checkpointSchema.index({ latitude: 1, longitude: 1 });

const Checkpoint = mongoose.model('Checkpoint', checkpointSchema);
export default Checkpoint;
