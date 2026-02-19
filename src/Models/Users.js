const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    Fullname: { type: String, required: true, trim: true },
    username: { type: String, trim: true, default: "" },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    isVerified: { type: Boolean, default: false },
    verificationToken: String,
    verificationTime: Date,
    // Profile
    bio: { type: String, default: "" },
    skills: { type: String, default: "" },
    portfolioUrl: { type: String, default: "" },
    // Preferences
    preferredRole: { type: String, default: "" },
    preferredDomain: { type: String, default: "" },
    // Notifications
    notifications: {
      projectUpdates: { type: Boolean, default: true },
      taskAssignments: { type: Boolean, default: true },
      joinRequests: { type: Boolean, default: true },
      groupChatMessages: { type: Boolean, default: true },
      deadlineReminders: { type: Boolean, default: true },
    },
    // Appearance & Privacy
    darkMode: { type: Boolean, default: false },
    profilePublic: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
module.exports = User;
