
import "./BallFeed.css";

function BallFeed({ balls }) {
    const recentBalls = [...balls]
        .sort((a, b) => b.seq - a.seq)
        .slice(0, 12);

    const getBallLabel = (ball) => {
        if (ball.isWicket) return "W";
        if (ball.extraType === "wide") return "WD";
        if (ball.extraType === "no-ball") return "NB";

        return ball.runs === 0 ? "•" : ball.runs;
    };

    const getBallClass = (ball) => {
        if (ball.isWicket) return "wicket";
        if (ball.runs === 4) return "four";
        if (ball.runs === 6) return "six";
        if (!ball.isLegal) return "extra";

        return "normal";
    };

    return (
        <section className="ball-feed">
            <h2>Ball-by-Ball Commentary</h2>

            {recentBalls.length === 0 ? (
                <p className="empty-feed">Waiting for deliveries...</p>
            ) : (
                <div className="ball-list">
                    {recentBalls.map((ball) => (
                        <div className="ball-item" key={ball.seq}>
                            <div className="ball-info">
                                <span className="ball-over">
                                    {ball.over + 1}.{ball.ballInOver}
                                </span>

                                <span className={`ball-result ${getBallClass(ball)}`}>
                                    {getBallLabel(ball)}
                                </span>
                            </div>

                            <p>{ball.commentary}</p>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

export default BallFeed;
