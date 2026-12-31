const User = require('../models/User');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getAdminOverview(req, res) {
  const [
    totalUsers,
    verifiedUsers,
    totalRides,
    activeRides,
    bookingTotals,
    monthlyRidesAgg,
    recentUsers,
    recentRides,
    recentBookings,
    recentReviews
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ emailVerified: true }),
    Ride.countDocuments({}),
    Ride.countDocuments({ status: 'active' }),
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
      verifiedUsers,
      totalRides,
      activeRides,
      totalSavings: Number((totals.totalSavings || 0).toFixed(2)),
      totalCo2Saved: Number((totals.totalCo2Saved || 0).toFixed(1))
    },
    monthlyStats,
    recentActivities
  });
}

async function listUsers(req, res) {
  const search = String(req.query.search || '').trim();
  const filter = {};

  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ fullName: rx }, { email: rx }, { studentId: rx }, { department: rx }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return res.json({
    count: users.length,
    users: users.map((u) => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
      studentId: u.studentId || '—',
      department: u.department || 'Student',
      role: u.role || 'student',
      isActive: u.isActive !== false,
      emailVerified: Boolean(u.emailVerified),
      createdAt: u.createdAt
    }))
  });
}

async function updateUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('Student account not found.', 404, 'USER_NOT_FOUND');
  }

  if (req.body.role !== undefined) {
    if (!['student', 'faculty', 'admin'].includes(req.body.role)) {
      throw new AppError('Invalid role specified.', 400, 'INVALID_ROLE');
    }
    user.role = req.body.role;
  }

  if (req.body.isActive !== undefined) {
    user.isActive = Boolean(req.body.isActive);
  }

  if (req.body.emailVerified !== undefined) {
    user.emailVerified = Boolean(req.body.emailVerified);
    user.verifiedAt = user.emailVerified ? user.verifiedAt || new Date() : null;
  }

  if (req.body.department !== undefined) {
    user.department = String(req.body.department).trim().slice(0, 80);
  }

  await user.save();
  return res.json({ message: 'User account updated.', user: user.toJSON() });
}

async function deleteUser(req, res) {
  if (req.params.id === req.user._id.toString()) {
    throw new AppError('You cannot delete your own admin account.', 400, 'SELF_DELETE');
  }

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) {
    throw new AppError('Student account not found.', 404, 'USER_NOT_FOUND');
  }

  return res.json({ message: 'Student account removed successfully.' });
}

async function listAllRides(req, res) {
  const search = String(req.query.search || '').trim();
  const filter = {};

  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ origin: rx }, { destination: rx }, { driverName: rx }, { registrationNumber: rx }];
  }

  const rides = await Ride.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return res.json({ count: rides.length, rides });
}

async function updateRide(req, res) {
  const ride = await Ride.findById(req.params.id);
  if (!ride) {
    throw new AppError('Ride not found.', 404, 'RIDE_NOT_FOUND');
  }

  if (req.body.status !== undefined) {
    if (!['active', 'completed', 'cancelled'].includes(req.body.status)) {
      throw new AppError('Invalid ride status.', 400, 'INVALID_STATUS');
    }
    ride.status = req.body.status;
  }

  if (req.body.seatsAvailable !== undefined) {
    const seats = Number(req.body.seatsAvailable);
    if (!Number.isInteger(seats) || seats < 0 || seats > 8) {
      throw new AppError('Seats available must be between 0 and 8.', 400, 'INVALID_SEATS');
    }
    ride.seatsAvailable = seats;
  }

  await ride.save();
  return res.json({ message: 'Ride updated successfully.', ride });
}

async function deleteRide(req, res) {
  const ride = await Ride.findByIdAndDelete(req.params.id);
  if (!ride) {
    throw new AppError('Ride not found.', 404, 'RIDE_NOT_FOUND');
  }

  return res.json({ message: 'Ride removed successfully.' });
}

module.exports = {
  getAdminOverview,
  listUsers,
  updateUser,
  deleteUser,
  listAllRides,
  updateRide,
  deleteRide
};
