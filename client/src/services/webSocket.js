
const configuredBaseUrl = import.meta.env.VITE_WS_URL;

const defaultBaseUrl = import.meta.env.DEV
    ? "ws://localhost:5000"
    : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`;

const WS_BASE_URL = (configuredBaseUrl || defaultBaseUrl).replace(/\/$/, "");

export function createMatchSocket(matchId, since = 0) {
    const url = `${WS_BASE_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;

    return new WebSocket(url);
}
