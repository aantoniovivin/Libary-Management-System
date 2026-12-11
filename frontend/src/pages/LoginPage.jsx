import { useState } from "react";
import { ArrowRight, BookOpen, LoaderCircle, Sparkles } from "lucide-react";
import api from "../api/axiosClient";

function LoginPage({ onLoginSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setNotice("");
    setIsSubmitting(true);
    try {
      if (isRegister) {
        const res = await api.post("/register", { username, password });
        setNotice(res.data.message);
        setIsRegister(false);
      } else {
        const res = await api.post("/login", { username, password });
        localStorage.setItem("token", res.data.access_token);
        localStorage.setItem("role", res.data.role);
        localStorage.setItem("username", res.data.username);
        onLoginSuccess(res.data.access_token, res.data.role, res.data.username);
      }
      setUsername("");
      setPassword("");
    } catch (error) {
      setErrorMessage(error.response?.data?.detail || "Authentication failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-brand">
            <span className="auth-brand-icon"><BookOpen size={22} /></span>
            <span>folio<span className="auth-brand-dot">.</span></span>
          </div>
          <div className="auth-story-copy">
            <span className="auth-kicker"><Sparkles size={15} /> A better way to manage your library</span>
            <h1>Make room for your next great read.</h1>
            <p>One calm place to organize books, keep loans moving, and help every reader find their next favorite.</p>
          </div>
          <div className="auth-story-foot">
            <span className="auth-story-mark"><BookOpen size={17} /></span>
            <span>Thoughtful tools for curious minds.</span>
          </div>
        </section>

        <section className="auth-card">
          <p className="eyebrow">{isRegister ? "JOIN THE LIBRARY" : "MEMBER ACCESS"}</p>
          <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
          <p className="auth-subtitle">
            {isRegister
              ? "Register as a student to browse and borrow books."
              : "Sign in to continue to your library workspace."}
          </p>
          {errorMessage && <p className="form-message auth-message" role="alert">{errorMessage}</p>}
          {notice && <p className="form-message success-message auth-message" role="status">{notice}</p>}
          <form onSubmit={handleSubmit} className="auth-form">
            <label>
              Username
              <input
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </label>
            <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <><LoaderCircle className="spin" size={18} /> Please wait...</>
              ) : (
                <>{isRegister ? "Create account" : "Sign in"} <ArrowRight size={17} /></>
              )}
            </button>
          </form>
          <p className="auth-switch">
            {isRegister ? "Already have an account?" : "New student?"}{" "}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setIsRegister(!isRegister);
                setErrorMessage("");
                setNotice("");
              }}
            >
              {isRegister ? "Sign in" : "Create an account"}
            </button>
          </p>
          <p className="auth-privacy">Your library account is private and secure.</p>
        </section>
      </div>
    </main>
  );
}

export default LoginPage;