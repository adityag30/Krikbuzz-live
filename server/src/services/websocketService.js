
const WebSocket = require("ws");
const Ball = require("../models/Ball");

let wss = null;

// Initialize WebSocket server
const initializeWebSocket = (server) => {
    wss = new WebSocket.Server({
        server,
        path: "/ws"
    });

    console.log("WebSocket server initialized on /ws");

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
                const missedBalls = await Ball.find({
                    matchId,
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
            console.log(`Fan disconnected from match ${matchId}`);
        });

        ws.on("error", (error) => {
            console.error("WebSocket client error:", error.message);
        });
    });

    return wss;
};

// Broadcast a newly generated ball
const broadcastBall = (ball) => {
    if (!wss) return;

    const ballData = ball.toObject();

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

        client.send(JSON.stringify({
            type: "ball",
            ...ballData
        }));

        client.lastSentSeq = ball.seq;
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

module.exports = {
    initializeWebSocket,
    broadcastBall,
    broadcastChatMessage
};
