
const express = require("express");

const router = express.Router();

const {
    getMatches,
    getMatch,
    getMatchBalls
} = require("../controllers/matchController");

router.get("/", getMatches);
router.get("/:id/balls", getMatchBalls);
router.get("/:id", getMatch);

module.exports = router;
