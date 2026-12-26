
import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";

import api from "../services/api";
import "./Leaderboard.css";

function Leaderboard({ matchId, refreshKey = 0 }) {
    const [players, setPlayers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchLeaderboard = async () => {
            try {
                const response = await api.get(
                    `/matches/${matchId}/leaderboard`
                );

                setPlayers(response.data.leaderboard || []);
            } catch (err) {
                console.error("Leaderboard error:", err);
                setError("Unable to load leaderboard.");
            } finally {
                setLoading(false);
            }
        };

        fetchLeaderboard();
    }, [matchId, refreshKey]);

    if (loading) return <p>Loading leaderboard...</p>;
    if (error) return <p>{error}</p>;

    return (
        <section className="leaderboard">
            <div className="leaderboard-heading">
                <Trophy size={25} />
                <h2>Prediction Leaderboard</h2>
            </div>

            {players.length === 0 ? (
                <p className="empty-leaderboard">
                    No predictions yet. Be the first to participate!
                </p>
            ) : (
                <div className="leaderboard-table-wrapper">
                    <table>
                        <thead>
                            <tr>
                                <th>Rank</th>
                                <th>Player</th>
                                <th>Predictions</th>
                                <th>Exact</th>
                                <th>Points</th>
                            </tr>
                        </thead>

                        <tbody>
                            {players.map((player, index) => (
                                <tr key={player.userId || index}>
                                    <td>#{player.rank}</td>
                                    <td>{player.name}</td>
                                    <td>{player.predictionsCount}</td>
                                    <td>{player.correctPredictions}</td>
                                    <td className="leaderboard-points">
                                        {player.totalPoints}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export default Leaderboard;
