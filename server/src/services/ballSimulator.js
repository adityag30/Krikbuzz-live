const Match = require("../models/Match");
const Ball = require("../models/Ball");
const {
    broadcastBall,
    broadcastPredictionSettled
} = require("./websocketService");
const {settleOverPredictions} = require("./predictionService");
const { getInningsStats } = require("./matchService");
const { withOverLock } = require("./overLockService");
const {
    generateBallCommentary
} = require("./commentaryService");

const MATCH_ID = "demo";
const BALL_INTERVAL = 3000;

let simulatorInterval = null;
let isGenerating = false;

const normalizeCycleSequences = async (matchId, cycle) => {
    const balls = await Ball.find({
        matchId,
        cycle
    })
        .sort({ seq: 1 })
        .lean();

    const isSequential = balls.every(
        (ball, index) => ball.seq === index + 1
    );

    if (isSequential) {
        return balls.length;
    }

    for (let index = 0; index < balls.length; index += 1) {
        await Ball.updateOne(
            {
                _id: balls[index]._id,
                matchId,
                cycle
            },
            {
                $set: {
                    seq: -(index + 1)
                }
            }
        );
    }

    for (let index = 0; index < balls.length; index += 1) {
        await Ball.updateOne(
            {
                _id: balls[index]._id,
                matchId,
                cycle
            },
            {
                $set: {
                    seq: index + 1
                }
            }
        );
    }

    return balls.length;
};

// Create demo match if it does not already exist

const initializeDemoMatch = async () => {
    await Ball.updateMany(
        { cycle: { $exists: false } },
        { $set: { cycle: 1 } }
    );

    await Match.updateMany(
        { currentCycle: { $exists: false } },
        { $set: { currentCycle: 1 } }
    );

    let match = await Match.findOne({ matchId: MATCH_ID });

    if (match) {
        const cycle = match.currentCycle || 1;
        const cycleBallCount =
            await normalizeCycleSequences(MATCH_ID, cycle);

        const lastBall = await Ball.findOne({
            matchId: MATCH_ID,
            cycle
        }).sort({ seq: -1 }).lean();

        match.lastSeq = Math.max(
            cycleBallCount,
            lastBall?.seq || 0
        );

        if (match.status === "completed") {
            await startNewCycle(match);
        } else {
            if (match.status !== "live") {
                match.currentInnings = 1;
                match.battingTeam = match.teamA.shortName;
                match.bowlingTeam = match.teamB.shortName;
                match.status = "live";
            }

            await match.save();
        }

        console.log("Existing demo match restored successfully!");
    } else {
        match = await Match.create({
            matchId: MATCH_ID,

            teamA: {
                name: "India",
                shortName: "IND"
            },

            teamB: {
                name: "Australia",
                shortName: "AUS"
            },

            venue: "Melbourne Cricket Ground",
            matchType: "T20",
            status: "live",
            currentInnings: 1,
            battingTeam: "IND",
            bowlingTeam: "AUS",
            totalOvers: 20,
            currentCycle: 1,
            lastSeq: 0
        });

        console.log("New demo match created successfully!");
    }

    return match;
};

const startNewCycle = async (match) => {
    match.currentCycle = (match.currentCycle || 1) + 1;
    match.lastSeq = 0;
    match.currentInnings = 1;
    match.battingTeam = match.teamA.shortName;
    match.bowlingTeam = match.teamB.shortName;
    match.status = "live";

    await match.save();

    console.log(
        `New demo match cycle ${match.currentCycle} started!`
    );
};

// Generate a random cricket delivery
const generateRandomDelivery = () => {
    const random = Math.random();

    // Wide delivery: does not count as a legal ball
    if (random < 0.07) {
        return {
            runs: 0,
            extras: 1,
            extraType: "wide",
            isLegal: false,
            isWicket: false,
            wicketType: null,
            commentary: "Wide ball! One extra run."
        };
    }

    // No-ball: does not count as a legal ball
    if (random < 0.10) {
        const batterRuns = Math.random() < 0.5 ? 0 : 1;

        return {
            runs: batterRuns,
            extras: 1,
            extraType: "no-ball",
            isLegal: false,
            isWicket: false,
            wicketType: null,
            commentary: `No-ball! ${batterRuns + 1} run(s) added.`
        };
    }

    // Wicket
    if (random < 0.16) {
        return {
            runs: 0,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: true,
            wicketType: "bowled",
            commentary: "OUT! The batter is bowled!"
        };
    }

    // Normal legal delivery
    const outcomes = [
        { runs: 0, probability: 0.30 },
        { runs: 1, probability: 0.25 },
        { runs: 2, probability: 0.15 },
        { runs: 3, probability: 0.05 },
        { runs: 4, probability: 0.15 },
        { runs: 6, probability: 0.10 }
    ];

    const value = Math.random();
    let cumulative = 0;

    for (const outcome of outcomes) {
        cumulative += outcome.probability;

        if (value < cumulative) {
            return {
                runs: outcome.runs,
                extras: 0,
                extraType: "none",
                isLegal: true,
                isWicket: false,
                wicketType: null,
                commentary: outcome.runs === 0
                    ? "Dot ball!"
                    : `${outcome.runs} run(s) scored!`
            };
        }
    }
};

