
const WebSocket = require("ws");

const ws = new WebSocket(
    "ws://localhost:5000/ws?matchId=demo&since=0"
);

ws.on("open", () => {
    console.log("Connected to Krikbuzz WebSocket!");
});

ws.on("message", (data) => {
    const message = JSON.parse(data.toString());

    if (message.type === "connected") {
        console.log("Connection confirmed:", message);
    }

    if (message.type === "ball") {
        console.log("\nNEW BALL RECEIVED");
        console.log("Sequence:", message.seq);
        console.log("Runs:", message.runs);
        console.log("Wicket:", message.isWicket);
        console.log("Commentary:", message.commentary);
    }

    if (message.type === "chat") {
        console.log("\nNEW CHAT MESSAGE");
        console.log("User:", message.userName);
        console.log("Message:", message.text);
    }
});

ws.on("error", (error) => {
    console.error("WebSocket error:", error.message);
});

ws.on("close", () => {
    console.log("WebSocket connection closed.");
});
