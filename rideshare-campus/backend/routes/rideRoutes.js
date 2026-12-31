const express = require('express');
const { createRide, deleteRide, listMyRides, listRides } = require('../controllers/rideController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Public ride listing
router.get('/', listRides);

// Protected ride routes
router.get('/mine', requireAuth, listMyRides);
router.post('/', requireAuth, createRide);
router.delete('/:id', requireAuth, deleteRide);

module.exports = router;
