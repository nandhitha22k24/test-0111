const express = require('express');
const { getAdminOverview } = require('../controllers/adminController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/stats', requireAuth, getAdminOverview);

module.exports = router;
