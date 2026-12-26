
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const calculateInningsStats = (inningsBalls) => {
    const totalRuns = inningsBalls.reduce(
        (total, ball) => total + ball.runs + ball.extras,
        0
    );

    const wickets = inningsBalls.filter(
        ball => ball.isWicket
    ).length;

    const legalBalls = inningsBalls.filter(
        ball => ball.isLegal
    ).length;

    const completedOvers = Math.floor(legalBalls / 6);
    const remainingBalls = legalBalls % 6;

    const overs = `${completedOvers}.${remainingBalls}`;

    const runRate = legalBalls === 0
        ? 0
        : Number(
            (totalRuns / (legalBalls / 6)).toFixed(2)
        );

    return {
        runs: totalRuns,
        wickets,
        legalBalls,
        overs,
        runRate
    };
};

const getInningsStats = async (
    matchId,
    innings,
    cycle = 1
) => {
    const balls = await Ball.find({
        matchId,
        innings,
        cycle
    }).lean();

    return calculateInningsStats(balls);
};

// Get all matches
const getAllMatches = async () => {
    return await Match.find().sort({ createdAt: -1 });
};

// Get complete scorecard
const getMatchScore = async (matchId) => {
    const match = await Match.findOne({ matchId });

    if (!match) {
        throw new Error("Match not found");
    }

    const cycle = match.currentCycle || 1;

    const balls = await Ball.find({
        matchId,
        cycle
    })
        .sort({ seq: 1 });

    const inningsScore = (inningsNumber) => {
        const inningsBalls = balls.filter(
            ball => ball.innings === inningsNumber
        );

        const stats = calculateInningsStats(inningsBalls);

        return {
            innings: inningsNumber,
            ...stats
        };
    };

    return {
        matchId: match.matchId,
        teamA: match.teamA,
        teamB: match.teamB,
        status: match.status,
        currentInnings: match.currentInnings,
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        innings1: inningsScore(1),
        innings2: inningsScore(2)
    };
};

// Get balls after a sequence number
const getBallsSince = async (matchId, since = 0) => {
    const match = await Match.findOne({ matchId }).lean();

    if (!match) {
        return [];
    }

    return await Ball.find({
        matchId,
        cycle: match.currentCycle || 1,
        seq: { $gt: since }
    }).sort({ seq: 1 });
};

module.exports = {
    getAllMatches,
    getMatchScore,
    getBallsSince,
    getInningsStats,
    calculateInningsStats
};
