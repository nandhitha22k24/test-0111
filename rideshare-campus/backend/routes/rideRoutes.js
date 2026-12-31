const express = require('express');
const {
  bookRide,
  cancelBooking,
  createRide,
  deleteRide,
  listMyBookings,
  listMyRides,
  listRides,
  searchRides
} = require('../controllers/rideController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Public ride listing & search
router.get('/', listRides);
router.get('/search', searchRides);

// Protected ride & booking routes
router.get('/mine', requireAuth, listMyRides);
router.get('/bookings', requireAuth, listMyBookings);
router.patch('/bookings/:id/cancel', requireAuth, cancelBooking);
router.post('/', requireAuth, createRide);
router.post('/:id/book', requireAuth, bookRide);
router.delete('/:id', requireAuth, deleteRide);

module.exports = router;
