import "./Match.css";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import BallFeed from "../components/BallFeed";

import api from "../services/api";
import ScoreCard from "../components/ScoreCard";
import useMatchSocket from "../hooks/useMatchSocket";

function Match() {
    const { id } = useParams();

    const [match, setMatch] = useState(null);
    const [balls, setBalls] = useState([]);
    const [initialSeq, setInitialSeq] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Fetch initial match and ball history
    useEffect(() => {
        const fetchMatchData = async () => {
            try {
                const [matchResponse, ballsResponse] =
                    await Promise.all([
                        api.get("/matches"),
                        api.get(`/matches/${id}/balls?since=0`)
                    ]);

                const selectedMatch =
                    matchResponse.data.matches.find(
                        item => item.matchId === id
                    );

                if (!selectedMatch) {
                    throw new Error("Match not found");
                }

                const fetchedBalls =
                    ballsResponse.data.balls || [];

                setMatch(selectedMatch);
                setBalls(fetchedBalls);

                const latestSeq = fetchedBalls.reduce(
                    (latest, ball) => Math.max(latest, ball.seq),
                    0
                );

                setInitialSeq(latestSeq);

            } catch (err) {
                console.error("Match fetch error:", err);

                setError(
                    err.response?.data?.message ||
                    err.message ||
                    "Unable to load match"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchMatchData();
    }, [id]);

    // Handle every new ball received through WebSocket
    const handleNewBall = useCallback((newBall) => {
        setBalls(previousBalls => {
            if (previousBalls.some(ball => ball.seq === newBall.seq)) {
                return previousBalls;
            }

            return [...previousBalls, newBall];
        });
    }, []);

    // Connect only after initial ball history is loaded
    const connectionStatus = useMatchSocket(
        initialSeq === null ? null : id,
        initialSeq,
        handleNewBall
    );

    if (loading) {
        return <p>Loading match...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }

    const inningsBalls = balls.filter(
        ball => ball.innings === match.currentInnings
    );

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

    const overs =
        `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

    const runRate = legalBalls === 0
        ? "0.00"
        : (totalRuns / (legalBalls / 6)).toFixed(2);

    const scoreData = {
        ...match,
        innings1: {
            runs: match.currentInnings === 1 ? totalRuns : 0,
            wickets: match.currentInnings === 1 ? wickets : 0,
            overs: match.currentInnings === 1 ? overs : "0.0",
            runRate: match.currentInnings === 1 ? runRate : "0.00"
        },
        innings2: {
            runs: match.currentInnings === 2 ? totalRuns : 0,
            wickets: match.currentInnings === 2 ? wickets : 0,
            overs: match.currentInnings === 2 ? overs : "0.0",
            runRate: match.currentInnings === 2 ? runRate : "0.00"
        }
    };

    return (
        <main className="match-page">
            <h1>Match Centre</h1>

            <p className="match-venue">
                {match.venue} | {match.matchType}
            </p>

            <p className="connection-status">
                <span className={`connection-dot ${connectionStatus}`} />
                {connectionStatus === "connected"
                    ? "Live updates connected"
                    : connectionStatus === "connecting"
                    ? "Connecting to live updates..."
                    : "Reconnecting to live updates..."}
            </p>

            <ScoreCard match={scoreData} />
            <BallFeed balls={inningsBalls} />
        </main>
    );
}

export default Match;
