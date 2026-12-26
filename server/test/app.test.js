const {
    before,
    after,
    test
} = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const path = require("node:path");
const { once } = require("node:events");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const WebSocket = require("ws");

require("dotenv").config({
    path: path.join(__dirname, "..", ".env")
});

const serverRoot = path.join(__dirname, "..");
const PORT = 5055;
const baseUrl = `http://127.0.0.1:${PORT}`;
const wsUrl = `ws://127.0.0.1:${PORT}/ws`;

const {
    calculateInningsStats
} = require("../src/services/matchService");
const {
    getBallPosition,
    normalizeCycleSequences
} = require("../src/services/ballSimulator");
const {
    withOverLock
} = require("../src/services/overLockService");
const {
    isSafeCommentary,
    getRetryDelayMs,
    isRetryableCommentaryError
} = require("../src/services/commentaryService");
const {
    answerKnownQuestion
} = require("../src/services/askService");
const {
    settleOverPredictions
} = require("../src/services/predictionService");
const User = require("../src/models/User");
const Ball = require("../src/models/Ball");
const Prediction = require("../src/models/Prediction");

let serverProcess;
let serverOutput = "";

const wait = milliseconds =>
    new Promise(resolve => setTimeout(resolve, milliseconds));

const waitForHealth = async () => {
    for (let attempt = 0; attempt < 60; attempt += 1) {
        if (serverProcess.exitCode !== null) {
            throw new Error(
                `Server exited before health check:\n${serverOutput}`
            );
        }

        try {
            const response = await fetch(`${baseUrl}/api/health`);

            if (response.ok) {
                return;
            }
        } catch {
            // The server may still be connecting to MongoDB.
        }

        await wait(250);
    }

    throw new Error(`Server health check timed out:\n${serverOutput}`);
};

const requestJson = async (
    url,
    options = {}
) => {
    const response = await fetch(url, options);
    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    return {
        status: response.status,
        data
    };
};

const postJson = async (
    url,
    body,
    token
) => {
    const headers = {
        "Content-Type": "application/json"
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return await requestJson(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body)
    });
};

const connectWebSocket = async (since) => {
    const ws = new WebSocket(
        `${wsUrl}?matchId=demo&since=${since}`
    );
    const rows = [];

    ws.on("message", data => {
        const message = JSON.parse(data.toString());

        if (message.type === "ball") {
            rows.push(message);
        }
    });

    await new Promise((resolve, reject) => {
        ws.once("open", resolve);
        ws.once("error", reject);
    });

    return {
        ws,
        rows
    };
};

before(async () => {
    serverProcess = spawn(
        process.execPath,
        ["src/server.js"],
        {
            cwd: serverRoot,
            env: {
                ...process.env,
                PORT: String(PORT)
            },
            stdio: ["ignore", "pipe", "pipe"]
        }
    );

    serverProcess.stdout.on("data", data => {
        serverOutput += data.toString();
    });

    serverProcess.stderr.on("data", data => {
        serverOutput += data.toString();
    });

    await waitForHealth();
    await mongoose.connect(process.env.MONGODB_URI);
});

after(async () => {
    if (
        serverProcess &&
        serverProcess.exitCode === null
    ) {
        serverProcess.kill("SIGTERM");
        await once(serverProcess, "exit");
    }

    await mongoose.disconnect();
});

test("cricket scoring and over positioning are correct", () => {
    const stats = calculateInningsStats([
        {
            runs: 4,
            extras: 0,
            isLegal: true,
            isWicket: false
        },
        {
            runs: 0,
            extras: 1,
            isLegal: false,
            isWicket: false
        },
        {
            runs: 0,
            extras: 0,
            isLegal: true,
            isWicket: true
        }
    ]);

    assert.deepEqual(stats, {
        runs: 5,
        wickets: 1,
        legalBalls: 2,
        overs: "0.2",
        runRate: 15
    });

    assert.deepEqual(
        getBallPosition(5, false),
        { over: 0, ballInOver: 6 }
    );

    assert.deepEqual(
        getBallPosition(6, false),
        { over: 0, ballInOver: 6 }
    );

    assert.deepEqual(
        getBallPosition(6, true),
        { over: 1, ballInOver: 1 }
    );
});

