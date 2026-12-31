const express = require('express');
const {
  register,
  login,
  googleAuth,
  logout,
  logoutAll,
  refreshSession,
  getSessions,
  changePassword,
  getMe,
  getAuthConfig,
  requestVerification,
  confirmVerification,
  updateProfile
} = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/security');

const router = express.Router();

const authAttemptLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.'
});

// Public auth routes
router.get('/config', getAuthConfig);
router.post('/register', authAttemptLimiter, register);
router.post('/login', authAttemptLimiter, login);
router.post('/google', authAttemptLimiter, googleAuth);
router.post('/logout', logout);

// Protected auth & session management routes
router.get('/me', requireAuth, getMe);
router.get('/sessions', requireAuth, getSessions);
router.post('/refresh', requireAuth, refreshSession);
router.post('/logout-all', requireAuth, logoutAll);
router.put('/profile', requireAuth, updateProfile);
router.put('/password', requireAuth, changePassword);
router.post('/verify/request', requireAuth, requestVerification);
router.post('/verify/confirm', requireAuth, confirmVerification);

module.exports = router;
