const Ride = require('../models/Ride');
const User = require('../models/User');
const Booking = require('../models/Booking');

const CO2_KG_PER_KM = 0.21;
const ESTIMATED_SOLO_COST_PER_KM = 0.45;

function formatCollegeName(domain = '') {
  if (!domain) return 'Verified Campus';
  const base = domain.split('.')[0] || domain;
  if (base.length <= 4) {
    return base.toUpperCase();
  }
  return base
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

async function getDashboardStats(req, res) {
  const now = new Date();

  const [
    activeRides,
    campusUsers,
    bookingTotals,
    ridesPosted,
    myBookingsCount,
    recentRides
  ] = await Promise.all([
    Ride.countDocuments({
      status: { $ne: 'cancelled' },
      departureAt: { $gte: now },
      seatsAvailable: { $gt: 0 }
    }),
    User.countDocuments({ isActive: { $ne: false } }),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'completed'] } } },
      {
        $group: {
          _id: null,
          totalCo2Saved: { $sum: '$co2SavedKg' },
          totalSavings: { $sum: '$amountSaved' },
          totalBookings: { $sum: 1 }
        }
      }
    ]),
    Ride.countDocuments({ driver: req.user._id }),
    Booking.countDocuments({ passenger: req.user._id, status: { $ne: 'cancelled' } }),
    Ride.find({ status: { $ne: 'cancelled' }, departureAt: { $gte: now } })
      .sort({ departureAt: 1 })
      .limit(5)
      .lean()
  ]);

  const agg = bookingTotals[0] || {
    totalCo2Saved: 0,
    totalSavings: 0,
    totalBookings: 0
  };

  const co2SavedKg = Number((agg.totalCo2Saved || 0).toFixed(1));
  const totalSavings = Number((agg.totalSavings || 0).toFixed(2));
  const emailDomain =
    req.user.emailDomain || (req.user.email ? req.user.email.split('@')[1] : '') || '';

  return res.json({
    stats: {
      activeRides,
      co2SavedKg,
      totalSavings,
      campusUsers,
      totalBookings: agg.totalBookings || 0
    },
    myActivity: {
      ridesPosted,
      activeBookings: myBookingsCount
    },
    college: {
      name: formatCollegeName(emailDomain),
      domain: emailDomain || 'campus.edu',
      department: req.user.department || 'Student',
      studentId: req.user.studentId || null,
      role: req.user.role || 'student'
    },
    rates: {
      co2KgPerKm: CO2_KG_PER_KM,
      estimatedSoloCostPerKm: ESTIMATED_SOLO_COST_PER_KM
    },
    recentRides,
    updatedAt: new Date().toISOString()
  });
}

module.exports = { getDashboardStats, CO2_KG_PER_KM, ESTIMATED_SOLO_COST_PER_KM };
