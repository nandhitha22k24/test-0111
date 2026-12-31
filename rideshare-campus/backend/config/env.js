const DEFAULT_ALLOWED_EMAIL_DOMAINS = ['edu', 'ac.in', 'edu.in', 'ac.uk', 'edu.au'];

const parsedDomains = (process.env.ALLOWED_EMAIL_DOMAINS || '')
  .split(',')
  .map((domain) => domain.trim().toLowerCase().replace(/^\.+/, ''))
  .filter(Boolean);

const config = {
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'rideshare-campus-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || '',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  allowedEmailDomains: parsedDomains.length > 0 ? parsedDomains : DEFAULT_ALLOWED_EMAIL_DOMAINS
};

module.exports = config;
