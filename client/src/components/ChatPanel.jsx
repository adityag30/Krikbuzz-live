import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";
import useMatchSocket from "../hooks/useMatchSocket";
import "./ChatPanel.css";

function ChatPanel({ matchId }) {
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const messagesEndRef = useRef(null);

    // Fetch existing chat history
    useEffect(() => {
        const fetchMessages = async () => {
            try {
                const response = await api.get(
                    `/matches/${matchId}/chat`
                );

                setMessages(response.data.messages || []);
            } catch {
                setError("Unable to load chat messages.");
            } finally {
                setLoading(false);
            }
        };

        fetchMessages();
    }, [matchId]);

    // Handle incoming WebSocket chat messages
    
    const handleSocketMessage = useCallback((message) => {
        if (message.type !== "chat") return;
    
        // Backend sends chat fields directly, not inside message.data
        const newMessage = message.data || message;
    
        if (!newMessage._id) return;
    
        setMessages((previous) => {
            const exists = previous.some(
                (item) => item._id === newMessage._id
            );
    
            if (exists) return previous;
    
            return [...previous, newMessage];
        });
    }, []);
    

    // NOTE: This hook currently handles ball events only.
    const connectionStatus = useMatchSocket(
        matchId,
        0,
        handleSocketMessage
    );
    // Chat-specific WebSocket handling will be added in the next step.

    // Send chat message
    const handleSend = async (e) => {
        e.preventDefault();

        if (!text.trim() || sending) return;

        setSending(true);
        setError("");

        try {
            const response = await api.post(
                `/matches/${matchId}/chat`,
                { text: text.trim() }
            );

            const savedMessage = response.data.chat;

            if (savedMessage && typeof savedMessage === "object") {
                setMessages(previous => {
                    const exists = previous.some(
                        item => item._id === savedMessage._id
                    );

                    if (exists) return previous;

                    return [...previous, savedMessage];
                });
            }

            setText("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to send message."
            );
        } finally {
            setSending(false);
        }
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages]);

    return (
        <section className="chat-panel">
            <h2>Fan Chat</h2>
            <p
                className="chat-connection"
                role="status"
                aria-live="polite"
            >
                {connectionStatus === "connected"
                    ? "● Live chat connected"
                    : "● Connecting to live chat..."}
            </p>
            <div className="chat-messages">
                {loading ? (
                    <p>Loading messages...</p>
                ) : messages.length === 0 ? (
                    <p className="chat-empty">
                        No messages yet. Start the conversation!
                    </p>
                ) : (
                    messages.map((message, index) => (
                        <div
                            className="chat-message"
                            key={message._id || index}
                        >
                            <strong>{message.userName}</strong>
                            <p>{message.text}</p>
                        </div>
                    ))
                )}

                <div ref={messagesEndRef} />
            </div>

            {error && (
                <p className="chat-error" role="alert">
                    {error}
                </p>
            )}

            <form className="chat-form" onSubmit={handleSend}>
                <label htmlFor="chat-message" className="visually-hidden">
                    Chat message
                </label>
                <input
                    id="chat-message"
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Share your thoughts..."
                    maxLength={500}
                />

                <button type="submit" disabled={sending || !text.trim()}>
                    {sending ? "Sending..." : "Send"}
                </button>
            </form>
        </section>
    );
}

export default ChatPanel;
