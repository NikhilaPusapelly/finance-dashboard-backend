const { validationResult } = require("express-validator");

// Reads express-validator results and returns 422 if any errors
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
      },
    });
  }
  next();
}

// Central error handler - catches all errors thrown via next(err)
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational || false;

  if (!isOperational) {
    console.error("[Unhandled Error]", err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: statusCode === 404 ? "NOT_FOUND"
          : statusCode === 401 ? "UNAUTHORIZED"
          : statusCode === 403 ? "FORBIDDEN"
          : statusCode === 422 ? "VALIDATION_ERROR"
          : "INTERNAL_ERROR",
      message: isOperational ? err.message : "An unexpected error occurred",
    },
  });
}

// 404 handler for unknown routes
function notFound(req, res, next) {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` },
  });
}

module.exports = { validate, errorHandler, notFound };
