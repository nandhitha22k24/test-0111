const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function isAllowedCollegeEmail(email) {
  if (!EMAIL_PATTERN.test(email)) {
    return false;
  }
  if (config.allowedEmailDomains.length === 0) {
    return true;
  }
  const domain = email.split('@')[1]?.toLowerCase() || '';
  return config.allowedEmailDomains.some(
    (allowed) => domain === allowed || domain.endsWith(`.${allowed}`)
  );
}

function formatDomainHint() {
  if (config.allowedEmailDomains.length === 0) {
    return 'Please enter a valid college email address.';
  }
  return `Please use an approved college email domain (${config.allowedEmailDomains.join(', ')}).`;
}

async function register(req, res) {
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const department = String(req.body.department || '').trim();

  if (fullName.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
  }

  if (!isAllowedCollegeEmail(email)) {
    return res.status(400).json({ error: formatDomainHint() });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ error: 'An account with this college email already exists. Please log in.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    department: department || 'Campus Member',
    authProvider: 'local',
    lastLoginAt: new Date()
  });

  const token = signToken(user);
  return res.status(201).json({
    message: 'Account created successfully.',
    token,
    user: user.toJSON()
  });
}

async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !isAllowedCollegeEmail(email)) {
    return res.status(400).json({ error: formatDomainHint() });
  }

  if (!password) {
    return res.status(400).json({ error: 'Please enter your password.' });
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    return res.status(401).json({ error: 'Invalid college email or password.' });
  }

  if (user.authProvider === 'google' && !user.passwordHash) {
    return res.status(401).json({
      error: 'This account uses Google Sign-In. Please click "Continue with Google".'
    });
  }

  const matches = await bcrypt.compare(password, user.passwordHash || '');
  if (!matches) {
    return res.status(401).json({ error: 'Invalid college email or password.' });
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  return res.json({
    message: 'Login successful.',
    token,
    user: user.toJSON()
  });
}

async function googleAuth(req, res) {
  const credential = req.body.credential;

  if (!config.googleClientId) {
    return res.status(501).json({
      error: 'Google Sign-In is ready to activate. Set GOOGLE_CLIENT_ID in your .env file to enable live Google OAuth.'
    });
  }

  if (!credential) {
    return res.status(400).json({ error: 'Missing Google sign-in credential.' });
  }

  // Verify Google ID token using Google's tokeninfo endpoint when configured.
  const verifyRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  );
  if (!verifyRes.ok) {
    return res.status(401).json({ error: 'Could not verify Google account token.' });
  }

  const profile = await verifyRes.json();
  if (profile.aud !== config.googleClientId || profile.email_verified !== 'true') {
    return res.status(401).json({ error: 'Google account verification failed.' });
  }

  const email = String(profile.email || '').trim().toLowerCase();
  if (!isAllowedCollegeEmail(email)) {
    return res.status(403).json({ error: formatDomainHint() });
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      fullName: profile.name || email.split('@')[0],
      email,
      authProvider: 'google',
      googleId: profile.sub,
      department: 'Campus Member',
      lastLoginAt: new Date()
    });
  } else {
    user.lastLoginAt = new Date();
    if (!user.googleId) {
      user.googleId = profile.sub;
    }
    await user.save();
  }

  const token = signToken(user);
  return res.json({
    message: 'Signed in with Google.',
    token,
    user: user.toJSON()
  });
}

async function getMe(req, res) {
  return res.json({ user: req.user.toJSON() });
}

async function getAuthConfig(req, res) {
  return res.json({
    googleEnabled: Boolean(config.googleClientId),
    googleClientId: config.googleClientId || null,
    allowedEmailDomains: config.allowedEmailDomains
  });
}

function logout(req, res) {
  return res.json({ message: 'Logged out successfully.' });
}

module.exports = {
  register,
  login,
  googleAuth,
  getMe,
  getAuthConfig,
  logout
};
