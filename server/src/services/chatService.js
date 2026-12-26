const Chat = require("../models/Chat");
const Match = require("../models/Match");
const { moderateMessage } = require("./moderationService");
const {broadcastChatMessage} = require("./websocketService");
const { withOverLock } = require("./overLockService");

// Store recent message timestamps for each user and match
const messageTimestamps = new Map();

const sendMessage = async ({ userId, userName, matchId, text }) => {
    // Check whether match exists
    const match = await Match.findOne({ matchId });

    if (!match) {
        throw new Error("Match not found");
    }

    if (match.status !== "live") {
        throw new Error("Chat is closed for this match");
    }
    // Check message using Gemini AI
    const moderationResult = await moderateMessage(text);

    if (moderationResult === "rejected") {
        const error = new Error("Message rejected by AI moderation");
        error.statusCode = 422;
        throw error;
    }

    const key = `chat:${userId}:${matchId}`;

    return await withOverLock(key, async () => {
        const now = Date.now();
        const windowMs = 10 * 1000;
        const previousTimestamps =
            messageTimestamps.get(key) || [];

        const recentTimestamps = previousTimestamps.filter(
            timestamp => now - timestamp < windowMs
        );

        if (recentTimestamps.length >= 5) {
            const error = new Error(
                "Rate limit exceeded. Maximum 5 messages per 10 seconds."
            );
            error.statusCode = 429;
            throw error;
        }

        const chatMessage = await Chat.create({
            userId,
            userName,
            matchId,
            text
        });

        broadcastChatMessage(chatMessage);

        recentTimestamps.push(now);
        messageTimestamps.set(key, recentTimestamps);

        return chatMessage;
    });
};

// Retrieve recent chat messages
const getChatMessages = async (matchId) => {
    return await Chat.find({ matchId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
};

module.exports = {
    sendMessage,
    getChatMessages
};