test("ball sequence uniqueness is scoped to a match cycle", () => {
    const cycleSequenceIndex = Ball.schema.indexes().find(
        ([fields, options]) =>
            fields.matchId === 1 &&
            fields.cycle === 1 &&
            fields.seq === 1 &&
            options.unique === true
    );

    assert.ok(cycleSequenceIndex);
});

test("current-cycle sequence migration renumbers without deleting balls", async () => {
    const matchId = `migration-${Date.now()}`;
    const cycle = 7;

    await Ball.create([
        {
            matchId,
            cycle,
            seq: 10,
            innings: 1,
            over: 0,
            ballInOver: 1,
            battingTeam: "A",
            bowlingTeam: "B",
            runs: 1,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: false
        },
        {
            matchId,
            cycle,
            seq: 11,
            innings: 1,
            over: 0,
            ballInOver: 2,
            battingTeam: "A",
            bowlingTeam: "B",
            runs: 2,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: false
        }
    ]);

    const count = await normalizeCycleSequences(matchId, cycle);
    const sequences = await Ball.find({
        matchId,
        cycle
    })
        .sort({ seq: 1 })
        .select("seq")
        .lean();

    assert.equal(count, 2);
    assert.deepEqual(
        sequences.map(ball => ball.seq),
        [1, 2]
    );

    await Ball.deleteMany({ matchId });
});

test("over locks serialize simultaneous operations", async () => {
    let active = 0;
    let maximumActive = 0;

    await Promise.all(
        [1, 2, 3, 4].map(() =>
            withOverLock("test-over", async () => {
                active += 1;
                maximumActive = Math.max(maximumActive, active);
                await wait(10);
                active -= 1;
            })
        )
    );

    assert.equal(maximumActive, 1);
});

test("commentary safety and Ask Match answers are grounded", () => {
    assert.equal(
        isSafeCommentary("A 4-run boundary."),
        true
    );
    assert.equal(
        isSafeCommentary("IND are 10/2 now."),
        false
    );

    const answer = answerKnownQuestion(
        {
            currentInningsStats: {
                runs: 42,
                wickets: 3,
                overs: "5.2",
                runRate: 8.08
            },
            topScorer: {
                available: false,
                reason: "Player-level scoring data is unavailable"
            },
            mostBoundaries: {
                available: false,
                reason: "Player-level boundary data is unavailable"
            },
            recentBalls: []
        },
        "What is the current score?"
    );

    assert.equal(
        answer,
        "The current score is 42/3 after 5.2 overs."
    );

    const quotaError = {
        message: JSON.stringify({
            error: {
                code: 429,
                details: [{
                    retryDelay: "29.5s"
                }]
            }
        })
    };

    assert.equal(
        isRetryableCommentaryError(quotaError),
        true
    );
    assert.equal(
        getRetryDelayMs(quotaError),
        29500
    );
});

test("prediction settlement applies exact and adjacent points", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    const matchId = `test-${suffix}`;
    const users = await User.create([
        {
            name: "Exact User",
            email: `exact-${suffix}@example.com`,
            password: "unused",
            role: "fan"
        },
        {
            name: "Adjacent User",
            email: `adjacent-${suffix}@example.com`,
            password: "unused",
            role: "fan"
        }
    ]);

    await Ball.create([
        {
            matchId,
            seq: 1,
            cycle: 1,
            innings: 1,
            over: 0,
            ballInOver: 1,
            battingTeam: "A",
            bowlingTeam: "B",
            runs: 1,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: false
        },
        {
            matchId,
            seq: 2,
            cycle: 1,
            innings: 1,
            over: 0,
            ballInOver: 2,
            battingTeam: "A",
            bowlingTeam: "B",
            runs: 1,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: false
        },
        {
            matchId,
            seq: 3,
            cycle: 1,
            innings: 1,
            over: 0,
            ballInOver: 3,
            battingTeam: "A",
            bowlingTeam: "B",
            runs: 1,
            extras: 0,
            extraType: "none",
            isLegal: true,
            isWicket: false
        }
    ]);

    await Prediction.create([
        {
            userId: users[0]._id,
            matchId,
            cycle: 1,
            innings: 1,
            over: 0,
            bucket: "0-5"
        },
        {
            userId: users[1]._id,
            matchId,
            cycle: 1,
            innings: 1,
            over: 0,
            bucket: "6-10"
        }
    ]);

    await settleOverPredictions(
        matchId,
        1,
        0,
        1
    );

    const settled = await Prediction.find({
        matchId
    }).sort({ points: -1 });

    assert.equal(settled[0].result, "exact");
    assert.equal(settled[0].points, 10);
    assert.equal(settled[1].result, "adjacent");
    assert.equal(settled[1].points, 3);

    await Promise.all([
        Ball.deleteMany({ matchId }),
        Prediction.deleteMany({ matchId }),
        User.deleteMany({
            _id: { $in: users.map(user => user._id) }
        })
    ]);
});

