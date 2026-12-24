const Booking = require('../models/Booking');
const Ride = require('../models/Ride');

exports.createBooking = async (req, res, next) => {
  try {
    const { rideId, seats } = req.body;
    const ride = await Ride.findById(rideId);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (ride.status !== 'open') return res.status(400).json({ message: 'Ride is not open for booking' });
    if (ride.driver.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Driver cannot book own ride' });
    }
    const seatCount = Number(seats || 1);
    if (ride.seatsAvailable < seatCount) {
      return res.status(400).json({ message: 'Not enough seats available' });
    }
    const booking = await Booking.create({ ride: ride._id, passenger: req.user._id, seats: seatCount });
    ride.seatsAvailable -= seatCount;
    if (ride.seatsAvailable === 0) ride.status = 'full';
    await ride.save();
    res.status(201).json(booking);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'You already booked this ride' });
    next(err);
  }
};

exports.getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ passenger: req.user._id })
      .populate({ path: 'ride', populate: { path: 'driver', select: 'name email phone' } })
      .sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    next(err);
  }
};

exports.cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('ride');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.passenger.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (booking.status === 'cancelled') return res.json(booking);
    booking.status = 'cancelled';
    await booking.save();

    const ride = await Ride.findById(booking.ride._id);
    if (ride) {
      ride.seatsAvailable += booking.seats;
      if (ride.status === 'full') ride.status = 'open';
      await ride.save();
    }
    res.json(booking);
  } catch (err) {
    next(err);
  }
};
