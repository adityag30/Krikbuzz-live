const express = require("express");

const router = express.Router();

const {createPrediction,fetchLeaderboard,fetchUserPredictions} = require("../controllers/predictionController");

const {protect} = require("../middleware/authMiddleware");

router.post("/:id/predictions",protect,createPrediction);
router.get("/:id/leaderboard", fetchLeaderboard);
router.get("/:id/predictions/me",protect,fetchUserPredictions);

module.exports = router;
