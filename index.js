require("dotenv").config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim() === "") {
  console.error("JWT_SECRET is required in .env for auth. Add: JWT_SECRET=your-random-secret");
  process.exit(1);
}
if (process.env.JWT_SECRET === "your-secret-key") {
  console.warn("Warning: Change JWT_SECRET in .env to a strong random value.");
}

const express = require("express");
const cors = require("cors");
const connectDB = require("./src/config/database");

const authRoutes = require("./src/Router/authRoutes");
const userRoutes = require("./src/Router/userRoutes");
const projectRoutes = require("./src/Router/projectRoutes");
const boardRoutes = require("./src/Router/boardRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/boards", boardRoutes);

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await connectDB();
    app.listen(PORT, "0.0.0.0", () =>
      console.log(`Server running on port ${PORT}`)
    );
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

start();
