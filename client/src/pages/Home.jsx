import { Link } from "react-router-dom";
import {
    Activity,
    Radio,
    Trophy,
    MessageCircle,
    Brain
} from "lucide-react";

import "./Home.css";

function Home() {
    return (
        <main className="home-container">

            <section className="hero-section">
                <div className="hero-badge">
                    <span className="pulse-dot"></span>
                    YOUR LIVE CRICKET DESTINATION
                </div>

                <h1>
                    Every Ball.
                    <span> Every Moment.</span>
                    <br />
                    Every Fan.
                </h1>

                <p>
                    Experience cricket in real time with live scores,
                    predictions, fan conversations and AI-powered insights.
                </p>

                <Link to="/match/demo" className="hero-button">
                    <Activity size={19} />
                    Enter Match Centre
                </Link>
            </section>

            <section className="live-match-section">
                <div className="section-heading">
                    <h2>Featured Match</h2>
                    <span className="live-label">
                        <span className="pulse-dot"></span>
                        LIVE DEMO
                    </span>
                </div>

                <div className="match-card">
                    <div className="match-card-top">
                        <span>INTERNATIONAL CRICKET</span>
                        <span>DEMO MATCH</span>
                    </div>

                    <div className="teams-container">
                        <div className="team">
                            <div className="team-icon">IND</div>
                            <h3>India</h3>
                        </div>

                        <span className="versus">VS</span>

                        <div className="team">
                            <div className="team-icon">AUS</div>
                            <h3>Australia</h3>
                        </div>
                    </div>

                    <p className="match-venue">
                        Melbourne Cricket Ground
                    </p>

                    <Link to="/match/demo" className="match-button">
                        View Live Match
                    </Link>
                </div>
            </section>

            <section className="features-section">
                <h2>More Than Just Cricket</h2>

                <div className="features-grid">
                    <div className="feature-card">
                        <Radio />
                        <h3>Live Updates</h3>
                        <p>Follow every delivery with real-time updates.</p>
                    </div>

                    <div className="feature-card">
                        <Trophy />
                        <h3>Predictions</h3>
                        <p>Predict match outcomes and compete for points.</p>
                    </div>

                    <div className="feature-card">
                        <MessageCircle />
                        <h3>Fan Chat</h3>
                        <p>Connect and discuss the game with other fans.</p>
                    </div>

                    <div className="feature-card">
                        <Brain />
                        <h3>Ask the Match</h3>
                        <p>Get AI-powered answers about match events.</p>
                    </div>
                </div>
            </section>

        </main>
    );
}

export default Home;

