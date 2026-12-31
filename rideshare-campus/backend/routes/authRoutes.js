const express = require('express');
const {
  register,
  login,
  googleAuth,
  getMe,
  getAuthConfig,
  logout
} = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/config', getAuthConfig);
router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);
router.post('/logout', logout);
router.get('/me', requireAuth, getMe);

module.exports = router;
