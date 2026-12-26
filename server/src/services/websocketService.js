
const WebSocket = require("ws");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

let wss = null;

const sendBall = (ws, ball) => {
    const ballData = ball.toObject ? ball.toObject() : ball;

    ws.send(JSON.stringify({
        type: "ball",
        ...ballData
    }));

    ws.lastSentSeq = ballData.seq;
};

// Initialize WebSocket server
const initializeWebSocket = (server) => {
    wss = new WebSocket.Server({
        server,
        path: "/ws"
    });

    console.log("WebSocket server initialized on /ws");

    wss.on("error", (error) => {
        console.error(
            "WebSocket server error:",
            error.message
        );
    });

    wss.on("connection", (ws, request) => {
        const url = new URL(
            request.url,
            `http://${request.headers.host}`
        );

        const matchId = url.searchParams.get("matchId");
        const since = Number(url.searchParams.get("since") || 0);

        if (
            !matchId ||
            !Number.isSafeInteger(since) ||
            since < 0
        ) {
            ws.close(1008, "Invalid matchId or since");
            return;
        }

        ws.matchId = matchId;
        ws.lastSentSeq = since;

        // Buffer live balls while old balls are being replayed
        ws.isReplaying = true;
        ws.pendingBalls = [];

        console.log(
            `Fan connected to ${matchId}, since sequence ${since}`
        );

        ws.send(JSON.stringify({
            type: "connected",
            matchId,
            since
        }));

        // Recover deliveries missed while disconnected
        const replayMissedBalls = async () => {
            try {
                const match = await Match.findOne({
                    matchId
                }).lean();

                if (!match) {
                    ws.close(1008, "Match not found");
                    return;
                }

                const missedBalls = await Ball.find({
                    matchId,
                    cycle: match.currentCycle || 1,
                    seq: { $gt: since }
                }).sort({ seq: 1 });

                if (ws.readyState !== WebSocket.OPEN) return;

                for (const ball of missedBalls) {
                    if (ball.seq <= ws.lastSentSeq) continue;

                    ws.send(JSON.stringify({
                        type: "ball",
                        ...ball.toObject()
                    }));

                    ws.lastSentSeq = ball.seq;
                }

                // Send live balls that arrived during replay
                ws.pendingBalls.sort((a, b) => a.seq - b.seq);

                for (const ball of ws.pendingBalls) {
                    if (ball.seq <= ws.lastSentSeq) continue;

                    ws.send(JSON.stringify({
                        type: "ball",
                        ...ball
                    }));

                    ws.lastSentSeq = ball.seq;
                }

                ws.pendingBalls = [];
                ws.isReplaying = false;

                console.log(
                    `Replay completed for ${matchId}. Last sequence: ${ws.lastSentSeq}`
                );

            } catch (error) {
                console.error("Ball replay error:", error.message);

                if (ws.readyState === WebSocket.OPEN) {
                    ws.close(1011, "Unable to replay balls");
                }
            }
        };

        replayMissedBalls();

        ws.on("close", () => {
            ws.pendingBalls = [];
            ws.isReplaying = false;

            console.log(`Fan disconnected from match ${matchId}`);
        });

        ws.on("error", (error) => {
            console.error(
                `WebSocket client error for ${matchId}:`,
                error.message
            );
        });
    });

    server.once("close", () => {
        wss.close();
    });

    return wss;
};

// Broadcast a newly generated ball
const broadcastBall = (ball) => {
    if (!wss) return;

    const ballData = ball.toObject ? ball.toObject() : ball;

    wss.clients.forEach((client) => {
        if (
            client.readyState !== WebSocket.OPEN ||
            client.matchId !== ball.matchId
        ) {
            return;
        }

        // Hold live updates until replay is complete
        if (client.isReplaying) {
            client.pendingBalls.push(ballData);
            return;
        }

        if (ball.seq <= client.lastSentSeq) return;

        sendBall(client, ballData);
    });
};

const broadcastChatMessage = (chatMessage) => {
    if (!wss) return;

    const messageData = chatMessage.toObject
        ? chatMessage.toObject()
        : chatMessage;

    const message = JSON.stringify({
        type: "chat",
        ...messageData
    });

    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.matchId === messageData.matchId
        ) {
            client.send(message);
        }
    });
};

const broadcastPredictionSettled = ({
    matchId,
    cycle,
    innings,
    over
}) => {
    if (!wss) return;

    const message = JSON.stringify({
        type: "prediction_settled",
        matchId,
        cycle,
        innings,
        over
    });

    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.matchId === matchId
        ) {
            client.send(message);
        }
    });
};

const broadcastCommentaryUpdate = ({
    matchId,
    cycle,
    seq,
    commentary
}) => {
    if (!wss) return;

    const message = JSON.stringify({
        type: "commentary",
        matchId,
        cycle,
        seq,
        commentary
    });

    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.matchId === matchId
        ) {
            client.send(message);
        }
    });
};

module.exports = {
    initializeWebSocket,
    broadcastBall,
    broadcastChatMessage,
    broadcastPredictionSettled,
    broadcastCommentaryUpdate
};
