const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const Ball = require("../models/Ball");
const User = require("../models/User");

const submitPrediction = async ({
    userId,
    matchId,
    innings,
    over,
    bucket
}) => {
    // Validate match
    const match = await Match.findOne({ matchId });

    if (!match) {
        throw new Error("Match not found");
    }

    if (match.status !== "live") {
        throw new Error("Predictions are closed for this match");
    }

    // Only allow predictions for the current innings
    if (innings !== match.currentInnings) {
        throw new Error("Predictions are only allowed for the current innings");
    }

    // Check whether the target over has already started
    const overAlreadyStarted = await Ball.exists({
        matchId,
        innings,
        over: { $gte: over }
    });

    if (overAlreadyStarted) {
        throw new Error("Predictions for this over are locked");
    }

    // Create prediction
    try {
        const prediction = await Prediction.create({
            userId,
            matchId,
            innings,
            over,
            bucket
        });

        return prediction;

    } catch (error) {
        if (error.code === 11000) {
            throw new Error("You have already predicted for this over");
        }

        throw error;
    }
};

const settleOverPredictions = async (matchId, innings, over) => {
    // Get all deliveries from this over
    const balls = await Ball.find({
        matchId,
        innings,
        over
    });

    if (balls.length === 0) {
        return;
    }

    // Calculate total runs, including extras
    const totalRuns = balls.reduce(
        (total, ball) => total + ball.runs + ball.extras,
        0
    );

    // Determine actual runs bucket
    let actualBucket;

    if (totalRuns <= 5) {
        actualBucket = "0-5";
    } else if (totalRuns <= 10) {
        actualBucket = "6-10";
    } else {
        actualBucket = "11+";
    }

    const bucketOrder = ["0-5", "6-10", "11+"];

    // Find all pending predictions for this over
    const predictions = await Prediction.find({
        matchId,
        innings,
        over,
        result: "pending"
    });

    for (const prediction of predictions) {
        const predictedIndex = bucketOrder.indexOf(
            prediction.bucket
        );

        const actualIndex = bucketOrder.indexOf(
            actualBucket
        );

        const difference = Math.abs(
            predictedIndex - actualIndex
        );

        if (difference === 0) {
            prediction.result = "exact";
            prediction.points = 10;
        } else if (difference === 1) {
            prediction.result = "adjacent";
            prediction.points = 3;
        } else {
            prediction.result = "incorrect";
            prediction.points = 0;
        }

        await prediction.save();
    }

    console.log(
        `Over ${over} completed. Actual runs: ${totalRuns}. Bucket: ${actualBucket}`
    );

    return {
        totalRuns,
        actualBucket,
        predictionsProcessed: predictions.length
    };
};

const getLeaderboard = async (matchId) => {
    const leaderboard = await Prediction.aggregate([
        {
            $match: {
                matchId
            }
        },
        {
            $group: {
                _id: "$userId",
                totalPoints: {
                    $sum: "$points"
                },
                predictionsCount: {
                    $sum: 1
                },
                correctPredictions: {
                    $sum: {
                        $cond: [
                            { $eq: ["$result", "exact"] },
                            1,
                            0
                        ]
                    }
                }
            }
        },
        {
            $lookup: {
                from: User.collection.name,
                localField: "_id",
                foreignField: "_id",
                as: "user"
            }
        },
        {
            $unwind: "$user"
        },
        {
            $project: {
                _id: 0,
                userId: "$_id",
                name: "$user.name",
                totalPoints: 1,
                predictionsCount: 1,
                correctPredictions: 1
            }
        },
        {
            $sort: {
                totalPoints: -1,
                correctPredictions: -1
            }
        }
    ]);

    return leaderboard.map((entry, index) => ({
        rank: index + 1,
        ...entry
    }));
};


const getUserPredictions = async (userId, matchId) => {
    const predictions = await Prediction.find({
        userId,
        matchId
    })
        .sort({
            innings: 1,
            over: 1
        })
        .lean();

    return predictions;
};

module.exports = {
    submitPrediction,
    settleOverPredictions,
    getLeaderboard,
    getUserPredictions
};
