import { createMatchSocket } from "../services/webSocket";
import { useEffect, useRef, useState } from "react";

function useMatchSocket(matchId, initialSeq, onNewBall) {
    const lastSeqRef = useRef(initialSeq || 0);
    const onNewBallRef = useRef(onNewBall);

    const [connectionStatus, setConnectionStatus] = useState("connecting");

    // Keep the latest callback without reconnecting the socket
    useEffect(() => {
        onNewBallRef.current = onNewBall;
    }, [onNewBall]);

    useEffect(() => {
        if (!matchId) return;

        let socket;
        let connectTimer;
        let reconnectTimer;
        let shouldReconnect = true;
        let reconnectAttempt = 0;

        lastSeqRef.current = initialSeq || 0;

        const connect = () => {
            connectTimer = setTimeout(() => {
                if (!shouldReconnect) return;

                socket = createMatchSocket(matchId, lastSeqRef.current);

                socket.onopen = () => {
                    reconnectAttempt = 0;
                    setConnectionStatus("connected");
                };

                socket.onmessage = (event) => {
                    try {
                        const message = JSON.parse(event.data);

                        if (message.type === "ball") {
                            if (message.seq <= lastSeqRef.current) return;

                            lastSeqRef.current = message.seq;
                            onNewBallRef.current?.(message);
                        }

                        if (message.type === "chat") {
                            onNewBallRef.current?.(message);
                        }
                    } catch (error) {
                        console.error("WebSocket message error:", error);
                    }
                };

                socket.onerror = (event) => {
                    console.error("WebSocket error:", {
                        url: socket.url,
                        readyState: socket.readyState,
                        event
                    });
                };

                socket.onclose = (event) => {
                    setConnectionStatus("disconnected");

                    console.warn("WebSocket closed:", {
                        url: socket.url,
                        code: event.code,
                        reason: event.reason,
                        wasClean: event.wasClean
                    });

                    if (!shouldReconnect) return;

                    const delay = Math.min(
                        1000 * (2 ** reconnectAttempt),
                        30000
                    );

                    reconnectAttempt += 1;

                    reconnectTimer = setTimeout(() => {
                        setConnectionStatus("connecting");
                        connect();
                    }, delay);
                };
            }, 0);
        };

        connect();

        return () => {
            shouldReconnect = false;
            clearTimeout(connectTimer);
            clearTimeout(reconnectTimer);

            if (
                socket &&
                socket.readyState !== WebSocket.CLOSED
            ) {
                socket.close();
            }
        };
    }, [matchId, initialSeq]);

    return connectionStatus;
}

export default useMatchSocket;
