const mongoose = require('mongoose');
const config = require('./env');

async function connectToDatabase() {
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is required. Add it to your .env file.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 5000
  });
  console.log(`Connected to MongoDB (${mongoose.connection.name})`);
}

function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectToDatabase, getDatabaseStatus };
