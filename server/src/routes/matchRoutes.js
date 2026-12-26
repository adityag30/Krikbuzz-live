
const express = require("express");

const router = express.Router();

const {
    getMatches,
    getMatch,
    getMatchBalls,
    simulateMatch
} = require("../controllers/matchController");
const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.get("/", getMatches);
router.get("/:id/balls", getMatchBalls);
router.post(
    "/:id/simulate",
    protect,
    authorizeRoles("admin"),
    simulateMatch
);
router.get("/:id", getMatch);

module.exports = router;
