const express = require("express");
const router = express.Router();
const authController = require("../Controller/authController");

/**
 * Auth API
 * Base path: /api/auth
 */

// Health check
router.get("/health", authController.health);

// Register (signup)
router.post("/register", authController.register);

// Login
router.post("/login", authController.login);

// Email verification: token in path (e.g. link in email) or in query (?token=... for SPA)
router.get("/verify/:token", authController.verify);
router.get("/verify", authController.verify);

// Legacy aliases for backward compatibility
router.post("/signup", authController.register);

module.exports = router;
