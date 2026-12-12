import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import NavBar from "../components/NavBar";
import AuthModal from "../components/AuthModal";
import { useAuth } from "../lib/auth";
export default function Splash() {
  const [showAuth, setShowAuth] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="page">
      <NavBar />
      <main className="release-readable">
        <p className="release-eyebrow">Welcome to Pulse</p>
        <h1>A question is a good place to start.</h1>
        <p>
          Explore freely. Sign in when you want to submit a response and keep
          your question history.
        </p>
        <div className="release-actions">
          <Link className="release-primary" to="/feed">
            Explore questions →
          </Link>
          {user ? (
            <Link className="release-secondary" to="/my-pulses">
              My Pulses
            </Link>
          ) : (
            <button
              className="release-secondary"
              onClick={() => setShowAuth(true)}
            >
              Sign in or register
            </button>
          )}
        </div>
        <div className="release-notice">
          <h2>Your perspective, at your pace.</h2>
          <p>
            Try an answer before signing in. Nothing is submitted until you
            choose to cast your vote.
          </p>
          <Link to="/verify">About identity verification →</Link>
        </div>
      </main>
      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={() => navigate("/feed")}
        />
      )}
    </div>
  );
}
