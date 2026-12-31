const express = require('express');
const {
  bookRide,
  createRide,
  deleteRide,
  listMyBookings,
  listMyRides,
  listRides
} = require('../controllers/rideController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Public ride listing
router.get('/', listRides);

// Protected ride & booking routes
router.get('/mine', requireAuth, listMyRides);
router.get('/bookings', requireAuth, listMyBookings);
router.post('/', requireAuth, createRide);
router.post('/:id/book', requireAuth, bookRide);
router.delete('/:id', requireAuth, deleteRide);

module.exports = router;
