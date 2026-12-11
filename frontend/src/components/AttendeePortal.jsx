import React, { useState, useEffect } from "react";
import { api } from "../api";
import SeatPicker from "./SeatPicker";
import {
  CalendarIcon,
  TicketIcon,
  MapPinIcon,
  ClockIcon,
  SearchIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  CheckCircleIcon,
  DollarIcon,
  UsersIcon,
} from "./Icons";

export default function AttendeePortal({
  currentUser,
  showToast,
  activeSubTab: externalSubTab,
  setActiveSubTab: setExternalSubTab,
}) {
  const [internalSubTab, setInternalSubTab] = useState("events");
  const activeSubTab = externalSubTab !== undefined ? externalSubTab : internalSubTab;
  const setActiveSubTab = setExternalSubTab || setInternalSubTab;
  const [events, setEvents] = useState([]);
  const [myTickets, setMyTickets] = useState([]); // Grouped bookings per event
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // Booking Modal State (Multiple Seats Selection)
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedEventForBooking, setSelectedEventForBooking] = useState(null);
  const [eventBookedSeats, setEventBookedSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]); // array of selected seat IDs
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  const [loadingSeats, setLoadingSeats] = useState(false);

  // Manage Bookings / Seats Modal State
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [managingBooking, setManagingBooking] = useState(null);
  const [switchingTicketId, setSwitchingTicketId] = useState(null);
  const [newSeatSelection, setNewSeatSelection] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [eventsData, ticketsData] = await Promise.all([
        api.getEvents(search),
        api.getTickets(currentUser.id, true), // grouped = true
      ]);
      setEvents(eventsData);
      setMyTickets(ticketsData);

      // Keep managingBooking fresh if modal is currently open
      if (managingBooking) {
        const updated = ticketsData.find((b) => b.event_id === managingBooking.event_id);
        if (updated) {
          setManagingBooking(updated);
        } else {
          setManageModalOpen(false);
          setManagingBooking(null);
        }
      }
    } catch (err) {
      showToast("error", err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search]);

  const loadSeatsForEvent = async (eventId) => {
    if (!eventId) return;
    setLoadingSeats(true);
    try {
      const tickets = await api.getEventTickets(eventId);
      const booked = tickets
        .filter((t) => t.payment_status !== "Cancelled")
        .map((t) => t.seat_number);
      setEventBookedSeats(booked);
    } catch {
      setEventBookedSeats([]);
    } finally {
      setLoadingSeats(false);
    }
  };

  // Open booking modal for a specific event
  const handleOpenBooking = async (ev) => {
    setSelectedEventForBooking(ev);
    setSelectedSeats([]);
    setPaymentStatus("Paid");
    setBookingModalOpen(true);
    loadSeatsForEvent(ev.event_id);
  };

  // Toggle seat selection for multiple seats
  const handleToggleSeat = (seatId) => {
    setSelectedSeats((prev) =>
      prev.includes(seatId)
        ? prev.filter((s) => s !== seatId)
        : [...prev, seatId].sort()
    );
  };

  const handleClearSeats = () => {
    setSelectedSeats([]);
  };

  // Submit multi-seat booking
  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (selectedSeats.length === 0) {
      showToast("error", "Please select at least one seat on the seat map.");
      return;
    }
    try {
      await api.createTicket({
        event_id: selectedEventForBooking.event_id,
        attendee_id: currentUser.id,
        seat_numbers: selectedSeats,
        payment_status: paymentStatus,
      });
      const count = selectedSeats.length;
      showToast(
        "success",
        `🎉 Successfully booked ${count} seat${count > 1 ? "s" : ""} (${selectedSeats.join(", ")})!`
      );
      setBookingModalOpen(false);
      setSelectedSeats([]);
      loadData();
      setActiveSubTab("bookings");
    } catch (err) {
      showToast("error", err.message || "Booking failed");
    }
  };

  // Open Manage Seats Modal for an existing booking group
  const handleOpenManageModal = (booking) => {
    setManagingBooking(booking);
    setSwitchingTicketId(null);
    setNewSeatSelection("");
    setManageModalOpen(true);
    loadSeatsForEvent(booking.event_id);
  };

  const handleCloseManageModal = () => {
    setManageModalOpen(false);
    setManagingBooking(null);
    setSwitchingTicketId(null);
    setNewSeatSelection("");
  };

  // Start switching an individual seat
  const handleStartSwitchSeat = (ticket) => {
    setSwitchingTicketId(ticket.ticket_id);
    setNewSeatSelection(ticket.seat_number);
  };

  // Confirm switching seat
  const handleConfirmSwitchSeat = async (ticketId) => {
    if (!newSeatSelection.trim()) {
      showToast("error", "Please select an available seat.");
      return;
    }
    try {
      await api.updateTicket({
        ticket_id: ticketId,
        seat_number: newSeatSelection.trim().toUpperCase(),
      });
      showToast("success", `Seat changed to ${newSeatSelection.toUpperCase()}!`);
      setSwitchingTicketId(null);
      setNewSeatSelection("");
      loadSeatsForEvent(managingBooking.event_id);
      loadData();
    } catch (err) {
      showToast("error", err.message || "Failed to change seat");
    }
  };

  // Cancel individual seat ticket
  const handleCancelSingleSeat = async (ticketId, seatNumber) => {
    if (!window.confirm(`Are you sure you want to cancel seat ${seatNumber}?`)) {
      return;
    }
    try {
      await api.deleteTicket(ticketId);
      showToast("success", `Seat ${seatNumber} cancelled successfully.`);
      loadSeatsForEvent(managingBooking.event_id);
      loadData();
    } catch (err) {
      showToast("error", err.message || "Failed to cancel ticket");
    }
  };

  // Cancel all seats for this event (group booking cancellation)
  const handleCancelGroupBooking = async (booking) => {
    const seatList = booking.seats_list || booking.seat_numbers?.join(", ");
    if (
      !window.confirm(
        `Are you sure you want to cancel your entire booking for "${booking.event_title}"?\n\nThis will release all ${booking.total_tickets} seat(s) (${seatList}).`
      )
    ) {
      return;
    }
    try {
      await api.deleteGroupBooking(booking.event_id, currentUser.id);
      showToast("success", "Booking cancelled successfully.");
      if (manageModalOpen && managingBooking?.group_id === booking.group_id) {
        handleCloseManageModal();
      }
      loadData();
    } catch (err) {
      showToast("error", err.message || "Failed to cancel booking");
    }
  };

  // Update payment status for all seats in this booking group (strictly all-or-nothing)
  const handleUpdateBookingPaymentStatus = async (newStatus) => {
    if (!managingBooking) return;
    try {
      await api.updateTicket({
        event_id: managingBooking.event_id,
        attendee_id: currentUser.id,
        payment_status: newStatus,
      });
      showToast("success", `Booking status updated to "${newStatus}" for all seats.`);
      await loadData();
    } catch (err) {
      showToast("error", err.message || "Failed to update payment status");
    }
  };

  // Filter only upcoming events for attendees
  const isFinished = (ev) => new Date(ev.event_date) < new Date();
  const upcomingEvents = events.filter((ev) => !isFinished(ev));

  // Calculations for attendee - strictly matching PAID bookings
  const myTotalEventsBooked = myTickets.length;
  const myTotalSeatsBooked = myTickets.reduce(
    (sum, b) => sum + (Number(b.total_tickets) || b.tickets?.length || 1),
    0
  );

  const myConfirmedSeats = myTickets.reduce((sum, b) => {
    const isPaid = String(b.payment_status).toLowerCase() === "paid";
    return sum + (isPaid ? (Number(b.total_tickets) || b.tickets?.length || 1) : 0);
  }, 0);

  const myTotalSpent = myTickets.reduce((sum, b) => {
    const isPaid = String(b.payment_status).toLowerCase() === "paid";
    return sum + (isPaid ? Number(b.total_amount || 0) : 0);
  }, 0);

  const totalBookingCost =
    selectedEventForBooking && selectedSeats.length > 0
      ? selectedSeats.length * Number(selectedEventForBooking.ticket_price || 0)
      : 0;

  return (
    <div className="tab-container">
      {/* Attendee Welcome Header */}
      <div className="attendee-welcome-banner">
        <div>
          <h2>Welcome, {currentUser.full_name}! 👋</h2>
          <p>Browse campus events, select multiple seats at once, and manage your tickets.</p>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Events Booked</span>
            <span className="metric-value">{myTotalEventsBooked}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-primary">
            <TicketIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Confirmed (Paid Seats)</span>
            <span className="metric-value text-success">{myConfirmedSeats}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-success">
            <CheckCircleIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Total Spent</span>
            <span className="metric-value text-primary">LKR {myTotalSpent.toFixed(2)}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-info">
            <DollarIcon size={24} />
          </div>
        </div>
      </div>

      {/* SUBTAB 1: BROWSE EVENTS */}
      {activeSubTab === "events" && (
        <div className="attendee-events-section">
          {/* Search toolbar */}
          <div className="action-bar">
            <div className="action-bar-title">
              <h2>Available Events</h2>
              <p>Click "Book Now" on any event to choose multiple seats for you and your friends.</p>
            </div>
            <div className="action-bar-controls">
              <div className="search-input-wrap">
                <SearchIcon className="search-icon" size={17} />
                <input
                  type="text"
                  placeholder="Search events or venues..."
                  className="search-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setSearch("")}
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Events Grid */}
          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Loading available events...</p>
            </div>
          ) : upcomingEvents.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon-wrap">
                <CalendarIcon size={32} />
              </div>
              <h4>No Events Found</h4>
              <p>There are no events matching your criteria at this moment.</p>
            </div>
          ) : (
            <div className="event-cards-grid">
              {upcomingEvents.map((ev) => {
                const total = Number(ev.total_seats || 30);
                const booked = Number(ev.booked_seats || 0);
                const available = Number(
                  ev.available_seats !== undefined ? ev.available_seats : total - booked
                );
                const isSoldOut = available <= 0;

                return (
                  <div key={ev.event_id} className="event-item-card">
                    <div className="event-item-header">
                      <span className="id-badge">EVT_{String(ev.event_id).padStart(2, "0")}</span>
                      <span className="status-pill status-upcoming">
                        <ClockIcon size={12} />
                        <span>Upcoming</span>
                      </span>
                    </div>

                    <h3 className="event-item-title">{ev.event_title}</h3>

                    <div className="event-item-details">
                      <div className="event-detail-row">
                        <CalendarIcon size={16} />
                        <span>
                          {new Date(ev.event_date).toLocaleString([], {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                      <div className="event-detail-row">
                        <MapPinIcon size={16} />
                        <span>{ev.venue}</span>
                      </div>

                      {/* Remaining Seats Indicator */}
                      <div className="seat-availability-badge-box">
                        <div className="seat-badge-text">
                          <span>Seats Available</span>
                          <strong className={isSoldOut ? "text-danger" : "text-success"}>
                            {available} / {total} Left
                          </strong>
                        </div>
                        <div className="seat-progress-bar">
                          <div
                            className={`seat-progress-fill ${
                              isSoldOut ? "fill-danger" : "fill-primary"
                            }`}
                            style={{ width: `${Math.min(100, (booked / total) * 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    <div className="event-item-footer">
                      <div className="event-ticket-price">
                        <span className="event-price-label">Ticket Price</span>
                        <span className="event-price-value">
                          LKR {Number(ev.ticket_price).toFixed(2)}
                        </span>
                      </div>

                      <button
                        className={`btn ${isSoldOut ? "btn-secondary" : "btn-primary"} event-book-btn`}
                        disabled={isSoldOut}
                        onClick={() => handleOpenBooking(ev)}
                      >
                        <TicketIcon size={16} />
                        <span>{isSoldOut ? "Sold Out" : "Book Now"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: MY BOOKINGS (CONSOLIDATED PER EVENT) */}
      {activeSubTab === "bookings" && (
        <div className="attendee-bookings-section">
          <div className="action-bar">
            <div className="action-bar-title">
              <h2>My Booked Tickets</h2>
              <p>
                Each event booking combines your selected seats into a single consolidated row. Click "Manage Seats" to change or release individual seats.
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => setActiveSubTab("events")}
            >
              <PlusIcon size={16} />
              <span>Book Another Event</span>
            </button>
          </div>

          <div className="table-card">
            {myTickets.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon-wrap">
                  <TicketIcon size={32} />
                </div>
                <h4>No Tickets Booked Yet</h4>
                <p>You haven't reserved any tickets yet. Browse available events and pick your seats!</p>
                <button
                  className="btn btn-primary"
                  onClick={() => setActiveSubTab("events")}
                >
                  <CalendarIcon size={16} />
                  <span>Browse Campus Events</span>
                </button>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>Booking Ref</th>
                      <th>Event</th>
                      <th>Venue</th>
                      <th>Date</th>
                      <th>Booked Seats</th>
                      <th>Total Price</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myTickets.map((b) => (
                      <tr key={b.group_id || `${b.event_id}_${b.attendee_id}`}>
                        {/* Booking Ref */}
                        <td>
                          <span className="id-badge">
                            {b.group_id || `BK-${b.event_id}-${currentUser.id}`}
                          </span>
                        </td>

                        {/* Event Title */}
                        <td>
                          <div className="cell-primary-text">{b.event_title}</div>
                        </td>

                        {/* Venue */}
                        <td>
                          <span className="chip chip-venue">
                            <MapPinIcon size={13} />
                            <span>{b.venue}</span>
                          </span>
                        </td>

                        {/* Date */}
                        <td>
                          <span className="chip">
                            {new Date(b.event_date).toLocaleDateString([], {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </td>

                        {/* Booked Seats (Consolidated Badges) */}
                        <td>
                          <div className="grouped-seats-cell">
                            <span className="seats-count-badge">
                              {b.total_tickets || b.seat_numbers?.length || 1} Seat{(b.total_tickets || 1) > 1 ? "s" : ""}
                            </span>
                            <div className="seats-badges-wrap">
                              {b.seat_numbers && b.seat_numbers.length > 0 ? (
                                b.seat_numbers.map((seat) => (
                                  <span key={seat} className="seat-badge">
                                    {seat}
                                  </span>
                                ))
                              ) : (
                                <span className="seat-badge">{b.seat_number || "General"}</span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Total Price */}
                        <td>
                          <span className="price-pill">
                            LKR {Number(b.total_amount || 0).toFixed(2)}
                          </span>
                          {(b.total_tickets || 1) > 1 && (
                            <div
                              style={{
                                fontSize: "0.8125rem",
                                color: "var(--text-body)",
                                marginTop: "3px",
                              }}
                            >
                              {b.total_tickets} × LKR {Number(b.ticket_price || 0).toFixed(2)}
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td>
                          {(() => {
                            const isPaid = String(b.payment_status).toLowerCase() === "paid";
                            return (
                              <span className={`status-pill ${isPaid ? "status-paid" : "status-pending"}`}>
                                {isPaid ? <CheckCircleIcon size={13} /> : <ClockIcon size={13} />}
                                <span>{isPaid ? "PAID" : "PENDING"}</span>
                              </span>
                            );
                          })()}
                        </td>

                        {/* Actions */}
                        <td>
                          <div className="actions-cell" style={{ justifyContent: "flex-end" }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenManageModal(b)}
                              title="Manage individual seats"
                            >
                              <EditIcon size={14} />
                              <span>Manage Seats</span>
                            </button>
                            <button
                              className="btn-icon-sm btn-icon-delete"
                              onClick={() => handleCancelGroupBooking(b)}
                              title="Cancel All Seats for this Event"
                              aria-label="Cancel All"
                            >
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: BOOK MULTIPLE SEATS */}
      {bookingModalOpen && selectedEventForBooking && (
        <div className="modal-backdrop" onClick={() => setBookingModalOpen(false)}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Reserve Tickets — Multi-Seat Selection</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginTop: "4px" }}>
                  Click multiple seats to book tickets for you and your group.
                </p>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setBookingModalOpen(false)}
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking}>
              <div className="modal-body">
                {/* Event Summary Banner */}
                <div className="info-banner">
                  <div className="info-banner-grid">
                    <div>
                      <p><strong>Event:</strong> {selectedEventForBooking.event_title}</p>
                      <p><strong>Venue:</strong> {selectedEventForBooking.venue}</p>
                    </div>
                    <div>
                      <p>
                        <strong>Price Per Ticket:</strong>{" "}
                        <span className="price-pill">
                          LKR {Number(selectedEventForBooking.ticket_price).toFixed(2)}
                        </span>
                      </p>
                      <p><strong>Attendee:</strong> {currentUser.full_name}</p>
                    </div>
                  </div>
                </div>

                {/* Interactive Multi-Seat Selector */}
                <div className="seat-selection-section">
                  <label className="section-subtitle">
                    Select Your Desired Seats (Click to Add / Remove):
                  </label>

                  {loadingSeats ? (
                    <div className="loading-state" style={{ padding: "2rem" }}>
                      <div className="loading-spinner"></div>
                      <p>Loading live seat map...</p>
                    </div>
                  ) : (
                    <SeatPicker
                      totalSeats={Number(selectedEventForBooking.total_seats || 30)}
                      bookedSeats={eventBookedSeats}
                      selectedSeats={selectedSeats}
                      multiple={true}
                      ticketPrice={selectedEventForBooking.ticket_price}
                      onToggleSeat={handleToggleSeat}
                      onClearSelection={handleClearSeats}
                    />
                  )}
                </div>

                <div className="form-group" style={{ marginTop: "1rem" }}>
                  <label>Payment Status</label>
                  <select
                    className="form-select"
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setBookingModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={selectedSeats.length === 0}
                >
                  {selectedSeats.length > 0
                    ? `Confirm & Book ${selectedSeats.length} Ticket${selectedSeats.length > 1 ? "s" : ""} (LKR ${totalBookingCost.toFixed(2)})`
                    : "Select Seats Above to Book"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: MANAGE SEATS FOR ATTENDEE */}
      {manageModalOpen && managingBooking && (
        <div className="modal-backdrop" onClick={handleCloseManageModal}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Manage Your Seats — {managingBooking.group_id || ""}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginTop: "4px" }}>
                  Change seats or release individual tickets for this booking.
                </p>
              </div>
              <button className="modal-close-btn" onClick={handleCloseManageModal}>
                <XIcon size={18} />
              </button>
            </div>

            <div className="modal-body">
              {/* Event details banner */}
              <div className="info-banner">
                <div className="info-banner-grid">
                  <div>
                    <p><strong>Event:</strong> {managingBooking.event_title}</p>
                    <p><strong>Venue:</strong> {managingBooking.venue}</p>
                  </div>
                  <div>
                    <p>
                      <strong>Date:</strong>{" "}
                      {new Date(managingBooking.event_date).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                    <p>
                      <strong>Total Price:</strong>{" "}
                      <span className="price-pill">
                        LKR {Number(managingBooking.total_amount).toFixed(2)}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Booking Payment Status Bar (Strict All-or-Nothing) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  background: "var(--bg-subtle)",
                  padding: "12px 16px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)",
                  marginTop: "12px",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-muted)", display: "block" }}>
                    Booking Payment Status
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                    {String(managingBooking.payment_status).toLowerCase() === "paid" ? (
                      <span className="status-pill status-paid">
                        <CheckCircleIcon size={13} />
                        <span>PAID</span>
                      </span>
                    ) : (
                      <span className="status-pill status-pending">
                        <ClockIcon size={13} />
                        <span>PENDING</span>
                      </span>
                    )}
                    <span style={{ fontSize: "0.875rem", color: "var(--text-body)" }}>
                      ({managingBooking.tickets?.length || 0} seats synchronized)
                    </span>
                  </div>
                </div>

                <div>
                  {String(managingBooking.payment_status).toLowerCase() === "paid" ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleUpdateBookingPaymentStatus("Pending")}
                      title="Switch entire booking to Pending"
                    >
                      <ClockIcon size={13} />
                      <span>Switch to Pending</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleUpdateBookingPaymentStatus("Paid")}
                      title="Mark entire booking as Paid"
                    >
                      <CheckCircleIcon size={13} />
                      <span>Mark as Paid</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Individual Seats Breakdown */}
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-main)" }}>
                  Your Booked Seats ({managingBooking.tickets?.length || 0})
                </h4>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginBottom: "10px" }}>
                  Change individual seat positions or release individual tickets. All seats share the booking payment status.
                </p>

                <div className="manage-seats-list">
                  {managingBooking.tickets?.map((t) => (
                    <div key={t.ticket_id} className="manage-seat-item">
                      <div className="manage-seat-info">
                        <span className="seat-badge" style={{ fontSize: "0.95rem", padding: "4px 10px" }}>
                          {t.seat_number}
                        </span>
                        <div>
                          <div style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text-main)" }}>
                            Ticket #TKT-{t.ticket_id}
                          </div>
                          <span
                            className={`status-pill status-${String(t.payment_status).toLowerCase()}`}
                            style={{ fontSize: "0.75rem", padding: "2px 8px", marginTop: "3px" }}
                          >
                            {t.payment_status}
                          </span>
                        </div>
                      </div>

                      <div className="manage-seat-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartSwitchSeat(t)}
                          title="Switch to another seat"
                        >
                          <EditIcon size={13} />
                          <span>Change Seat</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm btn-icon-delete"
                          onClick={() => handleCancelSingleSeat(t.ticket_id, t.seat_number)}
                          title="Cancel this seat"
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Inline Seat Switcher */}
                {switchingTicketId && (
                  <div className="switch-seat-box">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "8px",
                      }}
                    >
                      <strong style={{ fontSize: "0.85rem", color: "var(--primary)" }}>
                        Pick a New Seat for Ticket #{switchingTicketId}:
                      </strong>
                      <button
                        type="button"
                        className="clear-selection-btn"
                        onClick={() => {
                          setSwitchingTicketId(null);
                          setNewSeatSelection("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>

                    {loadingSeats ? (
                      <div className="loading-state" style={{ padding: "1rem" }}>
                        <div className="loading-spinner"></div>
                        <p>Loading available seats...</p>
                      </div>
                    ) : (
                      <SeatPicker
                        totalSeats={30}
                        bookedSeats={eventBookedSeats}
                        selectedSeats={[newSeatSelection]}
                        multiple={false}
                        currentSeat={
                          managingBooking.tickets.find((x) => x.ticket_id === switchingTicketId)
                            ?.seat_number || ""
                        }
                        onToggleSeat={(seat) => setNewSeatSelection(seat)}
                      />
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: "8px",
                        marginTop: "10px",
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSwitchingTicketId(null);
                          setNewSeatSelection("");
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={!newSeatSelection}
                        onClick={() => handleConfirmSwitchSeat(switchingTicketId)}
                      >
                        Confirm Seat {newSeatSelection}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ marginRight: "auto" }}
                onClick={() => handleCancelGroupBooking(managingBooking)}
              >
                <TrashIcon size={14} />
                <span>Cancel All Seats for this Event</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={handleCloseManageModal}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
