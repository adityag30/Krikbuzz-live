
const {
    getAllMatches,
    getMatchScore,
    getBallsSince
} = require("../services/matchService");

// GET /api/matches
const getMatches = async (req, res) => {
    try {
        const matches = await getAllMatches();

        res.status(200).json({
            count: matches.length,
            matches
        });

    } catch (error) {
        console.error("Get matches error:", error.message);

        res.status(500).json({
            message: "Unable to fetch matches"
        });
    }
};

// GET /api/matches/:id
const getMatch = async (req, res) => {
    try {
        const match = await getMatchScore(req.params.id);

        res.status(200).json(match);

    } catch (error) {
        const status = error.message === "Match not found" ? 404 : 500;

        res.status(status).json({
            message: error.message
        });
    }
};

// GET /api/matches/:id/balls?since=0
const getMatchBalls = async (req, res) => {
    try {
        const since = Number(req.query.since || 0);

        if (!Number.isSafeInteger(since) || since < 0) {
            return res.status(400).json({
                message: "since must be a non-negative integer"
            });
        }

        const balls = await getBallsSince(
            req.params.id,
            since
        );

        res.status(200).json({
            balls
        });

    } catch (error) {
        console.error("Get balls error:", error.message);

        res.status(500).json({
            message: "Unable to fetch match balls"
        });
    }
};

module.exports = {
    getMatches,
    getMatch,
    getMatchBalls
};
