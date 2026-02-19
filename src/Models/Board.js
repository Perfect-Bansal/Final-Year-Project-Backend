const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    dueDate: { type: String, default: "" }, // e.g. "13 Oct" or ISO date
    assignee: { type: String, default: "Unassigned", trim: true },
    priority: { type: String, enum: ["High", "Medium", "Low"], default: "Low" },
    storyPoints: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const columnSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    tasks: [taskSchema],
  },
  { _id: true }
);

const boardSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, unique: true },
    columns: [columnSchema],
  },
  { timestamps: true }
);

const Board = mongoose.model("Board", boardSchema);
module.exports = Board;
