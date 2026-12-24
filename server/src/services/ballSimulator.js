const Match = require("../models/Match");
const Ball = require("../models/Ball");
const { broadcastBall } = require("./websocketService");
const {settleOverPredictions} = require("./predictionService");

const MATCH_ID = "demo";
const BALL_INTERVAL = 3000;

let simulatorInterval = null;
let isGenerating = false;

// Create demo match if it does not already exist

const initializeDemoMatch = async () => {
    let match = await Match.findOne({ matchId: MATCH_ID });

    // Clear previous match deliveries on server restart
    if (match) {
        await Ball.deleteMany({ matchId: MATCH_ID });

        match.currentInnings = 1;
        match.battingTeam = match.teamA.shortName;
        match.bowlingTeam = match.teamB.shortName;
        match.status = "live";

        await match.save();

        console.log("Previous demo match reset successfully!");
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
            totalOvers: 20
        });

        console.log("New demo match created successfully!");
    }

    return match;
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

    // Clear balls from the previous cycle
    await Ball.deleteMany({ matchId: MATCH_ID });

    // Reset match details
    match.currentInnings = 1;
    match.battingTeam = match.teamA.shortName;
    match.bowlingTeam = match.teamB.shortName;
    match.status = "live";

    await match.save();

    console.log("New demo match cycle started!");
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

        const lastBall = await Ball.findOne({
            matchId: MATCH_ID
        }).sort({ seq: -1 });

        const nextSeq = lastBall ? lastBall.seq + 1 : 1;

        // Count legal balls in the current innings
        const legalBalls = await Ball.countDocuments({
            matchId: MATCH_ID,
            innings: match.currentInnings,
            isLegal: true
        });

        const wickets = await Ball.countDocuments({
            matchId: MATCH_ID,
            innings: match.currentInnings,
            isWicket: true
        });

        const delivery = generateRandomDelivery();

        const ball = await Ball.create({
            matchId: MATCH_ID,
            seq: nextSeq,
            innings: match.currentInnings,

            over: Math.floor(legalBalls / 6),
            ballInOver: (legalBalls % 6) + 1,

            battingTeam: match.battingTeam,
            bowlingTeam: match.bowlingTeam,

            batter: "Batter",
            bowler: "Bowler",

            ...delivery
        });

        console.log(
            `Ball ${ball.seq}: ${ball.commentary}`
        );

        // Send the saved ball to all connected fans
        broadcastBall(ball);

        // Settle predictions after six legal deliveries
        if (delivery.isLegal && ball.ballInOver === 6) {
            await settleOverPredictions(
                ball.matchId,
                ball.innings,
                ball.over
            );
        }

        // Check innings completion
        const updatedLegalBalls =
            legalBalls + (delivery.isLegal ? 1 : 0);

        const updatedWickets =
            wickets + (delivery.isWicket ? 1 : 0);

        const inningsCompleted =
            updatedLegalBalls >= match.totalOvers * 6 ||
            updatedWickets >= 10;

        if (inningsCompleted) {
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
    startDemoSimulator
};
