const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');

const FULL_NAME_PATTERN = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/-]{3,23}$/;
const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      studentId: user.studentId || undefined,
      role: user.role
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function getEmailDomain(email) {
  const parts = String(email || '').trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

function isAllowedCollegeEmail(email) {
  if (!EMAIL_PATTERN.test(email)) {
    return false;
  }
  const domain = getEmailDomain(email);
  if (!domain) {
    return false;
  }
  if (config.allowedEmailDomains.length === 0) {
    return true;
  }
  return config.allowedEmailDomains.some((allowed) => {
    const clean = allowed.toLowerCase().replace(/^\.+/, '');
    // Match exact domain (e.g., college.edu) or valid subdomain (e.g., cs.college.edu / mit.edu / iitb.ac.in)
    return domain === clean || domain.endsWith(`.${clean}`);
  });
}

function formatDomainHint() {
  const genericSuffixes = new Set(['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au']);
  const labels = config.allowedEmailDomains.map((d) =>
    genericSuffixes.has(d) || !d.includes('.') ? `.${d}` : d
  );
  return `Only authorized college email domains are allowed (${labels.join(', ')}).`;
}

async function register(req, res) {
  const fullName = String(req.body.fullName || '').trim().replace(/\s+/g, ' ');
  const email = String(req.body.email || '').trim().toLowerCase();
  const studentId = String(req.body.studentId || '').trim().toUpperCase();
  const password = String(req.body.password || '');
  const confirmPassword =
    req.body.confirmPassword !== undefined ? String(req.body.confirmPassword) : password;
  const department = String(req.body.department || '').trim();

  if (fullName.length < 2 || fullName.length > 80 || !FULL_NAME_PATTERN.test(fullName)) {
    return res.status(400).json({
      error: 'Please enter a valid full name (2–80 characters, letters only).'
    });
  }

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid College Email address.' });
  }

  if (!isAllowedCollegeEmail(email)) {
    return res.status(403).json({ error: formatDomainHint() });
  }

  if (!STUDENT_ID_PATTERN.test(studentId)) {
    return res.status(400).json({
      error: 'Student ID must be 4–24 characters using letters, numbers, hyphens (-), or slashes (/).'
    });
  }

  if (!STRONG_PASSWORD_PATTERN.test(password)) {
    return res.status(400).json({
      error:
        'Password must be 8–72 characters and include uppercase, lowercase, a number, and a special character.'
    });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
  }

  const [existingEmail, existingStudentId] = await Promise.all([
    User.findOne({ email }).lean(),
    User.findOne({ studentId }).lean()
  ]);

  if (existingEmail) {
    return res.status(409).json({
      error: 'An account with this college email already exists. Please log in.'
    });
  }

  if (existingStudentId) {
    return res.status(409).json({
      error: 'This Student ID is already registered. Please log in or verify your ID.'
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName,
    email,
    emailDomain: getEmailDomain(email),
    studentId,
    passwordHash,
    department: department || 'Student',
    role: 'student',
    authProvider: 'local',
    lastLoginAt: new Date()
  });

  const token = signToken(user);
  return res.status(201).json({
    message: 'Student registration successful.',
    token,
    user: user.toJSON()
  });
}

async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid college email address.' });
  }

  if (!isAllowedCollegeEmail(email)) {
    return res.status(403).json({ error: formatDomainHint() });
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
      error:
        'Google Sign-In is ready to activate. Set GOOGLE_CLIENT_ID in your .env file to enable live Google OAuth.'
    });
  }

  if (!credential) {
    return res.status(400).json({ error: 'Missing Google sign-in credential.' });
  }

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
      emailDomain: getEmailDomain(email),
      authProvider: 'google',
      googleId: profile.sub,
      department: 'Campus Member',
      role: 'student',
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
