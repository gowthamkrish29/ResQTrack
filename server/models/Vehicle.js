import mongoose from 'mongoose';

const passengerDetailSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    contact: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    registrationNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      enum: ['Car', 'SUV', 'Jeep', 'Motorcycle', 'Bus', 'Truck', 'Emergency Vehicle', 'Other'],
      required: true,
      default: 'Car',
    },
    vehicleModel: {
      type: String,
      trim: true,
      default: '',
    },
    ownerName: {
      type: String,
      required: [true, 'Driver or owner name is required'],
      trim: true,
    },
    driverName: {
      type: String,
      trim: true,
      default: '',
    },
    contactNumber: {
      type: String,
      required: [true, 'Driver mobile number is required'],
      trim: true,
    },
    driverMobile: {
      type: String,
      trim: true,
      default: '',
    },
    passengerCount: {
      type: Number,
      required: true,
      min: [1, 'Passenger count must be at least 1'],
      default: 1,
    },
    passengerDetails: {
      type: [passengerDetailSchema],
      default: [],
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

vehicleSchema.pre('save', function (next) {
  if (!this.driverName && this.ownerName) this.driverName = this.ownerName;
  if (!this.ownerName && this.driverName) this.ownerName = this.driverName;
  if (!this.driverMobile && this.contactNumber) this.driverMobile = this.contactNumber;
  if (!this.contactNumber && this.driverMobile) this.contactNumber = this.driverMobile;
  next();
});

const Vehicle = mongoose.model('Vehicle', vehicleSchema);
export default Vehicle;
