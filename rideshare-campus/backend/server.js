require('dotenv').config();

const express = require('express');
const path = require('path');
const connectToDatabase = require('./config/db');
const rideRoutes = require('./routes/rideRoutes');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use('/api/rides', rideRoutes);
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'connected' });
});
app.use('/assets', express.static(path.resolve(__dirname, '../public/assets')));
app.use(express.static(path.resolve(__dirname, '../frontend')));

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ error: err.message });
  }

  console.error(err);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function startServer() {
  try {
    await connectToDatabase();
    app.listen(port, () => {
      console.log(`Rideshare Campus is running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
}

startServer();
