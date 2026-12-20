
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import "../../styles/auth.css";

// Keep Google Identity Services initialized across component remounts.
let initializedGoogleClientId = null;
let activeGoogleCallback = null;

export default function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();

  const { signIn, signInWithGoogle } = useAuth();

  const googleButtonRef = useRef(null);
  const rememberMeRef = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);

  const [successMessage, setSuccessMessage] = useState(
    location.state?.message || ""
  );

  rememberMeRef.current = rememberMe;

  const destination = "/dashboard";

  // Keep the latest callback available to Google's SDK.
  const handleGoogleCredential = useCallback(
    async (response) => {
      if (!response?.credential) {
        setError("Google did not return an authentication credential.");
        return;
      }

      setError("");
      setSuccessMessage("");
      setLoading(true);

      try {
        await signInWithGoogle({
          credential: response.credential,
          rememberMe: rememberMeRef.current,
        });

        setGoogleModalOpen(false);
        navigate(destination, { replace: true });
      } catch (err) {
        setError(
          err.message || "Google sign-in failed. Please try again."
        );
      } finally {
        setLoading(false);
      }
    },
    [signInWithGoogle, navigate, destination]
  );

  // Keep the callback current even if the component re-renders.
  activeGoogleCallback = handleGoogleCredential;

  // Initialize and render Google's official button when the modal opens.
  useEffect(() => {
    if (!googleModalOpen) return;

    let cancelled = false;

    const initializeGoogle = () => {
      if (cancelled || !googleButtonRef.current) return;

      const googleId = window.google?.accounts?.id;

      if (!googleId) {
        setError("Google sign-in could not be loaded. Please refresh the page.");
        return;
      }

      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

      if (!clientId) {
        setError("Google Client ID is missing from frontend/.env.");
        return;
      }

      const container = googleButtonRef.current;

      // Avoid duplicate initialization, including React Strict Mode remounts.
      if (initializedGoogleClientId !== clientId) {
        googleId.initialize({
          client_id: clientId,
          callback: (response) => {
            activeGoogleCallback?.(response);
          },
          use_fedcm_for_button: true,
        });

        initializedGoogleClientId = clientId;
      }

      // Re-render the official button into the current modal container.
      container.innerHTML = "";

      googleId.renderButton(container, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: Math.min(container.clientWidth || 320, 360),
        logo_alignment: "left",
      });
    };

    const script = document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]'
    );

    if (window.google?.accounts?.id) {
      initializeGoogle();
    } else if (script) {
      script.addEventListener("load", initializeGoogle);

      if (script.dataset.loaded === "true") {
        initializeGoogle();
      }
    } else {
      setError("Google Identity Services script is missing from index.html.");
    }

    return () => {
      cancelled = true;
      script?.removeEventListener("load", initializeGoogle);
    };
  }, [googleModalOpen]);

  // Remove the success message from navigation state after displaying it.
  useEffect(() => {
    if (!location.state?.message) return;

    navigate(location.pathname, {
      replace: true,
      state: location.state.from
        ? { from: location.state.from }
        : null,
    });
  }, []);

  // Normal email/password sign-in.
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccessMessage("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      await signIn({
        email: email.trim(),
        password,
        rememberMe,
      });

      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const openGoogleModal = () => {
    setError("");
    setSuccessMessage("");
    setGoogleModalOpen(true);
  };

  const closeGoogleModal = () => {
    if (loading) return;
    setGoogleModalOpen(false);
    setError("");
  };

  return (
    <>
      <section className="auth-card auth-signin-card">
        {/* Heading */}
        <div className="auth-signin-heading">
          <div className="auth-card-icon">
            <ShieldCheck size={25} />
          </div>

          <span className="auth-eyebrow">WELCOME BACK</span>

          <h2>Sign in to your workspace</h2>

          <p className="auth-description">
            Your construction safety workspace is waiting.
            Sign in to continue monitoring and managing site safety.
          </p>
        </div>

        {/* Success feedback */}
        {successMessage && (
          <p className="auth-success-message" role="status">
            <ShieldCheck size={16} />
            {successMessage}
          </p>
        )}

        {/* Email and password form */}
        <form
          className="auth-form auth-signin-form"
          onSubmit={handleSubmit}
        >
          <div className="auth-field">
            <label htmlFor="signin-email">
              Work email address
            </label>

            <div className="auth-input-wrapper">
              <Mail size={19} />

              <input
                id="signin-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <div className="auth-label-row">
              <label htmlFor="signin-password">
                Password
              </label>

              <Link to="/forgot-password">
                Forgot password?
              </Link>
            </div>

            <div className="auth-input-wrapper">
              <LockKeyhole size={19} />

              <input
                id="signin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={19} />
                ) : (
                  <Eye size={19} />
                )}
              </button>
            </div>
          </div>

          {/* Remember me */}
          <div className="auth-remember-row">
            <label htmlFor="signin-remember">
              <input
                id="signin-remember"
                name="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span>Remember me</span>
            </label>

            <span className="auth-session-note">
              Keep me signed in
            </span>
          </div>

          {error && (
            <p className="auth-error-message" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit-button auth-signin-submit"
            disabled={loading}
          >
            <span>
              {loading ? "Signing in..." : "Sign in to workspace"}
            </span>

            {!loading && <ArrowRight size={18} />}
          </button>
        </form>

        {/* Google sign-in */}
        <div className="auth-divider" aria-hidden="true">
          <span>OR CONTINUE WITH</span>
        </div>

        <button
          type="button"
          className="auth-google-trigger"
          onClick={openGoogleModal}
          disabled={loading}
        >
          <span className="auth-google-logo">G</span>
          <span>Continue with Google</span>
        </button>

        {/* Registration link */}
        <p className="auth-bottom-text">
          Don't have an account?{" "}
          <Link to="/signup">Create your account</Link>
        </p>
      </section>

      {/* Google account selection modal */}
      <div
        className={`google-modal-overlay ${
          googleModalOpen ? "is-open" : ""
        }`}
        aria-hidden={!googleModalOpen}
        onMouseDown={(event) => {
          if (
            event.target === event.currentTarget &&
            !loading
          ) {
            closeGoogleModal();
          }
        }}
      >
        <div
          className="google-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-modal-title"
        >
          <button
            type="button"
            className="google-modal-close"
            onClick={closeGoogleModal}
            disabled={loading}
            aria-label="Close Google sign-in"
          >
            <X size={19} />
          </button>

          <div className="google-modal-icon">
            <ShieldCheck size={27} />
          </div>

          <span className="auth-eyebrow">
            CONSTRUCTSAFE AI
          </span>

          <h3 id="google-modal-title">
            Continue with Google
          </h3>

          <p className="google-modal-description">
            Choose your Google account to securely access your workspace.
          </p>

          {error && (
            <p className="auth-error-message" role="alert">
              {error}
            </p>
          )}

          <div
            className={`google-official-button ${
              loading ? "is-loading" : ""
            }`}
            ref={googleButtonRef}
            aria-label="Google account sign-in"
          />

          {loading && (
            <p className="google-modal-loading" role="status">
              Signing you in...
            </p>
          )}

          <p className="google-modal-footer">
            Secure sign-in powered by Google
          </p>
        </div>
      </div>
    </>
  );
}
