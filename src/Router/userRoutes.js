const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const userController = require("../Controller/userController");

/**
 * User / Settings API
 * Base path: /api/users
 * All routes require authentication (Bearer token).
 */

router.get("/list", protect, userController.getList);
router.get("/me", protect, userController.getMe);
router.patch("/me", protect, userController.updateMe);
router.patch("/me/password", protect, userController.updatePassword);

module.exports = router;
