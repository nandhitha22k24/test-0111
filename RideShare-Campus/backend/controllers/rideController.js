const Ride = require('../models/Ride');

exports.createRide = async (req, res, next) => {
  try {
    const { origin, destination, departureTime, seatsAvailable, price, notes } = req.body;
    if (!origin || !destination || !departureTime || !seatsAvailable || price === undefined) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    const ride = await Ride.create({
      driver: req.user._id,
      origin,
      destination,
      departureTime,
      seatsAvailable,
      price,
      notes,
    });
    res.status(201).json(ride);
  } catch (err) {
    next(err);
  }
};

exports.getRides = async (req, res, next) => {
  try {
    const { origin, destination, date } = req.query;
    const filter = { status: 'open' };
    if (origin) filter.origin = new RegExp(origin, 'i');
    if (destination) filter.destination = new RegExp(destination, 'i');
    if (date) {
      const start = new Date(date);
      const end = new Date(date);
      end.setDate(end.getDate() + 1);
      filter.departureTime = { $gte: start, $lt: end };
    }
    const rides = await Ride.find(filter)
      .populate('driver', 'name email phone')
      .sort({ departureTime: 1 });
    res.json(rides);
  } catch (err) {
    next(err);
  }
};

exports.getRideById = async (req, res, next) => {
  try {
    const ride = await Ride.findById(req.params.id).populate('driver', 'name email phone');
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    res.json(ride);
  } catch (err) {
    next(err);
  }
};

exports.getMyRides = async (req, res, next) => {
  try {
    const rides = await Ride.find({ driver: req.user._id }).sort({ createdAt: -1 });
    res.json(rides);
  } catch (err) {
    next(err);
  }
};

exports.updateRide = async (req, res, next) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (ride.driver.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const allowed = ['origin', 'destination', 'departureTime', 'seatsAvailable', 'price', 'notes', 'status'];
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) ride[key] = req.body[key];
    });
    await ride.save();
    res.json(ride);
  } catch (err) {
    next(err);
  }
};

exports.deleteRide = async (req, res, next) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (ride.driver.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await ride.deleteOne();
    res.json({ message: 'Ride deleted' });
  } catch (err) {
    next(err);
  }
};
