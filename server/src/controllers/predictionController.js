const {
    submitPrediction,
    getLeaderboard,
    getUserPredictions
} = require("../services/predictionService");

// POST /api/matches/:id/predictions
const createPrediction = async (req, res) => {
    try {
        const { innings, over, bucket } = req.body;

        // Validate required fields
        if (
            innings === undefined ||
            over === undefined ||
            !bucket
        ) {
            return res.status(400).json({
                message: "innings, over and bucket are required"
            });
        }

        if (
            !Number.isInteger(innings) ||
            ![1, 2].includes(innings)
        ) {
            return res.status(400).json({
                message: "innings must be 1 or 2"
            });
        }

        if (
            !Number.isInteger(over) ||
            over < 0
        ) {
            return res.status(400).json({
                message: "over must be a non-negative integer"
            });
        }

        if (!["0-5", "6-10", "11+"].includes(bucket)) {
            return res.status(400).json({
                message: "Invalid prediction bucket"
            });
        }

        const prediction = await submitPrediction({
            userId: req.user._id,
            matchId: req.params.id,
            innings,
            over,
            bucket
        });

        res.status(201).json({
            message: "Prediction submitted successfully",
            prediction
        });

    } catch (error) {
        const status = error.message === "Match not found"
            ? 404
            : 400;

        res.status(status).json({
            message: error.message
        });
    }
};


const fetchLeaderboard = async (req, res) => {
    try {
        const leaderboard = await getLeaderboard(req.params.id);

        res.status(200).json({
            matchId: req.params.id,
            count: leaderboard.length,
            leaderboard
        });

    } catch (error) {
        console.error("Leaderboard error:", error.message);

        res.status(500).json({
            message: "Unable to fetch leaderboard"
        });
    }
};


const fetchUserPredictions = async (req, res) => {
    try {
        const predictions = await getUserPredictions(
            req.user._id,
            req.params.id
        );

        res.status(200).json({
            matchId: req.params.id,
            count: predictions.length,
            predictions
        });

    } catch (error) {
        console.error("Prediction history error:", error.message);

        res.status(500).json({
            message: "Unable to fetch prediction history"
        });
    }
};

module.exports = {
    createPrediction,
    fetchLeaderboard,
    fetchUserPredictions
};