test("API authentication, roles, predictions, ask and chat work", async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    const fanEmail = `fan-${suffix}@example.com`;
    const adminEmail = `admin-${suffix}@example.com`;

    const health = await requestJson(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(health.data, { status: "ok" });

    const signup = await postJson(
        `${baseUrl}/api/auth/signup`,
        {
            name: "Test Fan",
            email: fanEmail,
            password: "password123"
        }
    );
    assert.equal(signup.status, 201);

    const fanLogin = await postJson(
        `${baseUrl}/api/auth/login`,
        {
            email: fanEmail,
            password: "password123"
        }
    );
    assert.equal(fanLogin.status, 200);

    const fanForbidden = await postJson(
        `${baseUrl}/api/matches/demo/simulate`,
        {},
        fanLogin.data.token
    );
    assert.equal(fanForbidden.status, 403);

    const password = await bcrypt.hash("password123", 12);

    await User.updateOne(
        { email: adminEmail },
        {
            name: "Test Admin",
            email: adminEmail,
            password,
            role: "admin"
        },
        { upsert: true }
    );

    const adminLogin = await postJson(
        `${baseUrl}/api/auth/login`,
        {
            email: adminEmail,
            password: "password123"
        }
    );
    assert.equal(adminLogin.status, 200);

    const adminAllowed = await postJson(
        `${baseUrl}/api/matches/demo/simulate`,
        {},
        adminLogin.data.token
    );
    assert.equal(adminAllowed.status, 202);

    const match = await requestJson(
        `${baseUrl}/api/matches/demo`
    );
    assert.equal(match.status, 200);

    const predictionBody = {
        innings: match.data.currentInnings,
        over: 99,
        bucket: "11+"
    };

    const prediction = await postJson(
        `${baseUrl}/api/matches/demo/predictions`,
        predictionBody,
        fanLogin.data.token
    );
    assert.equal(prediction.status, 201);

    const duplicate = await postJson(
        `${baseUrl}/api/matches/demo/predictions`,
        predictionBody,
        fanLogin.data.token
    );
    assert.equal(duplicate.status, 400);

    const ask = await postJson(
        `${baseUrl}/api/matches/demo/ask`,
        {
            question: "What is the current score?"
        },
        fanLogin.data.token
    );
    assert.equal(ask.status, 200);
    assert.match(ask.data.answer, /current score/i);

    const chatResponses = await Promise.all(
        [1, 2, 3, 4, 5].map(index =>
            postJson(
                `${baseUrl}/api/matches/demo/chat`,
                {
                    text: `Test chat ${index}`
                },
                fanLogin.data.token
            )
        )
    );

    for (const chat of chatResponses) {
        assert.equal(chat.status, 201);
    }

    const rateLimited = await postJson(
        `${baseUrl}/api/matches/demo/chat`,
        {
            text: "Test chat 6"
        },
        fanLogin.data.token
    );
    assert.equal(rateLimited.status, 429);

    const rejected = await postJson(
        `${baseUrl}/api/matches/demo/chat`,
        {
            text: "I will kill you"
        },
        adminLogin.data.token
    );
    assert.equal(rejected.status, 422);

    const history = await requestJson(
        `${baseUrl}/api/matches/demo/chat`
    );
    assert.equal(history.status, 200);
    assert.ok(history.data.messages.length > 0);

    await User.deleteMany({
        email: { $in: [fanEmail, adminEmail] }
    });
});

