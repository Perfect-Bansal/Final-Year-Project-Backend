const mongoose = require("mongoose");

const connectDB = async () => {
    const uri = process.env.MONGO_URL;
    if (!uri || typeof uri !== "string") {
        console.error("MongoDB connection failed: MONGO_URL is not set.");
        console.error("Create a .env file in the Backend fyp folder with:");
        console.error("  MONGO_URL=mongodb://127.0.0.1:27017/yourdb");
        console.error("Or for MongoDB Atlas: MONGO_URL=mongodb+srv://user:pass@cluster.mongodb.net/yourdb");
        process.exit(1);
    }
    try {
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log("MongoDB connected successfully");
    } catch (err) {
        console.error("MongoDB connection failed:", err.message);
        if (err.message?.includes("whitelist") || err.name === "MongooseServerSelectionError") {
            console.error("\n→ Fix: Add your current IP in MongoDB Atlas:");
            console.error("  1. Go to https://cloud.mongodb.com → your project → Network Access");
            console.error("  2. Click 'Add IP Address' and add your current IP (or use 0.0.0.0/0 for anywhere)");
        }
        process.exit(1);
    }
};

module.exports = connectDB;