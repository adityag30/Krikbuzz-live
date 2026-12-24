const express = require("express");

const router = express.Router();

const {
    createChatMessage,
    fetchChatMessages
} = require("../controllers/chatController");

const {
    protect
} = require("../middleware/authMiddleware");

// Send a chat message (authentication required)
router.post(
    "/:id/chat",
    protect,
    createChatMessage
);

// Retrieve chat history
router.get(
    "/:id/chat",
    fetchChatMessages
);

module.exports = router;
