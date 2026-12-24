const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            index: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        userName: {
            type: String,
            required: true,
            trim: true
        },

        text: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 500
        },

        moderationStatus: {
            type: String,
            enum: ["approved", "rejected"],
            default: "approved"
        }
    },
    {
        timestamps: true
    }
);

// Efficient retrieval of match messages
chatSchema.index({
    matchId: 1,
    createdAt: -1
});

const Chat = mongoose.model("Chat", chatSchema);

module.exports = Chat;
