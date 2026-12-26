
import "./LiveIndicator.css";

function LiveIndicator({ status = "live" }) {
    const isLive = status === "live";

    return (
        <span className={`live-indicator ${isLive ? "live" : "offline"}`}>
            <span className="live-dot"></span>
            {isLive ? "LIVE" : status.toUpperCase()}
        </span>
    );
}

export default LiveIndicator;
