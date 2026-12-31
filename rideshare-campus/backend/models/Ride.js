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
      required: [true, 'Departure date and time are required.']
    },
    seatsAvailable: {
      type: Number,
      required: [true, 'Available seats count is required.'],
      min: [1, 'At least 1 seat must be available.'],
      max: [8, 'Maximum 8 seats allowed per ride.']
    },
    costShare: {
      type: Number,
      min: 0,
      max: 500,
      default: 0
    },
    driverName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Campus Driver'
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ride', rideSchema);
