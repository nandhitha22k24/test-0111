const express = require('express');
const { createRide, listRides } = require('../controllers/rideController');
const { optionalAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/').get(listRides).post(optionalAuth, createRide);

module.exports = router;
