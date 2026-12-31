const crypto = require('crypto');
const Ride = require('../models/Ride');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const { CO2_KG_PER_KM, ESTIMATED_SOLO_COST_PER_KM } = require('./dashboardController');
const { createNotification } = require('./notificationController');
const { recordCredit, recordDebit } = require('./walletController');

const REGISTRATION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s-]{3,23}$/;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generateBookingCode() {
  return `RSC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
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
      const windowStart = new Date(
        Math.max(startOfDay.getTime(), requested.getTime() - 30 * 60 * 1000)
      );
      return { $gte: windowStart, $lte: endOfDay };
    }

    return { $gte: startOfDay, $lte: endOfDay };
  }

  return { $gte: new Date() };
}

function parseDepartureInput(body) {
  const travelDate = String(body.travelDate || '').trim();
  const departureTime = String(body.departureTime || '').trim();

  if (travelDate && departureTime) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
      throw new AppError('Travel date must be in YYYY-MM-DD format.', 400, 'INVALID_DATE');
    }
    if (!/^\d{2}:\d{2}$/.test(departureTime)) {
      throw new AppError('Departure time must be in HH:MM format.', 400, 'INVALID_TIME');
    }
    const [year, month, day] = travelDate.split('-').map(Number);
    const [hours, minutes] = departureTime.split(':').map(Number);
    const dt = new Date(year, month - 1, day, hours, minutes, 0, 0);
    if (Number.isNaN(dt.getTime())) {
      throw new AppError('Please provide a valid travel date and departure time.', 400, 'INVALID_DATE');
    }
    return { departureAt: dt, travelDate, departureTime };
  }

  if (body.departureAt) {
    const dt = new Date(body.departureAt);
    if (Number.isNaN(dt.getTime())) {
      throw new AppError('Please provide a valid departure date and time.', 400, 'INVALID_DATE');
    }
    const pad = (n) => String(n).padStart(2, '0');
    return {
      departureAt: dt,
      travelDate: `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`,
      departureTime: `${pad(dt.getHours())}:${pad(dt.getMinutes())}`
    };
  }

  throw new AppError('Travel date and departure time are required.', 400, 'INVALID_DATE');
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
  const seatsParam =
    req.query.seats !== undefined && req.query.seats !== '' ? Number(req.query.seats) : 1;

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
  const rides = await Ride.find({ driver: req.user._id }).sort({ departureAt: -1 }).lean();
  res.json(rides);
}

async function listMyBookings(req, res) {
  const bookings = await Booking.find({ passenger: req.user._id })
    .populate('ride')
    .sort({ createdAt: -1 })
    .lean();

  const tab = String(req.query.tab || '').toLowerCase();
  const now = new Date();

  const enriched = bookings.map((b) => {
    const dep = b.ride?.departureAt ? new Date(b.ride.departureAt) : null;
    const isPast = dep ? dep < now : false;
    let displayStatus = b.status;
    if (b.status === 'confirmed' && isPast) {
      displayStatus = 'completed';
    }
    return {
      ...b,
      displayStatus,
      isUpcoming: b.status === 'confirmed' && !isPast
    };
  });

  if (tab === 'upcoming') {
    return res.json(enriched.filter((b) => b.isUpcoming));
  }
  if (tab === 'completed') {
    return res.json(enriched.filter((b) => !b.isUpcoming));
  }

  return res.json(enriched);
}

async function cancelBooking(req, res) {
  const booking = await Booking.findOne({
    _id: req.params.id,
    passenger: req.user._id
  });

  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  if (booking.status === 'cancelled') {
    throw new AppError('This booking has already been cancelled.', 400, 'ALREADY_CANCELLED');
  }

  if (booking.status === 'completed') {
    throw new AppError('Completed bookings cannot be cancelled.', 400, 'BOOKING_COMPLETED');
  }

  booking.status = 'cancelled';
  await booking.save();

  // Restore seats atomically back to the ride in MongoDB.
  const updatedRide = await Ride.findByIdAndUpdate(
    booking.ride,
    { $inc: { seatsAvailable: booking.seatsBooked } },
    { new: true }
  );

  // Refund passenger wallet if payment was charged
  if (booking.totalCost > 0) {
    await recordCredit({
      userId: req.user._id,
      amount: booking.totalCost,
      type: 'refund',
      description: `Refund for cancelled booking ${booking.bookingCode}`,
      relatedRide: booking.ride,
      relatedBooking: booking._id
    });
  }

  await createNotification({
    userId: req.user._id,
    type: 'cancellation',
    title: `Booking ${booking.bookingCode} cancelled`,
    body: updatedRide
      ? `Your seat(s) on ${updatedRide.origin} → ${updatedRide.destination} have been cancelled.`
      : 'Your booking was cancelled.',
    link: '/my-bookings'
  });

  if (updatedRide?.driver) {
    await createNotification({
      userId: updatedRide.driver,
      type: 'cancellation',
      title: 'Passenger cancelled a seat',
      body: `${req.user.fullName} cancelled ${booking.seatsBooked} seat(s) on ${updatedRide.origin} → ${updatedRide.destination}.`,
      link: '/dashboard'
    });
  }

  return res.json({
    message: 'Booking cancelled and seats restored.',
    booking,
    remainingSeats: updatedRide ? updatedRide.seatsAvailable : null
  });
}

async function createRide(req, res) {
  const origin = String(req.body.origin || '').trim();
  const destination = String(req.body.destination || '').trim();
  const vehicleModel = String(req.body.vehicleModel || '').trim();
  const registrationNumber = String(req.body.registrationNumber || '').trim().toUpperCase();
  const seatsAvailable = Number(req.body.seatsAvailable);
  const distanceKm = req.body.distanceKm ? Number(req.body.distanceKm) : 8;
  const fuelSharingEnabled =
    req.body.fuelSharingEnabled !== undefined
      ? Boolean(req.body.fuelSharingEnabled)
      : true;
  const estimatedFuelCost =
    req.body.estimatedFuelCost !== undefined && req.body.estimatedFuelCost !== ''
      ? Number(req.body.estimatedFuelCost)
      : req.body.costShare !== undefined && req.body.costShare !== ''
        ? Number(req.body.costShare)
        : 0;

  if (!origin || origin.length < 2) {
    throw new AppError('Please enter a valid starting location.', 400, 'INVALID_ORIGIN');
  }
  if (!destination || destination.length < 2) {
    throw new AppError('Please enter a valid destination.', 400, 'INVALID_DESTINATION');
  }
  if (origin.toLowerCase() === destination.toLowerCase()) {
    throw new AppError('Starting location and destination must be different.', 400, 'SAME_ROUTE');
  }

  const { departureAt, travelDate, departureTime } = parseDepartureInput(req.body);
  if (departureAt.getTime() < Date.now() - 60 * 1000) {
    throw new AppError('Departure date and time must be in the future.', 400, 'PAST_DEPARTURE');
  }

  if (vehicleModel && (vehicleModel.length < 2 || vehicleModel.length > 80)) {
    throw new AppError('Car model must be between 2 and 80 characters.', 400, 'INVALID_VEHICLE');
  }
  if (registrationNumber && !REGISTRATION_PATTERN.test(registrationNumber)) {
    throw new AppError(
      'Registration details must be 4–24 characters using letters, numbers, spaces, or hyphens.',
      400,
      'INVALID_REGISTRATION'
    );
  }
  if (!Number.isInteger(seatsAvailable) || seatsAvailable < 1 || seatsAvailable > 8) {
    throw new AppError('Available seats must be a whole number between 1 and 8.', 400, 'INVALID_SEATS');
  }
  if (Number.isNaN(distanceKm) || distanceKm < 0.5 || distanceKm > 500) {
    throw new AppError('Distance must be between 0.5 km and 500 km.', 400, 'INVALID_DISTANCE');
  }
  if (Number.isNaN(estimatedFuelCost) || estimatedFuelCost < 0 || estimatedFuelCost > 5000) {
    throw new AppError('Estimated fuel cost must be between 0 and 5000.', 400, 'INVALID_FUEL_COST');
  }

  // Split fuel cost fairly across driver + available passenger seats when enabled.
  const costShare = fuelSharingEnabled
    ? Number((estimatedFuelCost / (seatsAvailable + 1)).toFixed(2))
    : 0;

  const ride = await Ride.create({
    origin,
    destination,
    travelDate,
    departureTime,
    departureAt,
    vehicleModel: vehicleModel || 'Campus Compact Sedan',
    registrationNumber,
    totalSeats: seatsAvailable,
    seatsAvailable,
    distanceKm,
    estimatedFuelCost,
    fuelSharingEnabled,
    costShare,
    driverName: req.user.fullName,
    driver: req.user._id
  });

  res.status(201).json({
    message: 'Your ride has been posted successfully!',
    ride
  });
}

async function bookRide(req, res) {
  if (!req.user.emailVerified) {
    throw new AppError(
      'Please verify your college email in Safety Center before booking a ride.',
      403,
      'VERIFICATION_REQUIRED'
    );
  }

  const seatsBooked = Number(req.body.seatsBooked || 1);
  if (!Number.isInteger(seatsBooked) || seatsBooked < 1 || seatsBooked > 8) {
    throw new AppError('Please choose a valid number of seats (1–8).', 400, 'INVALID_SEATS');
  }

  // First check existence and self-booking before atomic decrement.
  const existing = await Ride.findById(req.params.id).lean();
  if (!existing || existing.status === 'cancelled') {
    throw new AppError('Ride not found or no longer active.', 404, 'RIDE_NOT_FOUND');
  }

  if (existing.driver && existing.driver.toString() === req.user._id.toString()) {
    throw new AppError('You cannot book a seat on your own ride.', 400, 'SELF_BOOKING');
  }

  if (existing.seatsAvailable < seatsBooked) {
    throw new AppError(
      existing.seatsAvailable === 0
        ? 'This ride is fully booked. No seats remaining.'
        : `Only ${existing.seatsAvailable} seat${existing.seatsAvailable === 1 ? '' : 's'} left on this ride.`,
      409,
      'INSUFFICIENT_SEATS'
    );
  }

  // Atomic conditional decrement in MongoDB prevents race-condition overbooking.
  const updatedRide = await Ride.findOneAndUpdate(
    {
      _id: req.params.id,
      status: { $ne: 'cancelled' },
      seatsAvailable: { $gte: seatsBooked }
    },
    { $inc: { seatsAvailable: -seatsBooked } },
    { new: true }
  );

  if (!updatedRide) {
    throw new AppError(
      'Sorry, those seats were just booked by another student. Please choose fewer seats or another ride.',
      409,
      'INSUFFICIENT_SEATS'
    );
  }

  const distance = updatedRide.distanceKm || 8;
  const costPerSeat = updatedRide.fuelSharingEnabled === false ? 0 : Number(updatedRide.costShare || 0);
  const totalCost = Number((costPerSeat * seatsBooked).toFixed(2));
  const soloCost = distance * ESTIMATED_SOLO_COST_PER_KM;
  const perSeatSavings = Math.max(0.5, soloCost - costPerSeat);
  const amountSaved = Number((perSeatSavings * seatsBooked).toFixed(2));
  const co2SavedKg = Number((distance * CO2_KG_PER_KM * seatsBooked).toFixed(2));
  const bookingCode = generateBookingCode();

  let booking;
  try {
    booking = await Booking.create({
      bookingCode,
      ride: updatedRide._id,
      passenger: req.user._id,
      seatsBooked,
      costPerSeat,
      totalCost,
      amountSaved,
      co2SavedKg,
      status: 'confirmed'
    });

    if (totalCost > 0) {
      await recordDebit({
        userId: req.user._id,
        amount: totalCost,
        type: 'ride_payment',
        description: `Ride payment (${bookingCode}): ${updatedRide.origin} → ${updatedRide.destination}`,
        relatedRide: updatedRide._id,
        relatedBooking: booking._id
      });

      if (updatedRide.driver) {
        await recordCredit({
          userId: updatedRide.driver,
          amount: totalCost,
          type: 'fuel_contribution',
          description: `Fuel contribution from ${req.user.fullName} (${bookingCode})`,
          relatedRide: updatedRide._id,
          relatedBooking: booking._id
        });
      }
    }
  } catch (err) {
    // Roll back seat reservation if booking or wallet update fails.
    await Ride.findByIdAndUpdate(updatedRide._id, { $inc: { seatsAvailable: seatsBooked } });
    if (booking) {
      await Booking.findByIdAndDelete(booking._id).catch(() => {});
    }
    throw err;
  }

  // Send booking confirmation notifications to passenger and driver
  await createNotification({
    userId: req.user._id,
    type: 'booking',
    title: `Booking confirmed (${bookingCode})`,
    body: `${seatsBooked} seat(s) reserved on ${updatedRide.origin} → ${updatedRide.destination}.`,
    link: '/my-bookings'
  });

  if (updatedRide.driver) {
    await createNotification({
      userId: updatedRide.driver,
      type: 'booking',
      title: 'New seat booked on your ride',
      body: `${req.user.fullName} booked ${seatsBooked} seat(s) on ${updatedRide.origin} → ${updatedRide.destination}.`,
      link: '/dashboard'
    });
  }

  return res.status(201).json({
    message: `Booking confirmed! Code: ${bookingCode}`,
    booking,
    remainingSeats: updatedRide.seatsAvailable,
    confirmation: {
      bookingCode,
      rideId: updatedRide._id,
      origin: updatedRide.origin,
      destination: updatedRide.destination,
      departureAt: updatedRide.departureAt,
      driverName: updatedRide.driverName,
      vehicleModel: updatedRide.vehicleModel,
      registrationNumber: updatedRide.registrationNumber || 'Verified Campus Vehicle',
      seatsBooked,
      costPerSeat,
      totalCost,
      amountSaved,
      co2SavedKg,
      remainingSeats: updatedRide.seatsAvailable
    }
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
  cancelBooking,
  createRide,
  bookRide,
  deleteRide
};
