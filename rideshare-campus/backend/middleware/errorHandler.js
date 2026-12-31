function errorHandler(err, req, res, next) {
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((item) => item.message);
    return res.status(400).json({
      error: messages[0] || 'Please check the submitted fields.'
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format.' });
  }

  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (duplicateField === 'studentId') {
      return res.status(409).json({
        error: 'This Student ID is already registered. Please log in or check your ID.'
      });
    }
    return res.status(409).json({
      error: 'An account with this college email already exists.'
    });
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  console.error('[RideShare Campus Error]', err);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
}

module.exports = errorHandler;
