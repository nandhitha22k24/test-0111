const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      index: true
    },
    passenger: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    seatsBooked: {
      type: Number,
      required: true,
      min: 1,
      max: 6,
      default: 1
    },
    amountSaved: {
      type: Number,
      min: 0,
      default: 0
    },
    co2SavedKg: {
      type: Number,
      min: 0,
      default: 0
    },
    status: {
      type: String,
      enum: ['confirmed', 'completed', 'cancelled'],
      default: 'confirmed'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
