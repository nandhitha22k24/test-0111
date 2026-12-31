const express = require('express');
const {
  deleteRide,
  deleteUser,
  getAdminOverview,
  listAllRides,
  listUsers,
  updateRide,
  updateUser
} = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Protect all admin APIs with authentication + role-based access control (admin only)
router.use(requireAuth, requireRole('admin'));

router.get('/stats', getAdminOverview);

// Student account management & verification
router.get('/users', listUsers);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

// Ride monitoring & management
router.get('/rides', listAllRides);
router.patch('/rides/:id', updateRide);
router.delete('/rides/:id', deleteRide);

module.exports = router;
