const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    category: { type: String, default: "", trim: true },
    techStack: { type: String, default: "" }, // comma-separated or stored as string
    priority: {
      type: String,
      enum: ["High", "Medium", "Low"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["Active", "On Hold", "Completed"],
      default: "Active",
    },
    isPublic: { type: Boolean, default: true },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    requiredRoles: { type: String, default: "" }, // e.g. "Frontend Developer, Backend Developer"
    memberEmails: [{ type: String, trim: true }], // legacy: list of invited emails
    assignedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // users who can see this project and its board
    progress: { type: Number, default: 0, min: 0, max: 100 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const Project = mongoose.model("Project", projectSchema);
module.exports = Project;
