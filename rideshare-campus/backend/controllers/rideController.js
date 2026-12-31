const Ride = require('../models/Ride');

async function listRides(req, res) {
  const rides = await Ride.find({ departureAt: { $gte: new Date() } })
    .sort({ departureAt: 1 })
    .lean();

  res.json(rides);
}

async function createRide(req, res) {
  const ride = await Ride.create({
    origin: req.body.origin,
    destination: req.body.destination,
    departureAt: req.body.departureAt,
    seatsAvailable: req.body.seatsAvailable
  });

  res.status(201).json(ride);
}

module.exports = { listRides, createRide };
