const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
    {
        matchId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        teamA: {
            name: {
                type: String,
                required: true,
                trim: true
            },
            shortName: {
                type: String,
                required: true,
                uppercase: true,
                trim: true
            }
        },

        teamB: {
            name: {
                type: String,
                required: true,
                trim: true
            },
            shortName: {
                type: String,
                required: true,
                uppercase: true,
                trim: true
            }
        },

        venue: {
            type: String,
            required: true,
            trim: true
        },

        matchType: {
            type: String,
            enum: ["T20", "ODI", "TEST"],
            default: "T20"
        },

        status: {
            type: String,
            enum: ["scheduled", "live", "completed"],
            default: "scheduled"
        },

        currentInnings: {
            type: Number,
            enum: [1, 2],
            default: 1
        },

        battingTeam: {
            type: String,
            required: true
        },

        bowlingTeam: {
            type: String,
            required: true
        },

        totalOvers: {
            type: Number,
            default: 20,
            min: 1
        },

        currentCycle: {
            type: Number,
            default: 1,
            min: 1
        },

        lastSeq: {
            type: Number,
            default: 0,
            min: 0
        },

        tossWinner: {
            type: String,
            default: null
        },

        tossDecision: {
            type: String,
            enum: ["bat", "bowl", null],
            default: null
        }
    },
    {
        timestamps: true
    }
);

const Match = mongoose.model("Match", matchSchema);

module.exports = Match;
