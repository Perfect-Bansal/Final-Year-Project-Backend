const mongoose = require("mongoose");
const Project = require("../Models/Project");
const { sendSuccess, sendError } = require("../Utils/apiResponse");

function toObjectIds(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter(Boolean)
    .map((id) => (typeof id === "string" ? id.trim() : String(id)))
    .filter((id) => mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id)
    .map((id) => new mongoose.Types.ObjectId(id));
}

/**
 * Normalize project body from form (arrays/strings)
 */
function normalizeProjectBody(body) {
  const memberEmails = body.memberEmails;
  const emails = Array.isArray(memberEmails)
    ? memberEmails.filter(Boolean).map((e) => String(e).trim())
    : typeof memberEmails === "string"
      ? memberEmails
          .split(/[\n,]/)
          .map((e) => e.trim())
          .filter(Boolean)
      : [];
  const assignedUserIds = toObjectIds(body.assignedUserIds || []);
  return {
    name: body.name?.trim(),
    description: body.description?.trim() ?? "",
    category: body.category?.trim() ?? "",
    techStack: body.techStack?.trim() ?? "",
    priority: ["High", "Medium", "Low"].includes(body.priority) ? body.priority : "Medium",
    status: ["Active", "On Hold", "Completed"].includes(body.status) ? body.status : "Active",
    isPublic: Boolean(body.isPublic),
    startDate: body.startDate ? new Date(body.startDate) : null,
    endDate: body.endDate ? new Date(body.endDate) : null,
    requiredRoles: body.requiredRoles?.trim() ?? "",
    memberEmails: emails,
    assignedUsers: assignedUserIds,
    progress: body.progress != null ? Math.min(100, Math.max(0, Number(body.progress))) : 0,
  };
}

/**
 * GET /api/projects
 * List projects: owned by user, assigned to user, or public
 */
exports.getProjects = async (req, res) => {
  try {
    const userId = req.user._id;
    const projects = await Project.find({
      $or: [
        { owner: userId },
        { assignedUsers: userId },
        { isPublic: true },
      ],
    })
      .sort({ updatedAt: -1 })
      .populate("owner", "Fullname email")
      .populate("assignedUsers", "Fullname email");
    return sendSuccess(res, { projects }, "Projects fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch projects.", 500, err);
  }
};

/**
 * GET /api/projects/:id
 * Get single project (owner, assigned, or public)
 */
exports.getProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate("owner", "Fullname email")
      .populate("assignedUsers", "Fullname email");
    if (!project) {
      return sendError(res, "Project not found.", 404);
    }
    const userId = req.user._id.toString();
    const ownerId = project.owner._id.toString();
    const isAssigned = (project.assignedUsers || []).some(
      (u) => u && u._id && u._id.toString() === userId
    );
    if (ownerId !== userId && !project.isPublic && !isAssigned) {
      return sendError(res, "Not authorized to view this project.", 403);
    }
    return sendSuccess(res, { project }, "Project fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch project.", 500, err);
  }
};

/**
 * POST /api/projects
 * Create project (owner = current user, optional assignedUsers)
 */
exports.createProject = async (req, res) => {
  try {
    const payload = normalizeProjectBody(req.body);
    if (!payload.name) {
      return sendError(res, "Project name is required.", 400);
    }
    const project = await Project.create({
      ...payload,
      owner: req.user._id,
    });
    const populated = await Project.findById(project._id)
      .populate("owner", "Fullname email")
      .populate("assignedUsers", "Fullname email");
    return sendSuccess(res, { project: populated }, "Project created.", 201);
  } catch (err) {
    return sendError(res, "Failed to create project.", 500, err);
  }
};

/**
 * PUT /api/projects/:id
 * Update project (owner only; can update assignedUsers)
 */
exports.updateProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, "Project not found.", 404);
    }
    if (project.owner.toString() !== req.user._id.toString()) {
      return sendError(res, "Not authorized to update this project.", 403);
    }
    const payload = normalizeProjectBody(req.body);
    Object.assign(project, payload);
    await project.save();
    const populated = await Project.findById(project._id)
      .populate("owner", "Fullname email")
      .populate("assignedUsers", "Fullname email");
    return sendSuccess(res, { project: populated }, "Project updated.");
  } catch (err) {
    return sendError(res, "Failed to update project.", 500, err);
  }
};

/**
 * DELETE /api/projects/:id
 * Delete project (owner only)
 */
exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, "Project not found.", 404);
    }
    if (project.owner.toString() !== req.user._id.toString()) {
      return sendError(res, "Not authorized to delete this project.", 403);
    }
    await Project.findByIdAndDelete(req.params.id);
    return sendSuccess(res, null, "Project deleted.");
  } catch (err) {
    return sendError(res, "Failed to delete project.", 500, err);
  }
};
