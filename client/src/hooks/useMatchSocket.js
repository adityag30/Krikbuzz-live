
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
        let reconnectTimer;
        let shouldReconnect = true;

        lastSeqRef.current = initialSeq || 0;

        const connect = () => {
            const url =
                `ws://localhost:5000/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`;

            socket = new WebSocket(url);

            socket.onopen = () => {
                console.log("WebSocket connected");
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
                } catch (error) {
                    console.error("WebSocket message error:", error);
                }
            };

            socket.onerror = (error) => {
                console.error("WebSocket error:", error);
            };

            socket.onclose = () => {
                setConnectionStatus("disconnected");

                if (shouldReconnect) {
                    reconnectTimer = setTimeout(() => {
                        setConnectionStatus("connecting");
                        connect();
                    }, 2000);
                }
            };
        };

        connect();

        return () => {
            shouldReconnect = false;
            clearTimeout(reconnectTimer);

            if (socket) {
                socket.close();
            }
        };
    }, [matchId, initialSeq]);

    return connectionStatus;
}

export default useMatchSocket;
