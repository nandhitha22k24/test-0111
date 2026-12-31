const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const { COOKIE_NAME, getCookieOptions } = require('../middleware/security');
const { extractToken } = require('../middleware/authMiddleware');

const FULL_NAME_PATTERN = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/-]{3,23}$/;
const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;
const BCRYPT_SALT_ROUNDS = 12;

function getEmailDomain(email) {
  const parts = String(email || '').trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

function isAllowedCollegeEmail(email) {
  if (!EMAIL_PATTERN.test(email)) return false;
  const domain = getEmailDomain(email);
  if (!domain) return false;
  if (config.allowedEmailDomains.length === 0) return true;

  return config.allowedEmailDomains.some((allowed) => {
    const clean = allowed.toLowerCase().replace(/^\.+/, '');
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

async function createSessionAndToken(user, req, res) {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + config.jwtMaxAgeMs);

  const session = await Session.create({
    jti,
    user: user._id,
    userAgent: String(req.headers['user-agent'] || 'Unknown device').slice(0, 300),
    ipAddress: String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64),
    expiresAt
  });

  const token = jwt.sign(
    {
      sub: user._id.toString(),
      jti,
      email: user.email,
      studentId: user.studentId || undefined,
      role: user.role
    },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpiresIn }
  );

  res.cookie(COOKIE_NAME, token, getCookieOptions(config.jwtMaxAgeMs, config.isProduction));
  return { token, session, expiresAt };
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/'
  });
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
    throw new AppError(
      'Please enter a valid full name (2–80 characters, letters only).',
      400,
      'INVALID_FULL_NAME'
    );
  }

  if (!EMAIL_PATTERN.test(email)) {
    throw new AppError('Please enter a valid College Email address.', 400, 'INVALID_EMAIL');
  }

  if (!isAllowedCollegeEmail(email)) {
    throw new AppError(formatDomainHint(), 403, 'UNAUTHORIZED_DOMAIN');
  }

  if (!STUDENT_ID_PATTERN.test(studentId)) {
    throw new AppError(
      'Student ID must be 4–24 characters using letters, numbers, hyphens (-), or slashes (/).',
      400,
      'INVALID_STUDENT_ID'
    );
  }

  if (!STRONG_PASSWORD_PATTERN.test(password)) {
    throw new AppError(
      'Password must be 8–72 characters and include uppercase, lowercase, a number, and a special character.',
      400,
      'WEAK_PASSWORD'
    );
  }

  if (password !== confirmPassword) {
    throw new AppError('Password and Confirm Password do not match.', 400, 'PASSWORD_MISMATCH');
  }

  const [existingEmail, existingStudentId] = await Promise.all([
    User.findOne({ email }).lean(),
    User.findOne({ studentId }).lean()
  ]);

  if (existingEmail) {
    throw new AppError(
      'An account with this college email already exists. Please log in.',
      409,
      'DUPLICATE_EMAIL'
    );
  }

  if (existingStudentId) {
    throw new AppError(
      'This Student ID is already registered. Please log in or verify your ID.',
      409,
      'DUPLICATE_STUDENT_ID'
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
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

  const { token, expiresAt } = await createSessionAndToken(user, req, res);
  return res.status(201).json({
    message: 'Student registration successful.',
    token,
    expiresAt,
    user: user.toJSON()
  });
}

async function login(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!EMAIL_PATTERN.test(email)) {
    throw new AppError('Please enter a valid college email address.', 400, 'INVALID_EMAIL');
  }

  if (!isAllowedCollegeEmail(email)) {
    throw new AppError(formatDomainHint(), 403, 'UNAUTHORIZED_DOMAIN');
  }

  if (!password) {
    throw new AppError('Please enter your password.', 400, 'PASSWORD_REQUIRED');
  }

  const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +lockUntil');
  if (!user || user.isActive === false) {
    throw new AppError('Invalid college email or password.', 401, 'INVALID_CREDENTIALS');
  }

  // Enforce brute-force lockout if active
  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const minutesLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    throw new AppError(
      `Account temporarily locked due to repeated failed attempts. Try again in ${minutesLeft} minute${minutesLeft === 1 ? '' : 's'}.`,
      423,
      'ACCOUNT_LOCKED'
    );
  }

  if (user.authProvider === 'google' && !user.passwordHash) {
    throw new AppError(
      'This account uses Google Sign-In. Please click "Continue with Google".',
      401,
      'USE_GOOGLE_AUTH'
    );
  }

  const matches = await bcrypt.compare(password, user.passwordHash || '');
  if (!matches) {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    user.failedLoginAttempts = attempts;
    if (attempts >= config.maxFailedLoginAttempts) {
      user.lockUntil = new Date(Date.now() + config.accountLockMinutes * 60 * 1000);
      await user.save();
      throw new AppError(
        `Too many failed login attempts. Your account is locked for ${config.accountLockMinutes} minutes.`,
        423,
        'ACCOUNT_LOCKED'
      );
    }
    await user.save();
    throw new AppError('Invalid college email or password.', 401, 'INVALID_CREDENTIALS');
  }

  // Reset lockout counters on success
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const { token, expiresAt } = await createSessionAndToken(user, req, res);
  return res.json({
    message: 'Login successful.',
    token,
    expiresAt,
    user: user.toJSON()
  });
}

