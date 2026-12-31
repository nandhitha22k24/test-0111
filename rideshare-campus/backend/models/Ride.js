const mongoose = require('mongoose');

const REGISTRATION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s-]{3,23}$/;

const rideSchema = new mongoose.Schema(
  {
    origin: {
      type: String,
      required: [true, 'Starting location is required.'],
      trim: true,
      maxlength: 120
    },
    destination: {
      type: String,
      required: [true, 'Destination is required.'],
      trim: true,
      maxlength: 120
    },
    travelDate: {
      type: String,
      trim: true,
      default: ''
    },
    departureTime: {
      type: String,
      trim: true,
      default: ''
    },
    departureAt: {
      type: Date,
      required: [true, 'Travel date and departure time are required.'],
      index: true
    },
    vehicleModel: {
      type: String,
      required: [true, 'Car model is required.'],
      trim: true,
      maxlength: 80,
      default: 'Campus Compact Sedan'
    },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 24,
      default: '',
      validate: {
        validator(val) {
          return !val || REGISTRATION_PATTERN.test(val);
        },
        message: 'Registration details must be 4–24 characters using letters, numbers, spaces, or hyphens.'
      }
    },
    totalSeats: {
      type: Number,
      min: [1, 'At least 1 seat is required.'],
      max: [8, 'Maximum 8 seats allowed per ride.']
    },
    seatsAvailable: {
      type: Number,
      required: [true, 'Available seats count is required.'],
      min: [0, 'Available seats cannot be negative.'],
      max: [8, 'Maximum 8 seats allowed per ride.']
    },
    distanceKm: {
      type: Number,
      min: [0.5, 'Distance must be at least 0.5 km.'],
      max: [500, 'Distance must be 500 km or less.'],
      default: 8
    },
    estimatedFuelCost: {
      type: Number,
      min: [0, 'Estimated fuel cost cannot be negative.'],
      max: [5000, 'Estimated fuel cost seems too high.'],
      default: 0
    },
    fuelSharingEnabled: {
      type: Boolean,
      default: true
    },
    costShare: {
      type: Number,
      min: 0,
      max: 5000,
      default: 0
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'cancelled'],
      default: 'active'
    },
    driverName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Campus Driver'
    },
    driverAvatar: {
      type: String,
      trim: true,
      default: ''
    },
    driverRating: {
      type: Number,
      min: 1,
      max: 5,
      default: 4.8
    },
    driverTrips: {
      type: Number,
      min: 0,
      default: 12
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    }
  },
  { timestamps: true }
);

rideSchema.index({ origin: 1, destination: 1, departureAt: 1 });

module.exports = mongoose.model('Ride', rideSchema);
