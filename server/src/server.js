const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const { startDemoSimulator } = require("./services/ballSimulator");
const http = require("http");
const {initializeWebSocket} = require("./services/websocketService");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const Prediction = require("./models/Prediction");
const Ball = require("./models/Ball");
const {
    recoverPendingCommentary
} = require("./services/commentaryService");

const askRoutes = require("./routes/askRoutes");

const app = express();

// Security and middleware
app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));

app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok"
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// Start server after database connection
const startServer = async () => {
    try {
        await connectDB();
        await Prediction.updateMany(
            { cycle: { $exists: false } },
            { $set: { cycle: 1 } }
        );
        await Prediction.syncIndexes();
        await Ball.syncIndexes();

        void recoverPendingCommentary()
            .then(count => {
                if (count > 0) {
                    console.log(
                        `Recovered ${count} pending AI commentary task(s)`
                    );
                }
            })
            .catch(error => {
                console.error(
                    "AI commentary recovery failed:",
                    error.message
                );
            });

        // Create a shared HTTP server
        const server = http.createServer(app);

        // Attach WebSocket to the HTTP server
        initializeWebSocket(server);

        // Start the demo match simulator
        await startDemoSimulator();

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(`Krikbuzz server running on port ${PORT}`);
            console.log(`WebSocket available at ws://localhost:${PORT}/ws`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
