
import { Link, useNavigate } from "react-router-dom";
import { Activity, LogIn, UserPlus, LogOut } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "./Navbar.css";

function Navbar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <nav className="navbar">
            <Link to="/" className="nav-logo">
                <Activity size={26} />
                <span>
                    KRIKBUZZ <span className="logo-highlight">LIVE</span>
                </span>
            </Link>

            <div className="nav-links">
                <Link to="/">Home</Link>

                {user ? (
                    <>
                        <span className="nav-user">
                            Hi, {user.name}
                        </span>

                        <button
                            className="nav-logout"
                            onClick={handleLogout}
                        >
                            <LogOut size={17} />
                            Logout
                        </button>
                    </>
                ) : (
                    <>
                        <Link to="/login">
                            <LogIn size={17} />
                            Login
                        </Link>

                        <Link to="/signup" className="nav-signup">
                            <UserPlus size={17} />
                            Sign Up
                        </Link>
                    </>
                )}
            </div>
        </nav>
    );
}

export default Navbar;
