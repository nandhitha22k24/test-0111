const express = require('express');
const { createRide, listRides } = require('../controllers/rideController');

const router = express.Router();

router.route('/').get(listRides).post(createRide);

module.exports = router;
