
import "./ScoreCard.css";

function ScoreCard({ match }) {
    if (!match) return null;

    const currentInnings =
        match.currentInnings === 1
            ? match.innings1
            : match.innings2;

    return (
        <section className="score-card">
            <div className="score-card-header">
                <span>LIVE SCORE</span>
                <span className="score-status">
                    {match.status?.toUpperCase()}
                </span>
            </div>

            <div className="score-teams">
                <h2>{match.battingTeam}</h2>
                <span>vs</span>
                <h2>{match.bowlingTeam}</h2>
            </div>

            <div className="main-score">
                <h1>
                    {currentInnings.runs}/{currentInnings.wickets}
                </h1>
                <p>Overs: {currentInnings.overs}</p>
            </div>

            <div className="score-details">
                <div>
                    <span>Run Rate</span>
                    <strong>{currentInnings.runRate}</strong>
                </div>

                <div>
                    <span>Innings</span>
                    <strong>{match.currentInnings}</strong>
                </div>
            </div>
        </section>
    );
}

export default ScoreCard;
