import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import "../../styles/auth.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);

    try {
      // TODO: Connect to the Node.js password-reset API.
      // Do not claim an email was sent until the API confirms the request.
      setError(
        "Password recovery is not connected yet. Please try again after the authentication API is configured."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-card">
      <Link to="/signin" className="auth-back-link">
        <ArrowLeft size={16} />
        Back to sign in
      </Link>

      <div className="auth-card-icon">
        {message ? (
          <CheckCircle2 size={25} />
        ) : (
          <ShieldCheck size={25} />
        )}
      </div>

      <span className="auth-eyebrow">ACCOUNT RECOVERY</span>
      <h2>Forgot your password?</h2>
      <p className="auth-description">
        Enter the email address associated with your account to request
        a password reset link.
      </p>

      {message ? (
        <div className="auth-success-message" role="status">
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="recovery-email">Email address</label>

          <div className="auth-input-wrapper">
            <Mail size={18} />
            <input
              id="recovery-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          {error && (
            <p className="auth-error-message" role="alert">
              {error}
            </p>
          )}

          <button
            className="auth-submit-button"
            type="submit"
            disabled={loading}
          >
            {loading ? "Please wait..." : "Request reset link"}
          </button>
        </form>
      )}

      <p className="auth-bottom-text">
        Remember your password? <Link to="/signin">Sign in</Link>
      </p>
    </section>
  );
}
