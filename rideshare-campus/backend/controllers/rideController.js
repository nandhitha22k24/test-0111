const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const { CO2_KG_PER_KM, ESTIMATED_SOLO_COST_PER_KM } = require('./dashboardController');

async function listRides(req, res) {
  const rides = await Ride.find({
    status: { $ne: 'cancelled' },
    departureAt: { $gte: new Date() }
  })
    .sort({ departureAt: 1 })
    .lean();

  res.json(rides);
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
  const costShare = req.body.costShare !== undefined && req.body.costShare !== ''
    ? Number(req.body.costShare)
    : 0;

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
  listMyRides,
  listMyBookings,
  createRide,
  bookRide,
  deleteRide
};
