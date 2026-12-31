const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const { CO2_KG_PER_KM, ESTIMATED_SOLO_COST_PER_KM } = require('./dashboardController');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDateRange(dateStr, timeStr) {
  if (!dateStr && !timeStr) {
    return { $gte: new Date() };
  }

  if (dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new AppError('Travel Date must be in YYYY-MM-DD format.', 400, 'INVALID_DATE');
    }

    const [year, month, day] = dateStr.split('-').map(Number);
    const startOfDay = new Date(year, month - 1, day, 0, 0, 0, 0);
    const endOfDay = new Date(year, month - 1, day, 23, 59, 59, 999);

    if (Number.isNaN(startOfDay.getTime())) {
      throw new AppError('Please select a valid Travel Date.', 400, 'INVALID_DATE');
    }

    if (timeStr) {
      if (!/^\d{2}:\d{2}$/.test(timeStr)) {
        throw new AppError('Travel Time must be in HH:MM format.', 400, 'INVALID_TIME');
      }
      const [hours, minutes] = timeStr.split(':').map(Number);
      const requested = new Date(year, month - 1, day, hours, minutes, 0, 0);
      // Match rides departing within 30 min prior up to end of the selected day
      const windowStart = new Date(Math.max(startOfDay.getTime(), requested.getTime() - 30 * 60 * 1000));
      return { $gte: windowStart, $lte: endOfDay };
    }

    return { $gte: startOfDay, $lte: endOfDay };
  }

  return { $gte: new Date() };
}

async function listRides(req, res) {
  const rides = await Ride.find({
    status: { $ne: 'cancelled' },
    departureAt: { $gte: new Date() },
    seatsAvailable: { $gte: 1 }
  })
    .sort({ departureAt: 1 })
    .lean();

  res.json(rides);
}

async function searchRides(req, res) {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  const date = String(req.query.date || '').trim();
  const time = String(req.query.time || '').trim();
  const seatsParam = req.query.seats !== undefined && req.query.seats !== ''
    ? Number(req.query.seats)
    : 1;

  if (!Number.isInteger(seatsParam) || seatsParam < 1 || seatsParam > 8) {
    throw new AppError('Requested seats must be a whole number between 1 and 8.', 400, 'INVALID_SEATS');
  }

  const filter = {
    status: { $ne: 'cancelled' },
    seatsAvailable: { $gte: seatsParam },
    departureAt: buildDateRange(date, time)
  };

  if (from) {
    filter.origin = { $regex: escapeRegex(from), $options: 'i' };
  }
  if (to) {
    filter.destination = { $regex: escapeRegex(to), $options: 'i' };
  }

  const rides = await Ride.find(filter).sort({ departureAt: 1 }).lean();

  return res.json({
    count: rides.length,
    filters: {
      from: from || null,
      to: to || null,
      date: date || null,
      time: time || null,
      seats: seatsParam
    },
    rides
  });
}

async function listMyRides(req, res) {
  const rides = await Ride.find({ driver: req.user._id })
    .sort({ departureAt: -1 })
    .lean();

  res.json(rides);
}

async function listMyBookings(req, res) {
  const bookings = await Booking.find({ passenger: req.user._id })
    .populate('ride')
    .sort({ createdAt: -1 })
    .lean();

  res.json(bookings);
}

async function createRide(req, res) {
  const origin = String(req.body.origin || '').trim();
  const destination = String(req.body.destination || '').trim();
  const departureAt = new Date(req.body.departureAt);
  const seatsAvailable = Number(req.body.seatsAvailable);
  const distanceKm = req.body.distanceKm ? Number(req.body.distanceKm) : 8;
  const costShare =
    req.body.costShare !== undefined && req.body.costShare !== ''
      ? Number(req.body.costShare)
      : 0;
  const vehicleModel = String(req.body.vehicleModel || '').trim();

  if (!origin || !destination) {
    throw new AppError('Starting point and destination are required.', 400, 'INVALID_ROUTE');
  }
  if (Number.isNaN(departureAt.getTime())) {
    throw new AppError('Please provide a valid departure date and time.', 400, 'INVALID_DATE');
  }
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 1 || seatsAvailable > 8) {
    throw new AppError('Available seats must be a whole number between 1 and 8.', 400, 'INVALID_SEATS');
  }
  if (Number.isNaN(distanceKm) || distanceKm < 0.5 || distanceKm > 500) {
    throw new AppError('Distance must be between 0.5 km and 500 km.', 400, 'INVALID_DISTANCE');
  }
  if (Number.isNaN(costShare) || costShare < 0 || costShare > 500) {
    throw new AppError('Cost share must be between 0 and 500.', 400, 'INVALID_COST');
  }

  const ride = await Ride.create({
    origin,
    destination,
    departureAt,
    seatsAvailable,
    distanceKm,
    costShare,
    vehicleModel: vehicleModel || 'Campus Compact Sedan',
    driverName: req.user.fullName,
    driver: req.user._id
  });

  res.status(201).json(ride);
}

async function bookRide(req, res) {
  const seatsBooked = Number(req.body.seatsBooked || 1);
  if (!Number.isInteger(seatsBooked) || seatsBooked < 1 || seatsBooked > 6) {
    throw new AppError('Seats to book must be between 1 and 6.', 400, 'INVALID_SEATS');
  }

  const ride = await Ride.findById(req.params.id);
  if (!ride || ride.status === 'cancelled') {
    throw new AppError('Ride not found or no longer active.', 404, 'RIDE_NOT_FOUND');
  }

  if (ride.driver && ride.driver.toString() === req.user._id.toString()) {
    throw new AppError('You cannot book a seat on your own ride.', 400, 'SELF_BOOKING');
  }

  if (ride.seatsAvailable < seatsBooked) {
    throw new AppError(
      `Only ${ride.seatsAvailable} seat${ride.seatsAvailable === 1 ? '' : 's'} left on this ride.`,
      409,
      'INSUFFICIENT_SEATS'
    );
  }

  const distance = ride.distanceKm || 8;
  const soloCost = distance * ESTIMATED_SOLO_COST_PER_KM;
  const perSeatSavings = Math.max(1, soloCost - (ride.costShare || 0));
  const amountSaved = Number((perSeatSavings * seatsBooked).toFixed(2));
  const co2SavedKg = Number((distance * CO2_KG_PER_KM * seatsBooked).toFixed(2));

  ride.seatsAvailable -= seatsBooked;
  await ride.save();

  const booking = await Booking.create({
    ride: ride._id,
    passenger: req.user._id,
    seatsBooked,
    amountSaved,
    co2SavedKg,
    status: 'confirmed'
  });

  res.status(201).json({
    message: 'Seat booked successfully!',
    booking,
    remainingSeats: ride.seatsAvailable
  });
}

async function deleteRide(req, res) {
  const ride = await Ride.findById(req.params.id);
  if (!ride) {
    throw new AppError('Ride not found.', 404, 'RIDE_NOT_FOUND');
  }

  const isOwner = ride.driver && ride.driver.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError('You can only delete rides that you posted.', 403, 'FORBIDDEN');
  }

  await ride.deleteOne();
  res.json({ message: 'Ride removed successfully.' });
}

module.exports = {
  listRides,
  searchRides,
  listMyRides,
  listMyBookings,
  createRide,
  bookRide,
  deleteRide
};
