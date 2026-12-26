const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            index: true
        },

        seq: {
            type: Number,
            required: true,
            min: 1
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

        ballInOver: {
            type: Number,
            required: true,
            min: 1,
            max: 6
        },

        battingTeam: {
            type: String,
            required: true
        },

        bowlingTeam: {
            type: String,
            required: true
        },

        batter: {
            type: String,
            default: "Batter"
        },

        bowler: {
            type: String,
            default: "Bowler"
        },

        runs: {
            type: Number,
            required: true,
            min: 0,
            max: 7
        },

        extras: {
            type: Number,
            default: 0,
            min: 0
        },

        extraType: {
            type: String,
            enum: ["none", "wide", "no-ball", "bye", "leg-bye"],
            default: "none"
        },

        isLegal: {
            type: Boolean,
            required: true
        },

        isWicket: {
            type: Boolean,
            default: false
        },

        wicketType: {
            type: String,
            enum: [
                "bowled",
                "caught",
                "lbw",
                "run-out",
                "stumped",
                "hit-wicket",
                "retired",
                null
            ],
            default: null
        },

        commentary: {
            type: String,
            default: ""
        },

        aiCommentaryStatus: {
            type: String,
            enum: ["pending", "generating", "generated", "failed"],
            default: "pending"
        }
    },
    {
        timestamps: true
    }
);

// Sequence numbers are unique within a logical demo match cycle.
ballSchema.index(
    { matchId: 1, cycle: 1, seq: 1 },
    { unique: true }
);

const Ball = mongoose.model("Ball", ballSchema);

module.exports = Ball;
