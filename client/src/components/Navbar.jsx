
import { Link } from "react-router-dom";
import { Activity, LogIn, UserPlus } from "lucide-react";
import "./Navbar.css";

function Navbar() {
    return (
        <nav className="navbar">
            <Link to="/" className="nav-logo">
                <Activity size={26} />
                <span>KRIKBUZZ <span className="logo-highlight">LIVE</span></span>
            </Link>

            <div className="nav-links">
                <Link to="/">Home</Link>

                <Link to="/login" className="nav-login">
                    <LogIn size={17} />
                    Login
                </Link>

                <Link to="/signup" className="nav-signup">
                    <UserPlus size={17} />
                    Sign Up
                </Link>
            </div>
        </nav>
    );
}

export default Navbar;
