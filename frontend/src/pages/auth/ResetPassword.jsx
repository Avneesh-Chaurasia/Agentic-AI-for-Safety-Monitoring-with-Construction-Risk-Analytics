import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import "../../styles/auth.css";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess(false);

    if (!token) {
      setError("The reset link is missing or invalid.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // TODO: Connect to the Node.js password-reset API.
      // Send { token, password } to the backend.
      setError(
        "Password reset is not connected yet. Please configure the authentication API."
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
        {success ? (
          <CheckCircle2 size={25} />
        ) : (
          <ShieldCheck size={25} />
        )}
      </div>

      <span className="auth-eyebrow">ACCOUNT SECURITY</span>
      <h2>Reset your password</h2>
      <p className="auth-description">
        Choose a new password for your ConstructSafe AI account.
      </p>

      {success ? (
        <div className="auth-success-message" role="status">
          <CheckCircle2 size={18} />
          Password reset successfully. You can now sign in.
          <Link to="/signin">Sign in</Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="new-password">New password</label>

          <div className="auth-input-wrapper">
            <LockKeyhole size={18} />
            <input
              id="new-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <label htmlFor="confirm-password">Confirm new password</label>

          <div className="auth-input-wrapper">
            <LockKeyhole size={18} />
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Enter your password again"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
            <button
              type="button"
              className="auth-password-toggle"
              onClick={() =>
                setShowConfirmPassword((value) => !value)
              }
              aria-label={
                showConfirmPassword ? "Hide password" : "Show password"
              }
            >
              {showConfirmPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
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
            {loading ? "Updating password..." : "Reset password"}
          </button>
        </form>
      )}

      <p className="auth-bottom-text">
        Remember your password? <Link to="/signin">Sign in</Link>
      </p>
    </section>
  );
}
