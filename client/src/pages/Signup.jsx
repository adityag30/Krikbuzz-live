import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./Signup.css";

function Signup() {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: ""
    });

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await api.post(
                "/auth/signup",
                formData
            );

            const { token, user } = response.data;

            login(token, user);

            navigate("/");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Signup failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="auth-container">
            <form className="auth-card" onSubmit={handleSubmit}>
                <UserPlus size={35} className="auth-icon" />

                <h1>Create Account</h1>
                <p>Join the Krikbuzz Live community</p>

                {error && (
                    <div className="auth-error" role="alert">
                        {error}
                    </div>
                )}

                <label htmlFor="signup-name">Full Name</label>
                <input
                    id="signup-name"
                    type="text"
                    name="name"
                    placeholder="Enter your name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                />

                <label htmlFor="signup-email">Email Address</label>
                <input
                    id="signup-email"
                    type="email"
                    name="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                />

                <label htmlFor="signup-password">Password</label>
                <input
                    id="signup-password"
                    type="password"
                    name="password"
                    placeholder="Create a password"
                    value={formData.password}
                    onChange={handleChange}
                    minLength={8}
                    required
                />

                <button type="submit" disabled={loading}>
                    {loading ? "Creating Account..." : "Sign Up"}
                </button>

                <div className="auth-footer">
                    Already have an account?{" "}
                    <Link to="/login">Login</Link>
                </div>
            </form>
        </main>
    );
}

export default Signup;