// Reset the demo match after both innings are completed
const resetDemoMatch = async (match) => {
    console.log("Resetting demo match for a new cycle...");
    await startNewCycle(match);
};

const getBallPosition = (legalBalls, isLegal) => {
    if (isLegal) {
        return {
            over: Math.floor(legalBalls / 6),
            ballInOver: (legalBalls % 6) + 1
        };
    }

    if (legalBalls > 0 && legalBalls % 6 === 0) {
        return {
            over: (legalBalls / 6) - 1,
            ballInOver: 6
        };
    }

    return {
        over: Math.floor(legalBalls / 6),
        ballInOver: (legalBalls % 6) + 1
    };
};

const settleCurrentOver = async (
    ball,
    cycle,
    force = false
) => {
    if (
        !force &&
        !(ball.isLegal && ball.ballInOver === 6)
    ) {
        return;
    }

    const settlement = await settleOverPredictions(
        ball.matchId,
        ball.innings,
        ball.over,
        cycle
    );

    if (settlement?.predictionsProcessed > 0) {
        broadcastPredictionSettled({
            matchId: ball.matchId,
            cycle,
            innings: ball.innings,
            over: ball.over
        });
    }
};

// Generate and save the next delivery
const generateNextBall = async () => {
    if (isGenerating) return;

    isGenerating = true;

    try {
        const match = await Match.findOne({ matchId: MATCH_ID });

        if (!match) {
            return;
        }
        
        // If the previous match has completed, start a new cycle
        if (match.status === "completed") {
            await resetDemoMatch(match);
            return;
        }
        
        if (match.status !== "live") {
            return;
        }

        const cycle = match.currentCycle || 1;
        const inningsStats = await getInningsStats(
            MATCH_ID,
            match.currentInnings,
            cycle
        );

        const delivery = generateRandomDelivery();
        const position = getBallPosition(
            inningsStats.legalBalls,
            delivery.isLegal
        );

        const lockKey =
            `${MATCH_ID}:${cycle}:${match.currentInnings}:${position.over}`;

        let ball;

        await withOverLock(lockKey, async () => {
            const sequenceMatch = await Match.findOneAndUpdate(
                { matchId: MATCH_ID },
                { $inc: { lastSeq: 1 } },
                {
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!sequenceMatch) {
                throw new Error("Demo match disappeared");
            }

            ball = await Ball.create({
                matchId: MATCH_ID,
                seq: sequenceMatch.lastSeq,
                cycle,
                innings: match.currentInnings,

                over: position.over,
                ballInOver: position.ballInOver,

                battingTeam: match.battingTeam,
                bowlingTeam: match.bowlingTeam,

                batter: "Batter",
                bowler: "Bowler",

                ...delivery
            });
        });

        console.log(
            `Ball ${ball.seq}: ${ball.commentary}`
        );

        // Send the saved ball to all connected fans
        broadcastBall(ball);

        void generateBallCommentary(ball).catch(error => {
            console.error(
                `AI commentary task failed for ball ${ball.seq}:`,
                error.message
            );
        });

        await settleCurrentOver(ball, cycle);

        const updatedStats = await getInningsStats(
            MATCH_ID,
            match.currentInnings,
            cycle
        );

        const inningsCompleted =
            updatedStats.legalBalls >= match.totalOvers * 6 ||
            updatedStats.wickets >= 10;

        let targetReached = false;

        if (match.currentInnings === 2) {
            const firstInningsStats = await getInningsStats(
                MATCH_ID,
                1,
                cycle
            );

            targetReached =
                updatedStats.runs >= firstInningsStats.runs + 1;
        }

        if (inningsCompleted || targetReached) {
            await settleCurrentOver(ball, cycle, true);

            if (match.currentInnings === 1) {
                match.currentInnings = 2;

                const previousBattingTeam = match.battingTeam;

                match.battingTeam = match.bowlingTeam;
                match.bowlingTeam = previousBattingTeam;

                console.log("First innings completed. Second innings started!");
            } else {
                match.status = "completed";
                console.log("Demo match completed!");
            }

            await match.save();
        }

    } catch (error) {
        console.error("Ball simulator error:", error.message);
    } finally {
        isGenerating = false;
    }
};

// Start simulator
const startDemoSimulator = async () => {
    if (simulatorInterval) {
        console.log("Demo simulator is already running.");
        return;
    }

    await initializeDemoMatch();

    console.log("Starting demo ball simulator...");

    // Generate first ball after 3 seconds
    simulatorInterval = setInterval(
        generateNextBall,
        BALL_INTERVAL
    );
};

module.exports = {
    initializeDemoMatch,
    generateNextBall,
    startDemoSimulator,
    getBallPosition,
    normalizeCycleSequences
};
