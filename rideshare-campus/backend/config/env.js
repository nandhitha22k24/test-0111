const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_ALLOWED_EMAIL_DOMAINS = ['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au'];

const parsedDomains = (process.env.ALLOWED_EMAIL_DOMAINS || '')
  .split(',')
  .map((domain) => domain.trim().toLowerCase().replace(/^\.+/, ''))
  .filter(Boolean);

const jwtSecret = process.env.JWT_SECRET || '';
if (isProduction && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}

const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: jwtSecret || 'rideshare-campus-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  maxFailedLoginAttempts: Number(process.env.MAX_FAILED_LOGIN_ATTEMPTS) || 5,
  accountLockMinutes: Number(process.env.ACCOUNT_LOCK_MINUTES) || 15,
  clientOrigin: process.env.CLIENT_ORIGIN || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  allowedEmailDomains: parsedDomains.length > 0 ? parsedDomains : DEFAULT_ALLOWED_EMAIL_DOMAINS
};

module.exports = config;
