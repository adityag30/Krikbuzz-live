
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        matchId: {
            type: String,
            required: true,
            index: true
        },

        cycle: {
            type: Number,
            default: 1,
            min: 1
        },

        innings: {
            type: Number,
            required: true,
            enum: [1, 2]
        },

        over: {
            type: Number,
            required: true,
            min: 0
        },

        bucket: {
            type: String,
            required: true,
            enum: ["0-5", "6-10", "11+"]
        },

        points: {
            type: Number,
            default: 0,
            min: 0
        },

        result: {
            type: String,
            enum: ["pending", "exact", "adjacent", "incorrect"],
            default: "pending"
        }
    },
    { timestamps: true }
);

// One prediction per user for each innings and over
predictionSchema.index(
    {
        userId: 1,
        matchId: 1,
        cycle: 1,
        innings: 1,
        over: 1
    },
    { unique: true }
);

const Prediction = mongoose.model(
    "Prediction",
    predictionSchema
);

module.exports = Prediction;
