const Review = require('../models/Review');
const Booking = require('../models/Booking');
const Ride = require('../models/Ride');
const AppError = require('../utils/AppError');

async function listReviews(req, res) {
  const [reviews, summaryAgg] = await Promise.all([
    Review.find()
      .populate('ride', 'origin destination departureAt driverName')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    Review.aggregate([
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 }
        }
      }
    ])
  ]);

  const summary = summaryAgg[0] || { averageRating: 0, totalReviews: 0 };

  return res.json({
    averageRating: Number((summary.averageRating || 0).toFixed(1)),
    totalReviews: summary.totalReviews || 0,
    reviews
  });
}

async function listReviewableRides(req, res) {
  const now = new Date();
  const bookings = await Booking.find({
    passenger: req.user._id,
    status: { $in: ['confirmed', 'completed'] }
  })
    .populate('ride')
    .lean();

  const existing = await Review.find({ reviewer: req.user._id }).select('ride').lean();
  const reviewedIds = new Set(existing.map((r) => r.ride.toString()));

  // Only completed rides (status === 'completed' or departure date has passed) are eligible
  const eligible = bookings
    .filter((b) => {
      if (!b.ride) return false;
      const isCompleted =
        b.status === 'completed' ||
        b.ride.status === 'completed' ||
        new Date(b.ride.departureAt) < now;
      return isCompleted && !reviewedIds.has(b.ride._id.toString());
    })
    .map((b) => ({
      rideId: b.ride._id,
      origin: b.ride.origin,
      destination: b.ride.destination,
      departureAt: b.ride.departureAt,
      driverName: b.ride.driverName
    }));

  return res.json({ eligibleRides: eligible });
}

async function createReview(req, res) {
  const rideId = String(req.body.rideId || '').trim();
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();

  if (!rideId) {
    throw new AppError('Please select a completed ride to review.', 400, 'RIDE_REQUIRED');
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError('Rating must be a whole number from 1 to 5.', 400, 'INVALID_RATING');
  }
  if (comment.length < 5) {
    throw new AppError('Please write at least 5 characters of feedback.', 400, 'INVALID_COMMENT');
  }

  const booking = await Booking.findOne({
    ride: rideId,
    passenger: req.user._id,
    status: { $in: ['confirmed', 'completed'] }
  }).populate('ride');

  if (!booking || !booking.ride) {
    throw new AppError('You can only review rides that you booked.', 403, 'NOT_ELIGIBLE');
  }

  const isCompleted =
    booking.status === 'completed' ||
    booking.ride.status === 'completed' ||
    new Date(booking.ride.departureAt) < new Date();

  if (!isCompleted) {
    throw new AppError('You can only review a ride after it has been completed.', 403, 'RIDE_NOT_COMPLETED');
  }

  const duplicate = await Review.findOne({ ride: rideId, reviewer: req.user._id }).lean();
  if (duplicate) {
    throw new AppError('You have already submitted a review for this ride.', 409, 'ALREADY_REVIEWED');
  }

  const review = await Review.create({
    ride: rideId,
    reviewer: req.user._id,
    reviewerName: req.user.fullName,
    reviewerAvatar: req.user.profilePicture || '',
    driverName: booking.ride.driverName || 'Campus Driver',
    rating,
    comment
  });

  // Refresh driver rating on Ride document
  const driverAgg = await Review.aggregate([
    { $match: { driverName: booking.ride.driverName } },
    { $group: { _id: null, avg: { $avg: '$rating' } } }
  ]);
  if (driverAgg[0]?.avg) {
    await Ride.updateMany(
      { driverName: booking.ride.driverName },
      { $set: { driverRating: Number(driverAgg[0].avg.toFixed(1)) } }
    );
  }

  return res.status(201).json({
    message: 'Thank you! Your review has been published.',
    review
  });
}

module.exports = { listReviews, listReviewableRides, createReview };
