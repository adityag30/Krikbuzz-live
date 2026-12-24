const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        console.log("Connecting to local MongoDB...");

        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing from .env");
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 5000
        });

        console.log("MongoDB Connected Successfully!");
        console.log(`Database: ${mongoose.connection.name}`);
        console.log(`Host: ${mongoose.connection.host}`);

    } catch (error) {
        console.error("\nMongoDB Connection Failed!");
        console.error("Error:", error.message);

        process.exit(1);
    }
};

module.exports = connectDB;
