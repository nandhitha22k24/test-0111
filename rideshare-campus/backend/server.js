require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const config = require('./config/env');
const { connectToDatabase, getDatabaseStatus } = require('./config/db');
const { initSocketServer } = require('./socket');
const authRoutes = require('./routes/authRoutes');
const rideRoutes = require('./routes/rideRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const chatRoutes = require('./routes/chatRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const walletRoutes = require('./routes/walletRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { requirePageAuth } = require('./middleware/authMiddleware');
const { securityHeaders } = require('./middleware/security');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const frontendDir = path.resolve(__dirname, '../frontend');
const assetsDir = path.resolve(__dirname, '../public/assets');

app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(
  cors({
    origin: config.clientOrigin || true,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// API routes
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'RideShare Campus API',
    database: getDatabaseStatus()
  });
});
app.use('/api/auth', authRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);

// Block direct unauthenticated static access to protected pages before express.static serves them
app.get('/dashboard.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'dashboard.html'));
});
app.get('/find-ride.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'find-ride.html'));
});
app.get('/offer-ride.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'offer-ride.html'));
});
app.get('/my-bookings.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'my-bookings.html'));
});
app.get('/live-tracking.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'live-tracking.html'));
});
app.get('/chat.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'chat.html'));
});
app.get('/wallet.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'wallet.html'));
});
app.get('/safety-center.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'safety-center.html'));
});
app.get('/reviews.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'reviews.html'));
});
app.get('/profile.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'profile.html'));
});
app.get('/admin.html', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'admin.html'));
});

// Static assets & public frontend pages
app.use('/assets', express.static(assetsDir));
app.use(express.static(frontendDir));

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(frontendDir, 'login.html'));
});

app.get('/register', (req, res) => {
  res.sendFile(path.join(frontendDir, 'register.html'));
});

// Protected campus pages
app.get('/dashboard', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'dashboard.html'));
});

app.get('/find-ride', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'find-ride.html'));
});

app.get('/offer-ride', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'offer-ride.html'));
});

app.get('/my-bookings', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'my-bookings.html'));
});

app.get('/live-tracking', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'live-tracking.html'));
});

app.get('/chat', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'chat.html'));
});

app.get('/wallet', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'wallet.html'));
});

app.get('/safety-center', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'safety-center.html'));
});

app.get('/reviews', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'reviews.html'));
});

app.get('/profile', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'profile.html'));
});

app.get('/admin', requirePageAuth, (req, res) => {
  res.sendFile(path.join(frontendDir, 'admin.html'));
});

// Handle unknown API endpoints cleanly
app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'API endpoint not found.',
    code: 'NOT_FOUND'
  });
});

app.use(errorHandler);

let server;

async function startServer() {
  try {
    await connectToDatabase();
    server = http.createServer(app);
    initSocketServer(server);
    server.listen(config.port, () => {
      console.log(`RideShare Campus (with Socket.IO) running at http://localhost:${config.port}`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) {
  startServer();
}

module.exports = app;
