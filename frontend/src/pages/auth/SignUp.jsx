import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
  Building2,
  BriefcaseBusiness,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import "../../styles/auth.css";

export default function SignUp() {
  const navigate = useNavigate();
  const { signUp } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [employeeRole, setEmployeeRole] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!companyName.trim()) {
      setError("Please enter your company name.");
      return;
    }

    if (!employeeRole) {
      setError("Please select your employee role.");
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
      await signUp({
        name: name.trim(),
        email: email.trim(),
        company_name: companyName.trim(),
        employee_role: employeeRole,
        password,
      });

      navigate("/signin", {
        replace: true,
        state: {
          registered: true,
          message: "New registration successful. Please sign in.",
        },
      });
    } catch (err) {
      setError(err.message || "Unable to create your account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-card">
      <div className="auth-card-icon">
        <ShieldCheck size={25} />
      </div>

      <span className="auth-eyebrow">GET STARTED</span>
      <h2>Create your account</h2>

      <p className="auth-description">
        Set up your workspace for smarter construction safety management.
      </p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-form-grid">

          {/* Full name */}
          <div className="auth-field">
            <label htmlFor="signup-name">Full name</label>
            <div className="auth-input-wrapper">
              <UserRound size={18} />
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </div>
          </div>

          {/* Work email */}
          <div className="auth-field">
            <label htmlFor="signup-email">Work email</label>
            <div className="auth-input-wrapper">
              <Mail size={18} />
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Company */}
          <div className="auth-field">
            <label htmlFor="signup-company">Company name</label>
            <div className="auth-input-wrapper">
              <Building2 size={18} />
              <input
                id="signup-company"
                name="companyName"
                type="text"
                autoComplete="organization"
                placeholder="Enter company name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Employee role */}
          <div className="auth-field">
            <label htmlFor="signup-role">Employee role</label>
            <div className="auth-input-wrapper">
              <BriefcaseBusiness size={18} />
              <select
                id="signup-role"
                name="employeeRole"
                value={employeeRole}
                onChange={(e) => setEmployeeRole(e.target.value)}
                required
              >
                <option value="" disabled>Select your role</option>
                <option value="Admin">Admin</option>
                <option value="Project Manager">Project Manager</option>
                <option value="Site Manager">Site Manager</option>
                <option value="Safety Officer">Safety Officer</option>
                <option value="Safety Engineer">Safety Engineer</option>
                <option value="Site Supervisor">Site Supervisor</option>
                <option value="Engineer">Engineer</option>
                <option value="Contractor">Contractor</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Password */}
          <div className="auth-field auth-field-full">
            <label htmlFor="signup-password">Password</label>
            <div className="auth-input-wrapper">
              <LockKeyhole size={18} />
              <input
                id="signup-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Confirm password */}
          <div className="auth-field auth-field-full">
            <label htmlFor="signup-confirm-password">Confirm password</label>
            <div className="auth-input-wrapper">
              <LockKeyhole size={18} />
              <input
                id="signup-confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Enter password again"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={
                  showConfirmPassword ? "Hide password" : "Show password"
                }
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

        </div>

        {error && (
          <p className="auth-error-message" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="auth-submit-button"
          disabled={loading}
        >
          {loading ? "Creating account..." : "Create account"}
          {!loading && <ArrowRight size={17} />}
        </button>
      </form>

      <p className="auth-bottom-text">
        Already have an account? <Link to="/signin">Sign in</Link>
      </p>
    </section>
  );
}
