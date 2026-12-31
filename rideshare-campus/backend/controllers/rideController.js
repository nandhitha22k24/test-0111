const Ride = require('../models/Ride');
const AppError = require('../utils/AppError');

async function listRides(req, res) {
  const rides = await Ride.find({ departureAt: { $gte: new Date() } })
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

async function createRide(req, res) {
  const origin = String(req.body.origin || '').trim();
  const destination = String(req.body.destination || '').trim();
  const departureAt = new Date(req.body.departureAt);
  const seatsAvailable = Number(req.body.seatsAvailable);

  if (!origin || !destination) {
    throw new AppError('Starting point and destination are required.', 400, 'INVALID_ROUTE');
  }
  if (Number.isNaN(departureAt.getTime())) {
    throw new AppError('Please provide a valid departure date and time.', 400, 'INVALID_DATE');
  }
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 1 || seatsAvailable > 8) {
    throw new AppError('Available seats must be a whole number between 1 and 8.', 400, 'INVALID_SEATS');
  }

  const ride = await Ride.create({
    origin,
    destination,
    departureAt,
    seatsAvailable,
    costShare: req.body.costShare ? Number(req.body.costShare) : 0,
    driverName: req.user.fullName,
    driver: req.user._id
  });

  res.status(201).json(ride);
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

module.exports = { listRides, listMyRides, createRide, deleteRide };
