const config = require('../config/env');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Malformed JSON payload
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: 'Invalid JSON request payload.',
      code: 'INVALID_JSON'
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((item) => item.message);
    return res.status(400).json({
      error: messages[0] || 'Please check the submitted fields.',
      code: 'VALIDATION_ERROR'
    });
  }

  // Mongoose invalid ObjectId / cast error
  if (err.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid identifier format.',
      code: 'INVALID_ID'
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (duplicateField === 'studentId') {
      return res.status(409).json({
        error: 'This Student ID is already registered. Please log in or check your ID.',
        code: 'DUPLICATE_STUDENT_ID'
      });
    }
    return res.status(409).json({
      error: 'An account with this college email already exists.',
      code: 'DUPLICATE_EMAIL'
    });
  }

  // JWT errors
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Your session has expired. Please log in again.',
      code: 'TOKEN_EXPIRED'
    });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Invalid authentication token.',
      code: 'TOKEN_INVALID'
    });
  }

  // Explicit operational errors (AppError)
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code || 'REQUEST_ERROR'
    });
  }

  // Unexpected internal error — log full detail server-side, return safe message
  console.error('[RideShare Campus Error]', err);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please try again later.',
    code: 'SERVER_ERROR',
    ...(config.isProduction ? {} : { detail: err.message })
  });
}

module.exports = errorHandler;
