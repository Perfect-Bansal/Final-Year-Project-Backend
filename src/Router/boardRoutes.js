const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const boardController = require("../Controller/boardController");

/**
 * Board API - all routes require authentication
 * Base path: /api/boards
 */
router.use(protect);

router.get("/", boardController.getBoards);
router.get("/by-project", boardController.getBoardByProject); // GET /api/boards/by-project?projectId=xxx
router.get("/:id", boardController.getBoard);
router.put("/:id", boardController.updateBoard);

module.exports = router;
