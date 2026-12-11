import React, { useState } from "react";
import { api } from "../api";
import { TicketIcon, UsersIcon, AlertCircleIcon } from "./Icons";

export default function AuthScreen({ onLoginSuccess, showToast }) {
  const [role, setRole] = useState("attendee"); // 'attendee' or 'team'
  const [isRegistering, setIsRegistering] = useState(false); // for attendee registration

  // Attendee login / register fields
  const [attendeeEmail, setAttendeeEmail] = useState("");
  const [attendeePassword, setAttendeePassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Team login fields
  const [teamIdentifier, setTeamIdentifier] = useState("");
  const [teamPassword, setTeamPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const clearError = () => {
    if (error) setError("");
  };

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setIsRegistering(false);
    setError("");
  };

  const handleToggleRegister = (registerMode) => {
    setIsRegistering(registerMode);
    setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (role === "team") {
        const res = await api.login("team", teamIdentifier, teamPassword);
        showToast("success", res.message || "Logged in as Event Team!");
        onLoginSuccess(res.user);
      } else {
        const res = await api.login("attendee", attendeeEmail, attendeePassword);
        showToast("success", res.message || "Welcome back, " + res.user.full_name);
        onLoginSuccess(res.user);
      }
    } catch (err) {
      setError(err.message || "Invalid credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.register({
        full_name: fullName,
        email: attendeeEmail,
        phone: phone,
        password: attendeePassword,
      });
      showToast("success", res.message || "Registration successful!");
      // Automatically log the user in
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const renderErrorAlert = () =>
    error ? (
      <div className="auth-error-alert" role="alert">
        <AlertCircleIcon size={17} />
        <span>{error}</span>
      </div>
    ) : null;

  const hasError = Boolean(error);

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-header">
          <div className="auth-logo-box">
            <TicketIcon size={28} />
          </div>
          <h2>TixPulse</h2>
          <p className="auth-subtitle">Event Ticketing &amp; Booking Platform</p>
        </div>

        {/* Role Switcher Pills */}
        <div className="auth-role-tabs">
          <button
            type="button"
            className={`auth-role-btn ${role === "attendee" ? "active" : ""}`}
            onClick={() => handleRoleSwitch("attendee")}
          >
            <UsersIcon size={16} />
            <span>Attendee</span>
          </button>
          <button
            type="button"
            className={`auth-role-btn ${role === "team" ? "active" : ""}`}
            onClick={() => handleRoleSwitch("team")}
          >
            <TicketIcon size={16} />
            <span>Event Team</span>
          </button>
        </div>

        {/* Forms */}
        {role === "team" ? (
          /* Event Team Login Form */
          <form onSubmit={handleLogin} className="auth-form">
            <div className="form-group">
              <label>Username or Email</label>
              <input
                type="text"
                required
                placeholder="e.g. admin or team@eventflow.com"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={teamIdentifier}
                onChange={(e) => {
                  clearError();
                  setTeamIdentifier(e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                required
                placeholder="Enter team password"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={teamPassword}
                onChange={(e) => {
                  clearError();
                  setTeamPassword(e.target.value);
                }}
              />
            </div>

            {renderErrorAlert()}

            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Signing in..." : "Sign In as Event Team"}
            </button>
          </form>
        ) : isRegistering ? (
          /* Attendee Registration Form */
          <form onSubmit={handleRegister} className="auth-form">
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Kasun Perera"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={fullName}
                onChange={(e) => {
                  clearError();
                  setFullName(e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                required
                placeholder="e.g. yourname@example.com"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={attendeeEmail}
                onChange={(e) => {
                  clearError();
                  setAttendeeEmail(e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                required
                placeholder="e.g. 0712345678"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={phone}
                onChange={(e) => {
                  clearError();
                  setPhone(e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <label>Create Password</label>
              <input
                type="password"
                required
                placeholder="Minimum 4 characters"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={attendeePassword}
                onChange={(e) => {
                  clearError();
                  setAttendeePassword(e.target.value);
                }}
              />
            </div>

            {renderErrorAlert()}

            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Creating Account..." : "Create Attendee Account"}
            </button>

            <div className="auth-toggle-link">
              Already have an account?{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => handleToggleRegister(false)}
              >
                Sign In
              </button>
            </div>
          </form>
        ) : (
          /* Attendee Login Form */
          <form onSubmit={handleLogin} className="auth-form">
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                required
                placeholder="e.g. kasun.perera@example.com"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={attendeeEmail}
                onChange={(e) => {
                  clearError();
                  setAttendeeEmail(e.target.value);
                }}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                required
                placeholder="Enter your password"
                className={`form-input ${hasError ? "form-input-error" : ""}`}
                value={attendeePassword}
                onChange={(e) => {
                  clearError();
                  setAttendeePassword(e.target.value);
                }}
              />
            </div>

            {renderErrorAlert()}

            <button type="submit" className="btn btn-primary auth-submit-btn" disabled={loading}>
              {loading ? "Signing in..." : "Sign In to Book Tickets"}
            </button>

            <div className="auth-toggle-link">
              New attendee?{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => handleToggleRegister(true)}
              >
                Register here
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
