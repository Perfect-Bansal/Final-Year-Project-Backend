const mongoose = require("mongoose");
const Board = require("../Models/Board");
const Project = require("../Models/Project");
const { sendSuccess, sendError } = require("../Utils/apiResponse");

function toObjectId(val) {
  if (!val) return new mongoose.Types.ObjectId();
  if (val instanceof mongoose.Types.ObjectId) return val;
  if (mongoose.Types.ObjectId.isValid(val) && String(new mongoose.Types.ObjectId(val)) === String(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  return new mongoose.Types.ObjectId();
}

const DEFAULT_COLUMNS = [
  { title: "To Do", order: 0, tasks: [] },
  { title: "In Progress", order: 1, tasks: [] },
  { title: "Completed", order: 2, tasks: [] },
];

async function canAccessProject(userId, projectId) {
  const project = await Project.findById(projectId);
  if (!project) return { ok: false, project: null };
  const uid = userId.toString();
  const ownerId = project.owner.toString();
  const isAssigned = (project.assignedUsers || []).some((u) => {
    if (!u) return false;
    const id = u._id ? u._id.toString() : u.toString();
    return id === uid;
  });
  const canAccess =
    ownerId === uid || project.isPublic === true || isAssigned;
  return { ok: canAccess, project };
}

/**
 * GET /api/boards?projectId=xxx
 * Get board for project. Creates one with default columns if missing (and user has access).
 */
exports.getBoardByProject = async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) {
      return sendError(res, "projectId is required.", 400);
    }
    const { ok } = await canAccessProject(req.user._id, projectId);
    if (!ok) {
      return sendError(res, "Project not found or access denied.", 404);
    }

    let board = await Board.findOne({ project: projectId });
    if (!board) {
      board = await Board.create({
        project: projectId,
        columns: DEFAULT_COLUMNS,
      });
    }
    const populated = await Board.findById(board._id).populate("project", "name");
    return sendSuccess(res, { board: populated }, "Board fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch board.", 500, err);
  }
};

/**
 * GET /api/boards
 * List boards for user's projects (no projectId = list all accessible boards).
 */
exports.getBoards = async (req, res) => {
  try {
    const userId = req.user._id;
    const projects = await Project.find({
      $or: [{ owner: userId }, { isPublic: true }],
    }).select("_id");
    const projectIds = projects.map((p) => p._id);
    const boards = await Board.find({ project: { $in: projectIds } })
      .populate("project", "name")
      .sort({ updatedAt: -1 });
    return sendSuccess(res, { boards }, "Boards fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch boards.", 500, err);
  }
};

/**
 * GET /api/boards/:id
 * Get one board by id (check project access).
 */
exports.getBoard = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id).populate("project", "name");
    if (!board) {
      return sendError(res, "Board not found.", 404);
    }
    const { ok } = await canAccessProject(req.user._id, board.project._id);
    if (!ok) {
      return sendError(res, "Access denied.", 403);
    }
    return sendSuccess(res, { board }, "Board fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch board.", 500, err);
  }
};

/**
 * PUT /api/boards/:id
 * Update board columns and tasks (full replace).
 */
exports.updateBoard = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return sendError(res, "Board not found.", 404);
    }
    const { ok } = await canAccessProject(req.user._id, board.project);
    if (!ok) {
      return sendError(res, "Access denied.", 403);
    }

    const { columns } = req.body;
    if (Array.isArray(columns)) {
      board.columns = columns.map((col, colIndex) => ({
        _id: toObjectId(col._id || col.id),
        title: col.title || "Column",
        order: col.order ?? colIndex,
        tasks: (col.tasks || []).map((task, taskIndex) => ({
          _id: toObjectId(task._id || task.id),
          title: task.title || "Task",
          description: task.description ?? "",
          dueDate: task.dueDate ?? task.date ?? "",
          assignee: task.assignee ?? "Unassigned",
          priority: ["High", "Medium", "Low"].includes(task.priority) ? task.priority : "Low",
          storyPoints: typeof task.storyPoints === "number" ? task.storyPoints : 0,
          order: task.order ?? taskIndex,
        })),
      }));
      await board.save();
    }

    const updated = await Board.findById(board._id).populate("project", "name");
    return sendSuccess(res, { board: updated }, "Board updated.");
  } catch (err) {
    return sendError(res, "Failed to update board.", 500, err);
  }
};
