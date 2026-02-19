/**
 * Consistent API response helpers
 */

const sendSuccess = (res, data = null, message = "Success", statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    ...(data !== null && { data }),
  });
};

const sendError = (res, message = "Server error", statusCode = 500, error = null) => {
  const payload = {
    success: false,
    message,
    ...(error && process.env.NODE_ENV !== "production" && { error: error.message }),
  };
  return res.status(statusCode).json(payload);
};

module.exports = { sendSuccess, sendError };
