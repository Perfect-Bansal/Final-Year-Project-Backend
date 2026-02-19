const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const projectController = require("../Controller/projectController");

/**
 * Project API - all routes require authentication
 * Base path: /api/projects
 */
router.use(protect);

router.get("/", projectController.getProjects);
router.get("/:id", projectController.getProject);
router.post("/", projectController.createProject);
router.put("/:id", projectController.updateProject);
router.delete("/:id", projectController.deleteProject);

module.exports = router;
