const mongoose = require('mongoose');

async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is required. Add it to the .env file.');
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');
}

module.exports = connectToDatabase;
