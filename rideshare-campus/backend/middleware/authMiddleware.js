const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const Session = require('../models/Session');
const AppError = require('../utils/AppError');
const { COOKIE_NAME, parseCookies } = require('./security');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookies = parseCookies(req.headers.cookie || '');
  return cookies[COOKIE_NAME] || null;
}

async function resolveSession(req) {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401, 'AUTH_REQUIRED');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Your session has expired. Please log in again.', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid authentication token. Please log in again.', 401, 'TOKEN_INVALID');
  }

  if (!payload.sub || !payload.jti) {
    throw new AppError('Invalid session token payload.', 401, 'TOKEN_INVALID');
  }

  const session = await Session.findOne({ jti: payload.jti });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw new AppError('This session has been signed out or expired. Please log in again.', 401, 'SESSION_REVOKED');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.isActive === false) {
    throw new AppError('Account is unavailable or deactivated.', 401, 'ACCOUNT_INACTIVE');
  }

  // Reject tokens issued before a password change.
  if (user.passwordChangedAt && payload.iat) {
    const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (payload.iat < changedAtSec) {
      throw new AppError('Password was recently changed. Please log in again.', 401, 'PASSWORD_CHANGED');
    }
  }

  return { token, payload, session, user };
}

async function requireAuth(req, res, next) {
  try {
    const { token, payload, session, user } = await resolveSession(req);
    req.token = token;
    req.tokenPayload = payload;
    req.session = session;
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next();
    }
    const { payload, session, user } = await resolveSession(req);
    req.token = token;
    req.tokenPayload = payload;
    req.session = session;
    req.user = user;
  } catch {
    // Proceed unauthenticated for optional routes.
  }
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}

async function requirePageAuth(req, res, next) {
  try {
    const { user, session, tokenPayload } = await resolveSession(req);
    req.user = user;
    req.session = session;
    req.tokenPayload = tokenPayload;
    return next();
  } catch {
    const nextPath = encodeURIComponent(req.originalUrl || '/dashboard');
    return res.redirect(`/login?next=${nextPath}`);
  }
}

module.exports = {
  extractToken,
  resolveSession,
  requireAuth,
  optionalAuth,
  requireRole,
  requirePageAuth
};
