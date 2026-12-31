require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config/env');
const { connectToDatabase, getDatabaseStatus } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const rideRoutes = require('./routes/rideRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const frontendDir = path.resolve(__dirname, '../frontend');
const assetsDir = path.resolve(__dirname, '../public/assets');

app.use(
  cors({
    origin: config.clientOrigin || true,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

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

// Static assets & frontend pages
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

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(frontendDir, 'dashboard.html'));
});

// Handle unknown API endpoints cleanly
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(errorHandler);

async function startServer() {
  try {
    await connectToDatabase();
    app.listen(config.port, () => {
      console.log(`RideShare Campus is running at http://localhost:${config.port}`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
