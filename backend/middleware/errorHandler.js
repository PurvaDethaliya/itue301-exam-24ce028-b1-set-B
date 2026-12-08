/**
 * 404 Not Found handler for unmatched routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

/**
 * Global error-handling middleware (registered last).
 * Maps Mongoose ValidationError, CastError, and duplicate key (11000) errors
 * to structured JSON responses without exposing stack traces.
 */
function errorHandler(err, req, res, _next) {
  // Mongoose validation error -> 400
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((item) => item.message);
    return res.status(400).json({
      success: false,
      message: messages.length > 0 ? messages.join('; ') : 'Validation failed'
    });
  }

  // Mongoose invalid ObjectId / type cast error -> 400
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid value for ${err.path || 'parameter'}`
    });
  }

  // MongoDB duplicate key error -> 409
  if (err.code === 11000) {
    const keyFields = Object.keys(err.keyPattern || {});
    let message = 'Duplicate resource conflict';

    if (
      keyFields.includes('doctorId') &&
      keyFields.includes('date') &&
      keyFields.includes('timeSlot')
    ) {
      message = 'This time slot is already booked for the selected doctor and date.';
    } else if (keyFields.includes('email')) {
      message = 'An account with this email already exists.';
    } else if (keyFields.length > 0) {
      message = `Duplicate value for ${keyFields.join(', ')}`;
    }

    return res.status(409).json({
      success: false,
      message
    });
  }

  // JWT errors -> 401
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token'
    });
  }

  const statusCode = err.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const message =
    statusCode >= 500 ? 'Internal server error' : err.message || 'Request failed';

  if (statusCode >= 500) {
    console.error('[ERROR]', err.message);
  }

  return res.status(statusCode).json({
    success: false,
    message
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
