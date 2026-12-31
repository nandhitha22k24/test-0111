const User = require('../models/User');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const Review = require('../models/Review');

async function getAdminOverview(req, res) {
  const [
    totalUsers,
    totalRides,
    bookingTotals,
    monthlyRidesAgg,
    recentUsers,
    recentRides,
    recentBookings,
    recentReviews
  ] = await Promise.all([
    User.countDocuments({}),
    Ride.countDocuments({}),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'completed'] } } },
      {
        $group: {
          _id: null,
          totalSavings: { $sum: '$amountSaved' },
          totalCo2Saved: { $sum: '$co2SavedKg' }
        }
      }
    ]),
    Ride.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ]),
    User.find().sort({ createdAt: -1 }).limit(4).select('fullName email createdAt').lean(),
    Ride.find().sort({ createdAt: -1 }).limit(4).select('origin destination driverName createdAt').lean(),
    Booking.find().sort({ createdAt: -1 }).limit(4).populate('ride', 'origin destination').lean(),
    Review.find().sort({ createdAt: -1 }).limit(3).select('reviewerName rating comment createdAt').lean()
  ]);

  const totals = bookingTotals[0] || { totalSavings: 0, totalCo2Saved: 0 };
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const monthlyStats = monthlyRidesAgg.map((item) => ({
    label: `${monthNames[(item._id.month || 1) - 1]} ${item._id.year}`,
    rides: item.count
  }));

  const recentActivities = [
    ...recentUsers.map((u) => ({
      type: 'user',
      title: 'New student registered',
      detail: `${u.fullName} (${u.email})`,
      createdAt: u.createdAt
    })),
    ...recentRides.map((r) => ({
      type: 'ride',
      title: 'New ride posted',
      detail: `${r.driverName}: ${r.origin} → ${r.destination}`,
      createdAt: r.createdAt
    })),
    ...recentBookings.map((b) => ({
      type: 'booking',
      title: `Booking ${b.bookingCode || ''}`,
      detail: b.ride
        ? `${b.seatsBooked} seat(s) on ${b.ride.origin} → ${b.ride.destination}`
        : `${b.seatsBooked} seat(s) booked`,
      createdAt: b.createdAt
    })),
    ...recentReviews.map((rv) => ({
      type: 'review',
      title: `New ${rv.rating}-star review`,
      detail: `${rv.reviewerName}: "${rv.comment.slice(0, 60)}"`,
      createdAt: rv.createdAt
    }))
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 12);

  return res.json({
    stats: {
      totalUsers,
      totalRides,
      totalSavings: Number((totals.totalSavings || 0).toFixed(2)),
      totalCo2Saved: Number((totals.totalCo2Saved || 0).toFixed(1))
    },
    monthlyStats,
    recentActivities
  });
}

module.exports = { getAdminOverview };
