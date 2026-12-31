const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema(
  {
    origin: {
      type: String,
      required: [true, 'Starting point is required.'],
      trim: true,
      maxlength: 120
    },
    destination: {
      type: String,
      required: [true, 'Destination is required.'],
      trim: true,
      maxlength: 120
    },
    departureAt: {
      type: Date,
      required: [true, 'Departure date and time are required.'],
      index: true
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
    costShare: {
      type: Number,
      min: 0,
      max: 500,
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
    vehicleModel: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Campus Compact Sedan'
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