async function googleAuth(req, res) {
  const credential = req.body.credential;

  if (!config.googleClientId) {
    throw new AppError(
      'Google Sign-In is ready to activate. Set GOOGLE_CLIENT_ID in your .env file to enable live Google OAuth.',
      501,
      'GOOGLE_NOT_CONFIGURED'
    );
  }

  if (!credential) {
    throw new AppError('Missing Google sign-in credential.', 400, 'MISSING_CREDENTIAL');
  }

  const verifyRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  );
  if (!verifyRes.ok) {
    throw new AppError('Could not verify Google account token.', 401, 'GOOGLE_VERIFY_FAILED');
  }

  const profile = await verifyRes.json();
  if (profile.aud !== config.googleClientId || profile.email_verified !== 'true') {
    throw new AppError('Google account verification failed.', 401, 'GOOGLE_VERIFY_FAILED');
  }

  const email = String(profile.email || '').trim().toLowerCase();
  if (!isAllowedCollegeEmail(email)) {
    throw new AppError(formatDomainHint(), 403, 'UNAUTHORIZED_DOMAIN');
  }

  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      fullName: profile.name || email.split('@')[0],
      email,
      emailDomain: getEmailDomain(email),
      authProvider: 'google',
      googleId: profile.sub,
      department: 'Student',
      role: 'student',
      lastLoginAt: new Date()
    });
  } else {
    if (user.isActive === false) {
      throw new AppError('This account has been deactivated.', 403, 'ACCOUNT_INACTIVE');
    }
    user.lastLoginAt = new Date();
    if (!user.googleId) {
      user.googleId = profile.sub;
    }
    await user.save();
  }

  const { token, expiresAt } = await createSessionAndToken(user, req, res);
  return res.json({
    message: 'Signed in with Google.',
    token,
    expiresAt,
    user: user.toJSON()
  });
}

