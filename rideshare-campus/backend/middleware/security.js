const COOKIE_NAME = 'rs_token';

function parseCookies(headerValue = '') {
  const cookies = {};
  if (!headerValue) return cookies;

  headerValue.split(';').forEach((pair) => {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) return;
    const key = pair.slice(0, eqIndex).trim();
    const rawValue = pair.slice(eqIndex + 1).trim();
    if (!key) return;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  });

  return cookies;
}

function getCookieOptions(maxAgeMs, isProduction = process.env.NODE_ENV === 'production') {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
    maxAge: maxAgeMs
  };
}

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  res.removeHeader('X-Powered-By');
  return next();
}

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 20, message } = {}) {
  const hits = new Map();

  // Periodic cleanup to keep memory bounded.
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now > entry.resetAt) {
        hits.delete(key);
      }
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return function rateLimiter(req, res, next) {
    const key = `${req.ip || req.socket?.remoteAddress || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + windowMs };
      hits.set(key, entry);
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: message || `Too many attempts. Please try again in ${retryAfterSeconds} seconds.`,
        code: 'RATE_LIMITED'
      });
    }

    return next();
  };
}

module.exports = {
  COOKIE_NAME,
  parseCookies,
  getCookieOptions,
  securityHeaders,
  createRateLimiter
};