test("50 WebSocket clients replay without loss or duplicates", async t => {
    const clients = await Promise.all(
        Array.from({ length: 50 }, () => connectWebSocket(0))
    );

    await wait(8000);

    const allSequences = clients.map(
        client => client.rows.map(message => message.seq)
    );

    for (const sequences of allSequences) {
        assert.ok(sequences.length > 0);
        assert.equal(
            sequences.length,
            new Set(sequences).size
        );
        assert.ok(
            sequences.every(
                (seq, index) =>
                    index === 0 || seq > sequences[index - 1]
            )
        );
    }

    const reference = allSequences[0].join(",");

    for (const sequences of allSequences.slice(1)) {
        assert.equal(sequences.join(","), reference);
    }

    t.diagnostic(
        `50-client replay: ${allSequences[0].length} ` +
        "ordered unique deliveries per client"
    );

    await Promise.all(
        clients.map(client =>
            new Promise(resolve => {
                client.ws.once("close", resolve);
                client.ws.close();
            })
        )
    );
});

test("WebSocket reconnection replay and live latency are correct", async t => {
    const first = await connectWebSocket(0);
    await wait(4500);

    const reconnectSince = first.rows.at(-1)?.seq || 0;
    first.ws.close();

    const reconnected = await connectWebSocket(reconnectSince);
    await wait(4500);

    const reconnectedSequences =
        reconnected.rows.map(message => message.seq);

    assert.ok(
        reconnectedSequences.every(
            seq => seq > reconnectSince
        )
    );
    assert.equal(
        reconnectedSequences.length,
        new Set(reconnectedSequences).size
    );

    reconnected.ws.close();

    const history = await requestJson(
        `${baseUrl}/api/matches/demo/balls?since=0`
    );
    const latestSeq = history.data.balls.at(-1)?.seq || 0;
    const live = await connectWebSocket(latestSeq);

    const liveMessage = await new Promise((resolve, reject) => {
        const timeout = setTimeout(
            () => reject(new Error("Live ball timeout")),
            5000
        );

        live.ws.on("message", data => {
            const message = JSON.parse(data.toString());

            if (message.type === "ball") {
                clearTimeout(timeout);
                resolve(message);
            }
        });
    });

    const latency =
        Date.now() - Date.parse(liveMessage.createdAt);

    assert.ok(latency < 1000);
    t.diagnostic(`Live WebSocket latency: ${latency} ms`);

    live.ws.close();
});

test("AI commentary failure does not corrupt the ball", () => {
    const script = `
        require('dotenv').config();
        process.env.GEMINI_API_KEY = 'invalid';
        const mongoose = require('mongoose');
        const Ball = require('./src/models/Ball');
        const { generateBallCommentary } =
            require('./src/services/commentaryService');

        mongoose.connect(process.env.MONGODB_URI)
            .then(async () => {
                const ball = await Ball.findOne({ matchId: 'demo' })
                    .sort({ seq: -1 });
                await Ball.updateOne(
                    { _id: ball._id },
                    { $set: { aiCommentaryStatus: 'pending' } }
                );
                const result = await generateBallCommentary(ball);
                const updated = await Ball.findOne({ _id: ball._id });
                console.log(JSON.stringify({
                    result,
                    status: updated.aiCommentaryStatus
                }));
                await mongoose.disconnect();
            })
            .catch(error => {
                console.error(error.message);
                process.exit(1);
            });
    `;

    const result = spawnSync(
        process.execPath,
        ["-e", script],
        {
            cwd: serverRoot,
            env: {
                ...process.env
            },
            encoding: "utf8"
        }
    );

    assert.equal(result.status, 0, result.stderr);

    const jsonLine = result.stdout
        .trim()
        .split(/\r?\n/)
        .find(line => line.startsWith("{"));

    assert.ok(jsonLine);
    assert.deepEqual(JSON.parse(jsonLine), {
        result: null,
        status: "failed"
    });
});
