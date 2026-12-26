const { GoogleGenAI } = require("@google/genai");
const Ball = require("../models/Ball");
const { broadcastCommentaryUpdate } = require("./websocketService");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const COMMENTARY_INTERVAL_MS = 4200;
const MAX_RETRIES = 3;

let commentaryQueue = Promise.resolve();
let nextAvailableAt = 0;

const wait = milliseconds =>
    new Promise(resolve => setTimeout(resolve, milliseconds));

const getErrorCode = error => {
    const statusCode = Number(error?.status);

    if (Number.isFinite(statusCode) && statusCode > 0) {
        return statusCode;
    }

    const apiCode = Number(error?.error?.code);

    if (Number.isFinite(apiCode) && apiCode > 0) {
        return apiCode;
    }

    try {
        const parsed = JSON.parse(error?.message || "{}");
        const parsedCode = Number(parsed?.error?.code || 0);

        return Number.isFinite(parsedCode) ? parsedCode : 0;
    } catch {
        return 0;
    }
};

const getRetryDelayMs = error => {
    const code = getErrorCode(error);

    if (code === 429) {
        const message = error?.message || "";
        const retryMatch = message.match(
            /retry(?:Delay| in)?(?:["':\s]+)?([0-9]+(?:\.[0-9]+)?)(?:s| seconds)?/i
        );

        if (retryMatch) {
            return Math.ceil(
                Number(retryMatch[1]) * 1000
            );
        }

        return 30000;
    }

    if (code === 503 || code === 500) {
        return 2000;
    }

    return 0;
};

const isRetryableCommentaryError = error =>
    [429, 500, 503].includes(getErrorCode(error));

const enqueueCommentary = operation => {
    const task = commentaryQueue.then(async () => {
        const delay = Math.max(
            0,
            nextAvailableAt - Date.now()
        );

        if (delay > 0) {
            await wait(delay);
        }

        nextAvailableAt = Date.now() + COMMENTARY_INTERVAL_MS;
        return await operation();
    });

    commentaryQueue = task.catch(() => null);

    return task;
};

const isSafeCommentary = (commentary) => {
    if (
        !commentary ||
        commentary.length > 200 ||
        /[\r\n]/.test(commentary)
    ) {
        return false;
    }

    return !(
        /\d+\s*\/\s*\d+/.test(commentary) ||
        /\b(run rate|match score|total score|wicket count|current score)\b/i
            .test(commentary)
    );
};

const generateBallCommentaryForBall = async (ball) => {
    const claimedBall = await Ball.findOneAndUpdate(
        {
            _id: ball._id,
            aiCommentaryStatus: "pending"
        },
        {
            $set: {
                aiCommentaryStatus: "generating"
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!claimedBall) {
        return null;
    }

    try {
        const verifiedData = {
            matchId: claimedBall.matchId,
            cycle: claimedBall.cycle,
            innings: claimedBall.innings,
            over: claimedBall.over,
            ballInOver: claimedBall.ballInOver,
            battingTeam: claimedBall.battingTeam,
            bowlingTeam: claimedBall.bowlingTeam,
            runs: claimedBall.runs,
            extras: claimedBall.extras,
            extraType: claimedBall.extraType,
            isLegal: claimedBall.isLegal,
            isWicket: claimedBall.isWicket,
            wicketType: claimedBall.wicketType
        };

        let response;

        for (
            let attempt = 1;
            attempt <= MAX_RETRIES;
            attempt += 1
        ) {
            try {
                response = await ai.models.generateContent({
                    model: "gemini-3.5-flash-lite",
                    contents: `
                        Write one concise cricket commentary line for this
                        verified ball data. Use only the supplied values.
                        Do not invent player names, match totals, scores,
                        wickets or statistics. Never mention a score such
                        as "10/2", a run rate, a total, or a current match
                        score. Describe only this one delivery.

                        VERIFIED BALL DATA:
                        ${JSON.stringify(verifiedData)}
                    `
                });

                break;
            } catch (error) {
                const retryable =
                    isRetryableCommentaryError(error);

                if (
                    !retryable ||
                    attempt === MAX_RETRIES
                ) {
                    throw error;
                }

                const delay = getRetryDelayMs(error);

                console.warn(
                    `Retrying AI commentary for ball ` +
                    `${claimedBall.seq} in ${delay}ms ` +
                    `(attempt ${attempt}/${MAX_RETRIES})`
                );

                await wait(delay);
            }
        }

        const aiCommentary = response.text?.trim();

        if (!aiCommentary) {
            throw new Error("AI returned an empty commentary");
        }

        const commentary = isSafeCommentary(aiCommentary)
            ? aiCommentary
            : claimedBall.commentary;

        const updatedBall = await Ball.findOneAndUpdate(
            {
                _id: claimedBall._id,
                aiCommentaryStatus: "generating"
            },
            {
                $set: {
                    commentary,
                    aiCommentaryStatus: "generated"
                }
            },
            {
                returnDocument: "after"
            }
        );

        if (!updatedBall) {
            return null;
        }

        broadcastCommentaryUpdate({
            matchId: updatedBall.matchId,
            cycle: updatedBall.cycle,
            seq: updatedBall.seq,
            commentary
        });

        return commentary;
    } catch (error) {
        console.error(
            `AI commentary failed for ball ${claimedBall.seq}:`,
            error.message
        );

        await Ball.findOneAndUpdate(
            {
                _id: claimedBall._id,
                aiCommentaryStatus: "generating"
            },
            {
                $set: {
                    aiCommentaryStatus: "failed"
                }
            }
        );

        return null;
    }
};

const generateBallCommentary = async ball =>
    await enqueueCommentary(
        () => generateBallCommentaryForBall(ball)
    );

const recoverPendingCommentary = async () => {
    await Ball.updateMany(
        {
            aiCommentaryStatus: {
                $in: ["failed", "generating"]
            }
        },
        {
            $set: {
                aiCommentaryStatus: "pending"
            }
        }
    );

    const pendingBalls = await Ball.find({
        aiCommentaryStatus: "pending"
    })
        .sort({ seq: 1 })
        .lean();

    for (const ball of pendingBalls) {
        void generateBallCommentary(ball).catch(error => {
            console.error(
                `Commentary recovery failed for ball ${ball.seq}:`,
                error.message
            );
        });
    }

    return pendingBalls.length;
};

module.exports = {
    generateBallCommentary,
    isSafeCommentary,
    getRetryDelayMs,
    isRetryableCommentaryError,
    recoverPendingCommentary
};
