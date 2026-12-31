const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema(
  {
    origin: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    destination: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    departureAt: {
      type: Date,
      required: true
    },
    seatsAvailable: {
      type: Number,
      required: true,
      min: 1,
      max: 8
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ride', rideSchema);
