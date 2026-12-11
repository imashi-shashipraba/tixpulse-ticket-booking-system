import React, { useState, useEffect } from "react";
import EventsTab from "./components/EventsTab";
import AttendeesTab from "./components/AttendeesTab";
import TicketsTab from "./components/TicketsTab";
import AttendeePortal from "./components/AttendeePortal";
import AuthScreen from "./components/AuthScreen";
import {
  TicketIcon,
  CalendarIcon,
  UsersIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  XIcon,
} from "./components/Icons";
import "./App.css";

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem("ticket_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState("events");
  const [attendeeSubTab, setAttendeeSubTab] = useState("events");
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4000);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    localStorage.setItem("ticket_user", JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem("ticket_user");
    showToast("success", "You have been logged out.");
  };

  return (
    <div className="app-layout">
      {/* Toast Notification Container */}
      {toast && (
        <div className="toast-container">
          <div className={`toast toast-${toast.type}`}>
            {toast.type === "success" ? (
              <CheckCircleIcon size={18} />
            ) : (
              <AlertCircleIcon size={18} />
            )}
            <span>{toast.message}</span>
            <button
              className="toast-close"
              onClick={() => setToast(null)}
              aria-label="Close"
            >
              <XIcon size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="nav-brand">
            <div className="brand-icon-box">
              <TicketIcon size={20} />
            </div>
            <div className="brand-text">
              <h1>TixPulse</h1>
              <span className="brand-subtitle">
                Event Ticketing &amp; Booking Platform
              </span>
            </div>
          </div>

          {/* Centered Navigation Pills */}
          {currentUser && (
            <nav className="nav-center-tabs">
              {currentUser.role === "team" ? (
                <>
                  <button
                    className={`nav-tab-pill ${activeTab === "events" ? "active" : ""}`}
                    onClick={() => setActiveTab("events")}
                  >
                    <CalendarIcon size={15} />
                    <span>Events</span>
                  </button>
                  <button
                    className={`nav-tab-pill ${activeTab === "attendees" ? "active" : ""}`}
                    onClick={() => setActiveTab("attendees")}
                  >
                    <UsersIcon size={15} />
                    <span>Attendees</span>
                  </button>
                  <button
                    className={`nav-tab-pill ${activeTab === "tickets" ? "active" : ""}`}
                    onClick={() => setActiveTab("tickets")}
                  >
                    <TicketIcon size={15} />
                    <span>Ticket Bookings</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    className={`nav-tab-pill ${attendeeSubTab === "events" ? "active" : ""}`}
                    onClick={() => setAttendeeSubTab("events")}
                  >
                    <CalendarIcon size={15} />
                    <span>Browse Events</span>
                  </button>
                  <button
                    className={`nav-tab-pill ${attendeeSubTab === "bookings" ? "active" : ""}`}
                    onClick={() => setAttendeeSubTab("bookings")}
                  >
                    <TicketIcon size={15} />
                    <span>My Bookings</span>
                  </button>
                </>
              )}
            </nav>
          )}

          <div className="nav-right-items">
            {currentUser && (
              <>
                <div className="user-profile-badge">
                  <span className="user-avatar">
                    {currentUser.full_name?.charAt(0) || "U"}
                  </span>
                  <div className="user-info">
                    <span className="user-name">{currentUser.full_name}</span>
                    <span className={`user-role role-${currentUser.role}`}>
                      {currentUser.role === "team" ? "Event Team" : "Attendee"}
                    </span>
                  </div>
                </div>
                <button
                  className="btn-logout"
                  onClick={handleLogout}
                  title="Log Out"
                >
                  Log Out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* If not logged in, show AuthScreen */}
      {!currentUser ? (
        <AuthScreen onLoginSuccess={handleLoginSuccess} showToast={showToast} />
      ) : currentUser.role === "team" ? (
        /* EVENT MANAGEMENT TEAM DASHBOARD */
        <main className="main-content">
          {activeTab === "events" && <EventsTab showToast={showToast} />}
          {activeTab === "attendees" && <AttendeesTab showToast={showToast} />}
          {activeTab === "tickets" && <TicketsTab showToast={showToast} />}
        </main>
      ) : (
        /* ATTENDEE PORTAL */
        <main className="main-content">
          <AttendeePortal
            currentUser={currentUser}
            showToast={showToast}
            activeSubTab={attendeeSubTab}
            setActiveSubTab={setAttendeeSubTab}
          />
        </main>
      )}

      {/* Footer */}
      <footer className="footer">
        <div className="footer-inner">
          <p>© {new Date().getFullYear()} TixPulse · Secure Event Ticketing &amp; Booking</p>
        </div>
      </footer>
    </div>
  );
}
