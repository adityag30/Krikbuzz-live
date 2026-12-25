
const express = require("express");
const router = express.Router();

const { askMatch } = require("../controllers/askController");
const { protect } = require("../middleware/authMiddleware");

// Ask a question about a particular match
router.post("/:id/ask", protect, askMatch);

module.exports = router;
