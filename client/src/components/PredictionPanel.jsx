
import { useState } from "react";
import api from "../services/api";
import "./PredictionPanel.css";

function PredictionPanel({ matchId, currentInnings }) {
    const [innings, setInnings] = useState(currentInnings);
    const [over, setOver] = useState("");
    const [bucket, setBucket] = useState("0-5");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        if (over === "" || Number(over) < 0) {
            setMessage("Please enter a valid over number.");
            return;
        }

        setLoading(true);

        try {
            const response = await api.post(
                `/matches/${matchId}/predictions`,
                {
                    innings: Number(innings),
                    over: Number(over),
                    bucket
                }
            );

            setMessage(
                response.data.message ||
                "Prediction submitted successfully!"
            );

            setOver("");
        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to submit prediction."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="prediction-panel">
            <h2>Predict the Over</h2>
            <p>Guess the total runs scored in an over.</p>

            <form onSubmit={handleSubmit}>
                <label htmlFor="prediction-innings">Innings</label>

                <select
                    id="prediction-innings"
                    value={innings}
                    onChange={(e) => setInnings(e.target.value)}
                >
                    <option value={1}>1st Innings</option>
                    <option value={2}>2nd Innings</option>
                </select>

                <label htmlFor="prediction-over">
                    Over Number (0-based)
                </label>

                <input
                    id="prediction-over"
                    type="number"
                    min="0"
                    max="19"
                    value={over}
                    onChange={(e) => setOver(e.target.value)}
                    placeholder="Enter over index (0-19)"
                    required
                />

                <label
                    id="prediction-bucket-label"
                    htmlFor="prediction-bucket"
                >
                    Predicted Runs
                </label>

                <div
                    id="prediction-bucket"
                    className="bucket-options"
                    role="group"
                    aria-labelledby="prediction-bucket-label"
                >
                    {["0-5", "6-10", "11+"].map((option) => (
                        <button
                            type="button"
                            key={option}
                            className={
                                bucket === option ? "selected" : ""
                            }
                            aria-pressed={bucket === option}
                            onClick={() => setBucket(option)}
                        >
                            {option}
                        </button>
                    ))}
                </div>

                <button
                    type="submit"
                    className="prediction-submit"
                    disabled={loading}
                >
                    {loading ? "Submitting..." : "Submit Prediction"}
                </button>
            </form>

            {message && (
                <p className="prediction-message" role="status">
                    {message}
                </p>
            )}
        </section>
    );
}

export default PredictionPanel;
