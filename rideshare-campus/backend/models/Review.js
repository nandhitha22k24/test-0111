const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      index: true
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    reviewerName: {
      type: String,
      trim: true,
      default: 'Campus Student'
    },
    reviewerAvatar: {
      type: String,
      trim: true,
      default: ''
    },
    driverName: {
      type: String,
      trim: true,
      default: 'Campus Driver'
    },
    rating: {
      type: Number,
      required: [true, 'Star rating is required.'],
      min: [1, 'Rating must be between 1 and 5 stars.'],
      max: [5, 'Rating must be between 1 and 5 stars.']
    },
    comment: {
      type: String,
      required: [true, 'Written feedback is required.'],
      trim: true,
      minlength: [5, 'Please write at least 5 characters of feedback.'],
      maxlength: [600, 'Feedback must be under 600 characters.']
    }
  },
  { timestamps: true }
);

reviewSchema.index({ ride: 1, reviewer: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
