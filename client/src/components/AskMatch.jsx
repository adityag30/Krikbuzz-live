
import { useState } from "react";
import { Bot, Send, LoaderCircle } from "lucide-react";
import api from "../services/api";
import "./AskMatch.css";

function AskMatch({ matchId }) {
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleAsk = async (e) => {
        e.preventDefault();

        if (!question.trim() || loading) return;

        setLoading(true);
        setError("");
        setAnswer("");

        try {
            const response = await api.post(
                `/matches/${matchId}/ask`,
                { question: question.trim() }
            );

            setAnswer(response.data.answer);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to get an answer. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="ask-match">
            <div className="ask-header">
                <Bot size={24} />
                <div>
                    <h2>Ask the Match</h2>
                    <p>Your AI-powered cricket assistant</p>
                </div>
            </div>

            <form className="ask-form" onSubmit={handleAsk}>
                <label htmlFor="ask-match-question" className="visually-hidden">
                    Match question
                </label>
                <input
                    id="ask-match-question"
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask something about this match..."
                    maxLength={500}
                />

                <button type="submit" disabled={loading || !question.trim()}>
                    {loading ? (
                        <LoaderCircle size={18} className="ask-spinner" />
                    ) : (
                        <Send size={18} />
                    )}
                    {loading ? "Thinking..." : "Ask"}
                </button>
            </form>

            {error && (
                <p className="ask-error" role="alert">
                    {error}
                </p>
            )}

            {answer && (
                <div className="ask-answer" role="status">
                    <strong>AI Match Assistant</strong>
                    <p>{answer}</p>
                </div>
            )}
        </section>
    );
}

export default AskMatch;
