const {
    sendMessage,
    getChatMessages
} = require("../services/chatService");

// POST /api/matches/:id/chat
const createChatMessage = async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || typeof text !== "string" || !text.trim()) {
            return res.status(400).json({
                message: "Message text is required"
            });
        }

        if (text.length > 500) {
            return res.status(400).json({
                message: "Message cannot exceed 500 characters"
            });
        }

        const message = await sendMessage({
            userId: req.user._id,
            userName: req.user.name,
            matchId: req.params.id,
            text: text.trim()
        });

        return res.status(201).json({
            message: "Chat message sent successfully",
            chat: message
        });

    } catch (error) {
        console.error("Chat submission error:", error.message);

        if (error.statusCode === 422) {
            return res.status(422).json({
                message: error.message
            });
        }

        if (error.message.startsWith("Rate limit exceeded")) {
            return res.status(429).json({
                message: error.message
            });
        }

        if (error.message === "Moderation service unavailable") {
            return res.status(503).json({
                message: error.message
            });
        }

        if (
            error.message === "Match not found" ||
            error.message === "Chat is closed for this match"
        ) {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to send chat message"
        });
    }
};

// GET /api/matches/:id/chat
const fetchChatMessages = async (req, res) => {
    try {
        const messages = await getChatMessages(req.params.id);

        return res.status(200).json({
            matchId: req.params.id,
            count: messages.length,
            messages: messages.reverse()
        });

    } catch (error) {
        console.error("Chat retrieval error:", error.message);

        return res.status(500).json({
            message: "Unable to fetch chat messages"
        });
    }
};

module.exports = {
    createChatMessage,
    fetchChatMessages
};