async function logout(req, res) {
  try {
    const token = extractToken(req);
    if (token) {
      const payload = jwt.verify(token, config.jwtSecret, {
        algorithms: ['HS256'],
        ignoreExpiration: true
      });
      if (payload?.jti) {
        await Session.updateOne(
          { jti: payload.jti, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
      }
    }
  } catch {
    // Still clear cookie even if token is malformed/expired.
  }

  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
}

async function logoutAll(req, res) {
  await Session.updateMany(
    { user: req.user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  clearAuthCookie(res);
  return res.json({ message: 'Signed out from all devices successfully.' });
}

async function refreshSession(req, res) {
  // Revoke previous token/session (rotation) and issue a fresh one
  await Session.updateOne(
    { jti: req.session.jti, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  const { token, expiresAt } = await createSessionAndToken(req.user, req, res);
  return res.json({
    message: 'Session refreshed.',
    token,
    expiresAt,
    user: req.user.toJSON()
  });
}

async function getSessions(req, res) {
  const sessions = await Session.find({
    user: req.user._id,
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  }).sort({ createdAt: -1 });

  return res.json({
    sessions: sessions.map((session) => ({
      ...session.toJSON(),
      current: session.jti === req.session.jti
    }))
  });
}

async function changePassword(req, res) {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  const confirmPassword =
    req.body.confirmPassword !== undefined ? String(req.body.confirmPassword) : newPassword;

  if (!currentPassword) {
    throw new AppError('Please enter your current password.', 400, 'CURRENT_PASSWORD_REQUIRED');
  }

  if (!STRONG_PASSWORD_PATTERN.test(newPassword)) {
    throw new AppError(
      'New password must be 8–72 characters and include uppercase, lowercase, a number, and a special character.',
      400,
      'WEAK_PASSWORD'
    );
  }

  if (newPassword !== confirmPassword) {
    throw new AppError('New password and confirmation do not match.', 400, 'PASSWORD_MISMATCH');
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError('Password change is not available for Google-only accounts.', 400, 'NO_LOCAL_PASSWORD');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const sameAsOld = await bcrypt.compare(newPassword, user.passwordHash);
  if (sameAsOld) {
    throw new AppError('New password must be different from your current password.', 400, 'PASSWORD_REUSED');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  user.passwordChangedAt = new Date();
  await user.save();

  // Revoke all other active sessions so compromised devices are signed out
  await Session.updateMany(
    { user: user._id, jti: { $ne: req.session.jti }, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  // Issue a fresh rotated token matching the new passwordChangedAt timestamp
  const { token, expiresAt } = await createSessionAndToken(user, req, res);
  return res.json({
    message: 'Password updated successfully. Other devices have been signed out.',
    token,
    expiresAt
  });
}

async function getMe(req, res) {
  return res.json({
    user: req.user.toJSON(),
    session: {
      id: req.session._id,
      expiresAt: req.session.expiresAt,
      createdAt: req.session.createdAt
    }
  });
}

async function getAuthConfig(req, res) {
  return res.json({
    googleEnabled: Boolean(config.googleClientId),
    googleClientId: config.googleClientId || null,
    allowedEmailDomains: config.allowedEmailDomains
  });
}

async function requestVerification(req, res) {
  const user = await User.findById(req.user._id).select('+verificationCode +verificationCodeExpiresAt');
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }
  if (user.emailVerified) {
    return res.json({
      message: 'Your college email is already verified.',
      emailVerified: true,
      user: user.toJSON()
    });
  }

  const code = String(crypto.randomInt(100000, 999999));
  user.verificationCode = code;
  user.verificationCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  return res.json({
    message: `Verification code generated for ${user.email}.`,
    // Returned in non-production environments so students can test immediately without SMTP
    ...(config.isProduction ? {} : { demoCode: code })
  });
}

async function confirmVerification(req, res) {
  const code = String(req.body.code || '').trim();
  if (!/^\d{6}$/.test(code)) {
    throw new AppError('Please enter a valid 6-digit verification code.', 400, 'INVALID_CODE');
  }

  const user = await User.findById(req.user._id).select('+verificationCode +verificationCodeExpiresAt');
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  if (user.emailVerified) {
    return res.json({
      message: 'Your college email is already verified.',
      user: user.toJSON()
    });
  }

  if (!user.verificationCode || !user.verificationCodeExpiresAt || user.verificationCodeExpiresAt < new Date()) {
    throw new AppError('Verification code expired. Please request a new code.', 400, 'CODE_EXPIRED');
  }

  if (user.verificationCode !== code) {
    throw new AppError('Incorrect verification code. Please check and try again.', 400, 'INVALID_CODE');
  }

  user.emailVerified = true;
  user.verifiedAt = new Date();
  user.verificationCode = undefined;
  user.verificationCodeExpiresAt = undefined;
  await user.save();

  return res.json({
    message: 'Student identity verified successfully!',
    user: user.toJSON()
  });
}

async function updateProfile(req, res) {
  const fullName = String(req.body.fullName || '').trim().replace(/\s+/g, ' ');
  const department = String(req.body.department || '').trim();
  const profilePicture = String(req.body.profilePicture || '').trim();

  if (fullName.length < 2 || fullName.length > 80 || !FULL_NAME_PATTERN.test(fullName)) {
    throw new AppError('Please enter a valid full name (2–80 letters).', 400, 'INVALID_FULL_NAME');
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  user.fullName = fullName;
  if (department) user.department = department.slice(0, 80);
  if (profilePicture && !/^https?:\/\//i.test(profilePicture)) {
    throw new AppError('Profile picture URL must start with http:// or https://.', 400, 'INVALID_URL');
  }
  user.profilePicture = profilePicture;
  await user.save();

  return res.json({
    message: 'Profile updated successfully!',
    user: user.toJSON()
  });
}

module.exports = {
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
};
