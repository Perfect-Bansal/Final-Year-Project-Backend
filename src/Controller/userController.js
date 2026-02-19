const User = require("../Models/Users");
const { hashPassword, comparePassword } = require("../Utils/hashPassword");
const { sendSuccess, sendError } = require("../Utils/apiResponse");

const allowedProfileKeys = [
  "Fullname",
  "username",
  "bio",
  "skills",
  "portfolioUrl",
];
const allowedPreferenceKeys = ["preferredRole", "preferredDomain"];
const allowedNotificationKeys = [
  "projectUpdates",
  "taskAssignments",
  "joinRequests",
  "groupChatMessages",
  "deadlineReminders",
];

/**
 * GET /api/users/me
 * Get current user profile and settings (requires auth).
 */
exports.getMe = async (req, res) => {
  try {
    const user = req.user.toObject();
    delete user.__v;
    return sendSuccess(res, { user }, "Profile loaded.");
  } catch (err) {
    return sendError(res, "Failed to load profile.", 500, err);
  }
};

/**
 * PATCH /api/users/me
 * Update profile, preferences, notifications, appearance, privacy (requires auth).
 */
exports.updateMe = async (req, res) => {
  try {
    const userId = req.user._id;
    const body = req.body || {};

    const profile = {};
    allowedProfileKeys.forEach((key) => {
      if (body[key] !== undefined) profile[key] = body[key];
    });

    const preferences = {};
    allowedPreferenceKeys.forEach((key) => {
      if (body[key] !== undefined) preferences[key] = body[key];
    });

    const notifications = {};
    if (body.notifications && typeof body.notifications === "object") {
      allowedNotificationKeys.forEach((key) => {
        if (body.notifications[key] !== undefined)
          notifications[`notifications.${key}`] = !!body.notifications[key];
      });
    }

    const appearance = {};
    if (body.darkMode !== undefined) appearance.darkMode = !!body.darkMode;

    const privacy = {};
    if (body.profilePublic !== undefined)
      privacy.profilePublic = !!body.profilePublic;

    const update = { ...profile, ...preferences, ...notifications, ...appearance, ...privacy };
    if (Object.keys(update).length === 0) {
      return sendError(res, "No valid fields to update.", 400);
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true }
    ).select("-password");

    return sendSuccess(res, { user }, "Settings saved.");
  } catch (err) {
    return sendError(res, "Failed to update settings.", 500, err);
  }
};

/**
 * GET /api/users/list
 * List users for project assignment dropdown (id, Fullname, email). Requires auth.
 */
exports.getList = async (req, res) => {
  try {
    const search = (req.query.search || "").trim().toLowerCase();
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const filter = {};
    if (search) {
      filter.$or = [
        { Fullname: new RegExp(search, "i") },
        { email: new RegExp(search, "i") },
        { username: new RegExp(search, "i") },
      ];
    }
    const users = await User.find(filter)
      .select("_id Fullname email username")
      .limit(limit)
      .sort({ Fullname: 1 })
      .lean();
    return sendSuccess(res, { users }, "Users fetched.");
  } catch (err) {
    return sendError(res, "Failed to fetch users.", 500, err);
  }
};

/**
 * PATCH /api/users/me/password
 * Change password (requires auth). Body: currentPassword, newPassword.
 */
exports.updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return sendError(res, "Current password and new password are required.", 400);
    }
    if (newPassword.length < 6) {
      return sendError(res, "New password must be at least 6 characters.", 400);
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return sendError(res, "User not found.", 404);
    }

    const isMatch = await comparePassword(currentPassword, user.password);
    if (!isMatch) {
      return sendError(res, "Current password is incorrect.", 401);
    }

    user.password = await hashPassword(newPassword);
    await user.save();

    return sendSuccess(res, null, "Password updated successfully.");
  } catch (err) {
    return sendError(res, "Failed to update password.", 500, err);
  }
};
