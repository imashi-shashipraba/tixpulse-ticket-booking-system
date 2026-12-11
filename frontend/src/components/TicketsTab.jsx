import React, { useState, useEffect } from "react";
import { api } from "../api";
import SeatPicker from "./SeatPicker";
import {
  TicketIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  CheckCircleIcon,
  ClockIcon,
  DollarIcon,
  MapPinIcon,
  UsersIcon,
  CalendarIcon,
} from "./Icons";

export default function TicketsTab({ showToast }) {
  const [tickets, setTickets] = useState([]); // Grouped bookings
  const [events, setEvents] = useState([]);
  const [attendees, setAttendees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Booking Modal State (New Multiple-Seats Booking)
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [eventBookedSeats, setEventBookedSeats] = useState([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [bookForm, setBookForm] = useState({
    event_id: "",
    attendee_id: "",
    seat_numbers: [],
    payment_status: "Paid",
  });

  // Manage Group Booking Modal State
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [managingBooking, setManagingBooking] = useState(null);
  const [batchStatus, setBatchStatus] = useState("Paid");
  const [switchingTicketId, setSwitchingTicketId] = useState(null);
  const [newSeatSelection, setNewSeatSelection] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ticketData, eventData, attendeeData] = await Promise.all([
        api.getTickets(null, true), // grouped = true
        api.getEvents(),
        api.getAttendees(),
      ]);
      setTickets(ticketData);
      setEvents(eventData);
      setAttendees(attendeeData);

      // Keep managingBooking fresh if modal is currently open
      if (managingBooking) {
        const updated = ticketData.find(
          (b) =>
            b.event_id === managingBooking.event_id &&
            b.attendee_id === managingBooking.attendee_id
        );
        if (updated) {
          setManagingBooking(updated);
        } else {
          setManageModalOpen(false);
          setManagingBooking(null);
        }
      }

      if (eventData.length > 0 && !bookForm.event_id) {
        setBookForm((prev) => ({ ...prev, event_id: eventData[0].event_id }));
      }
      if (attendeeData.length > 0 && !bookForm.attendee_id) {
        setBookForm((prev) => ({ ...prev, attendee_id: attendeeData[0].attendee_id }));
      }
    } catch (err) {
      showToast?.("error", err.message || "Failed to load booking data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const loadSeatsForEvent = async (eventId) => {
    if (!eventId) return;
    setLoadingSeats(true);
    try {
      const tix = await api.getEventTickets(eventId);
      const booked = tix
        .filter((t) => t.payment_status !== "Cancelled")
        .map((t) => t.seat_number);
      setEventBookedSeats(booked);
    } catch {
      setEventBookedSeats([]);
    } finally {
      setLoadingSeats(false);
    }
  };

  // Open New Booking Modal
  const openBookModal = () => {
    const firstEventId = events[0]?.event_id || "";
    setBookForm({
      event_id: firstEventId,
      attendee_id: attendees[0]?.attendee_id || "",
      seat_numbers: [],
      payment_status: "Paid",
    });
    setBookModalOpen(true);
    if (firstEventId) {
      loadSeatsForEvent(firstEventId);
    }
  };

  const closeBookModal = () => {
    setBookModalOpen(false);
    setBookForm({
      event_id: "",
      attendee_id: "",
      seat_numbers: [],
      payment_status: "Paid",
    });
  };

  const handleBookEventChange = (newEid) => {
    setBookForm({ ...bookForm, event_id: newEid, seat_numbers: [] });
    loadSeatsForEvent(newEid);
  };

  const handleToggleBookSeat = (seatId) => {
    setBookForm((prev) => {
      const cur = prev.seat_numbers || [];
      return {
        ...prev,
        seat_numbers: cur.includes(seatId)
          ? cur.filter((s) => s !== seatId)
          : [...cur, seatId].sort(),
      };
    });
  };

  const handleClearBookSeats = () => {
    setBookForm((prev) => ({ ...prev, seat_numbers: [] }));
  };

  const handleSubmitNewBooking = async (e) => {
    e.preventDefault();
    if (!bookForm.seat_numbers || bookForm.seat_numbers.length === 0) {
      showToast?.("error", "Please select at least one seat on the seat map.");
      return;
    }
    try {
      await api.createTicket({
        event_id: parseInt(bookForm.event_id, 10),
        attendee_id: parseInt(bookForm.attendee_id, 10),
        seat_numbers: bookForm.seat_numbers,
        payment_status: bookForm.payment_status,
      });
      const count = bookForm.seat_numbers.length;
      showToast?.("success", `🎉 ${count} seat(s) booked successfully!`);
      closeBookModal();
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to book tickets");
    }
  };

  // Open Manage Group Booking Modal
  const openManageModal = (booking) => {
    setManagingBooking(booking);
    setBatchStatus(booking.payment_status === "Mixed" ? "Paid" : booking.payment_status);
    setSwitchingTicketId(null);
    setNewSeatSelection("");
    setManageModalOpen(true);
    loadSeatsForEvent(booking.event_id);
  };

  const closeManageModal = () => {
    setManageModalOpen(false);
    setManagingBooking(null);
    setSwitchingTicketId(null);
    setNewSeatSelection("");
  };

  // Batch update all tickets payment status for this booking
  const handleBatchStatusUpdate = async () => {
    if (!managingBooking) return;
    try {
      await api.updateTicket({
        event_id: managingBooking.event_id,
        attendee_id: managingBooking.attendee_id,
        payment_status: batchStatus,
      });
      showToast?.("success", `Payment status updated to "${batchStatus}" for all seats.`);
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to update payment status");
    }
  };

  // Toggle individual ticket payment status
  const handleToggleSingleStatus = async (ticketId, newStatus) => {
    try {
      await api.updateTicket({
        ticket_id: ticketId,
        payment_status: newStatus,
      });
      showToast?.("success", `Ticket status updated to "${newStatus}".`);
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to update ticket status");
    }
  };

  // Initiate seat switch for a single ticket
  const handleStartSwitchSeat = (ticket) => {
    setSwitchingTicketId(ticket.ticket_id);
    setNewSeatSelection(ticket.seat_number);
  };

  // Confirm seat switch for single ticket
  const handleConfirmSwitchSeat = async (ticketId) => {
    if (!newSeatSelection.trim()) {
      showToast?.("error", "Please select an available seat.");
      return;
    }
    try {
      await api.updateTicket({
        ticket_id: ticketId,
        seat_number: newSeatSelection.trim().toUpperCase(),
      });
      showToast?.("success", `Seat updated to ${newSeatSelection.toUpperCase()}!`);
      setSwitchingTicketId(null);
      setNewSeatSelection("");
      loadSeatsForEvent(managingBooking.event_id);
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to switch seat");
    }
  };

  // Delete individual seat ticket
  const handleDeleteSingleTicket = async (ticketId, seatNumber) => {
    if (!window.confirm(`Release seat ${seatNumber} (Ticket #${ticketId})?`)) {
      return;
    }
    try {
      await api.deleteTicket(ticketId);
      showToast?.("success", `Seat ${seatNumber} released successfully.`);
      loadSeatsForEvent(managingBooking.event_id);
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to cancel ticket");
    }
  };

  // Cancel entire group booking
  const handleDeleteGroup = async (booking) => {
    const seatList = booking.seats_list || booking.seat_numbers?.join(", ");
    if (
      !window.confirm(
        `Cancel entire booking (BK-${booking.event_id}-${booking.attendee_id}) for ${booking.attendee_name}?\n\nThis will release all ${booking.total_tickets} seat(s) (${seatList}).`
      )
    ) {
      return;
    }
    try {
      await api.deleteGroupBooking(booking.event_id, booking.attendee_id);
      showToast?.("success", "Group booking cancelled successfully.");
      if (manageModalOpen && managingBooking?.group_id === booking.group_id) {
        closeManageModal();
      }
      fetchData();
    } catch (err) {
      showToast?.("error", err.message || "Failed to cancel booking");
    }
  };

  // Helper to determine exact payment status for a grouped booking (strictly all-or-nothing)
  const getGroupPaymentInfo = (booking) => {
    const rawStatus = String(booking.payment_status || "Pending").toLowerCase();
    if (rawStatus === "paid") {
      return {
        status: "Paid",
        label: "PAID",
        badgeClass: "status-paid",
      };
    }
    if (rawStatus === "cancelled") {
      return {
        status: "Cancelled",
        label: "CANCELLED",
        badgeClass: "status-cancelled",
      };
    }
    return {
      status: "Pending",
      label: "PENDING",
      badgeClass: "status-pending",
    };
  };

  // Metrics across all individual tickets
  const totalBookingsCount = tickets.length;
  const totalSeatsCount = tickets.reduce((sum, b) => sum + (b.total_tickets || b.tickets?.length || 1), 0);

  const totalPaidSeats = tickets.reduce((sum, b) => {
    if (b.tickets && b.tickets.length > 0) {
      return sum + b.tickets.filter((t) => String(t.payment_status).toLowerCase() === "paid").length;
    }
    return sum + (String(b.payment_status).toLowerCase() === "paid" ? 1 : 0);
  }, 0);

  const totalPendingSeats = tickets.reduce((sum, b) => {
    if (b.tickets && b.tickets.length > 0) {
      return sum + b.tickets.filter((t) => String(t.payment_status).toLowerCase() === "pending").length;
    }
    return sum + (String(b.payment_status).toLowerCase() === "pending" ? 1 : 0);
  }, 0);

  const totalRevenue = tickets.reduce((sum, b) => {
    if (b.tickets && b.tickets.length > 0) {
      const paidInGroup = b.tickets.filter((t) => String(t.payment_status).toLowerCase() === "paid").length;
      return sum + paidInGroup * Number(b.ticket_price || 0);
    }
    return sum + (String(b.payment_status).toLowerCase() === "paid" ? Number(b.total_amount || b.ticket_price || 0) : 0);
  }, 0);

  // Filter bookings table
  const filteredTickets =
    statusFilter === "ALL"
      ? tickets
      : tickets.filter((b) => {
        const info = getGroupPaymentInfo(b);
        if (statusFilter === "PAID") return info.status === "Paid";
        if (statusFilter === "PENDING") return info.status === "Pending" || info.isPartial;
        if (statusFilter === "CANCELLED") return info.status === "Cancelled";
        return true;
      });

  const getInitials = (name) => {
    if (!name) return "T";
    const parts = name.trim().split(" ");
    return parts.length > 1
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : parts[0].substring(0, 2).toUpperCase();
  };

  const currentBookEvent = events.find((e) => String(e.event_id) === String(bookForm.event_id));

  return (
    <div className="tab-container">
      {/* Metrics Row */}
      <div className="metrics-grid grid-4">
        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Bookings / Attendees</span>
            <span className="metric-value">{totalBookingsCount}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-primary">
            <TicketIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Confirmed (Paid Seats)</span>
            <span className="metric-value text-success">{totalPaidSeats}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-success">
            <CheckCircleIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Pending Payments</span>
            <span className="metric-value text-warning">{totalPendingSeats}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-warning">
            <ClockIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Total Revenue</span>
            <span className="metric-value text-primary">
              LKR {totalRevenue.toFixed(2)}
            </span>
          </div>
          <div className="metric-icon-wrap metric-icon-info">
            <DollarIcon size={24} />
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="action-bar">
        <div className="action-bar-title">
          <h2>Grouped Ticket Bookings & Transactions</h2>
          <p>
            Consolidated bookings per attendee & event. Manage seats, adjust payment statuses, and issue group tickets.
          </p>
        </div>

        <div className="action-bar-controls">
          <select
            className="form-select"
            style={{ width: "auto", padding: "7px 16px", borderRadius: "var(--radius-full)" }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Bookings ({totalBookingsCount})</option>
            <option value="PAID">Paid Only</option>
            <option value="PENDING">Pending Only</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <button
            onClick={openBookModal}
            className="btn btn-primary"
            disabled={events.length === 0 || attendees.length === 0}
          >
            <PlusIcon size={18} />
            <span>Book Ticket</span>
          </button>
        </div>
      </div>

      {/* Grouped Bookings Table */}
      <div className="table-card">
        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Loading bookings & transactions...</p>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-wrap">
              <TicketIcon size={32} />
            </div>
            <h4>No Bookings Found</h4>
            <p>
              {statusFilter !== "ALL"
                ? `No ticket bookings found with status filter "${statusFilter}".`
                : "No tickets have been booked yet. Click 'Book New Ticket(s)' to reserve seats."}
            </p>
            {events.length > 0 && attendees.length > 0 && (
              <button onClick={openBookModal} className="btn btn-primary">
                <PlusIcon size={16} />
                <span>Book First Ticket</span>
              </button>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Event Details</th>
                  <th>Attendee</th>
                  <th>Reserved Seats</th>
                  <th>Total Price</th>
                  <th>Payment Status</th>
                  <th>Purchase Date</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((b) => (
                  <tr key={b.group_id || `${b.event_id}_${b.attendee_id}`}>
                    {/* Booking ID Badge */}
                    <td>
                      <span className="id-badge">{b.group_id || `BK-${b.event_id}-${b.attendee_id}`}</span>
                    </td>

                    {/* Event Details */}
                    <td>
                      <div>
                        <div className="cell-primary-text">{b.event_title}</div>
                        <div style={{ display: "flex", gap: "6px", marginTop: "4px" }}>
                          <span className="chip chip-venue" style={{ fontSize: "0.875rem" }}>
                            <MapPinIcon size={14} />
                            <span>{b.venue}</span>
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Attendee Details */}
                    <td>
                      <div className="cell-primary-text">
                        <span className="avatar-chip">{getInitials(b.attendee_name)}</span>
                        <div>
                          <div>{b.attendee_name}</div>
                          <div style={{ fontSize: "0.875rem", color: "var(--text-body)", fontWeight: "normal" }}>
                            {b.attendee_email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Consolidated Seats Badges */}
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

                    {/* Price with breakdown */}
                    <td>
                      <span className="price-pill">
                        LKR {Number(b.total_amount || 0).toFixed(2)}
                      </span>
                      {(b.total_tickets || 1) > 1 && (
                        <div style={{ fontSize: "0.8125rem", color: "var(--text-body)", marginTop: "3px" }}>
                          {b.total_tickets} × LKR {Number(b.ticket_price || 0).toFixed(2)}
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td>
                      {(() => {
                        const paymentInfo = getGroupPaymentInfo(b);
                        return (
                          <span className={`status-pill ${paymentInfo.badgeClass}`}>
                            {paymentInfo.status === "Paid" && <CheckCircleIcon size={13} />}
                            {paymentInfo.status === "Pending" && <ClockIcon size={13} />}
                            {paymentInfo.status === "Cancelled" && <XIcon size={13} />}
                            <span>{paymentInfo.label}</span>
                          </span>
                        );
                      })()}
                    </td>

                    {/* Date */}
                    <td>
                      <span className="chip">
                        {b.purchase_date
                          ? new Date(b.purchase_date).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                          : "—"}
                      </span>
                    </td>

                    {/* Actions */}
                    <td>
                      <div className="actions-cell" style={{ justifyContent: "flex-end" }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openManageModal(b)}
                          title="Manage Booking & Seats"
                        >
                          <EditIcon size={14} />
                          <span>Manage</span>
                        </button>
                        <button
                          className="btn-icon-sm btn-icon-delete"
                          onClick={() => handleDeleteGroup(b)}
                          title="Cancel Entire Booking"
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

      {/* MODAL 1: BOOK NEW TICKETS */}
      {bookModalOpen && (
        <div className="modal-backdrop" onClick={closeBookModal}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Book Ticket(s) for Attendee</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginTop: "4px" }}>
                  Select an event, choose an attendee, and pick multiple seats from the interactive map.
                </p>
              </div>
              <button className="modal-close-btn" onClick={closeBookModal}>
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitNewBooking}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Select Event</label>
                  <select
                    required
                    className="form-select"
                    value={bookForm.event_id}
                    onChange={(e) => handleBookEventChange(e.target.value)}
                  >
                    {events.map((ev) => (
                      <option key={ev.event_id} value={ev.event_id}>
                        {ev.event_title} ({ev.venue}) — LKR {Number(ev.ticket_price).toFixed(2)} (
                        {ev.available_seats !== undefined ? ev.available_seats : ev.total_seats || 30} seats left)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Select Attendee</label>
                  <select
                    required
                    className="form-select"
                    value={bookForm.attendee_id}
                    onChange={(e) => setBookForm({ ...bookForm, attendee_id: e.target.value })}
                  >
                    {attendees.map((att) => (
                      <option key={att.attendee_id} value={att.attendee_id}>
                        {att.full_name} ({att.email})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Interactive Multi-Seat Selector */}
                <div className="seat-selection-section">
                  <label className="section-subtitle">Select Desired Seat(s) From Map:</label>

                  {loadingSeats ? (
                    <div className="loading-state" style={{ padding: "2rem" }}>
                      <div className="loading-spinner"></div>
                      <p>Loading live seat map...</p>
                    </div>
                  ) : (
                    <SeatPicker
                      totalSeats={Number(currentBookEvent?.total_seats || 30)}
                      bookedSeats={eventBookedSeats}
                      selectedSeats={bookForm.seat_numbers}
                      multiple={true}
                      ticketPrice={currentBookEvent?.ticket_price}
                      onToggleSeat={handleToggleBookSeat}
                      onClearSelection={handleClearBookSeats}
                    />
                  )}
                </div>

                <div className="form-group" style={{ marginTop: "1rem" }}>
                  <label>Payment Status</label>
                  <select
                    required
                    className="form-select"
                    value={bookForm.payment_status}
                    onChange={(e) => setBookForm({ ...bookForm, payment_status: e.target.value })}
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeBookModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!bookForm.seat_numbers || bookForm.seat_numbers.length === 0}
                >
                  {bookForm.seat_numbers && bookForm.seat_numbers.length > 0
                    ? `Confirm ${bookForm.seat_numbers.length} Seat${bookForm.seat_numbers.length > 1 ? "s" : ""} Booking`
                    : "Select Seats Above"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: MANAGE GROUP BOOKING & INDIVIDUAL SEATS */}
      {manageModalOpen && managingBooking && (
        <div className="modal-backdrop" onClick={closeManageModal}>
          <div className="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Manage Booking {managingBooking.group_id || ""}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginTop: "4px" }}>
                  View, switch individual seats, or update payment statuses for this consolidated booking.
                </p>
              </div>
              <button className="modal-close-btn" onClick={closeManageModal}>
                <XIcon size={18} />
              </button>
            </div>

            <div className="modal-body">
              {/* Booking Summary Banner */}
              <div className="info-banner">
                <div className="info-banner-grid">
                  <div>
                    <p>
                      <strong>Event:</strong> {managingBooking.event_title}
                    </p>
                    <p>
                      <strong>Venue:</strong> {managingBooking.venue}
                    </p>
                    <p>
                      <strong>Date:</strong>{" "}
                      {new Date(managingBooking.event_date).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  <div>
                    <p>
                      <strong>Attendee:</strong> {managingBooking.attendee_name}
                    </p>
                    <p>
                      <strong>Email:</strong> {managingBooking.attendee_email}
                    </p>
                    <p>
                      <strong>Total:</strong>{" "}
                      <span className="price-pill">
                        LKR {Number(managingBooking.total_amount).toFixed(2)}
                      </span>{" "}
                      ({managingBooking.total_tickets} seat{managingBooking.total_tickets > 1 ? "s" : ""})
                    </p>
                  </div>
                </div>
              </div>

              {/* Batch Payment Status Update */}
              <div
                style={{
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  padding: "12px 14px",
                  marginTop: "12px",
                }}
              >
                <label style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-main)" }}>
                  Update Payment Status for All Seats:
                </label>
                <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                  <select
                    className="form-select"
                    style={{ flex: 1 }}
                    value={batchStatus}
                    onChange={(e) => setBatchStatus(e.target.value)}
                  >
                    <option value="Paid">Mark All as Paid</option>
                    <option value="Pending">Mark All as Pending</option>
                    <option value="Cancelled">Mark All as Cancelled</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleBatchStatusUpdate}
                  >
                    Apply to All
                  </button>
                </div>
              </div>

              {/* Individual Seats Breakdown */}
              <div style={{ marginTop: "16px" }}>
                <h4 style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-main)" }}>
                  Booked Seats ({managingBooking.tickets?.length || 0})
                </h4>
                <p style={{ fontSize: "0.875rem", color: "var(--text-body)", marginBottom: "10px" }}>
                  You can change an individual seat number or release individual tickets without cancelling the entire booking.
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
                            className={`status-pill status-${t.payment_status.toLowerCase()}`}
                            style={{ fontSize: "0.75rem", padding: "2px 8px", marginTop: "3px" }}
                          >
                            {t.payment_status}
                          </span>
                        </div>
                      </div>

                      <div className="manage-seat-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${String(t.payment_status).toLowerCase() === "paid" ? "btn-secondary" : "btn-primary"}`}
                          onClick={() => handleToggleSingleStatus(t.ticket_id, String(t.payment_status).toLowerCase() === "paid" ? "Pending" : "Paid")}
                          title={String(t.payment_status).toLowerCase() === "paid" ? "Switch status to Pending" : "Confirm payment for this seat"}
                        >
                          {String(t.payment_status).toLowerCase() === "paid" ? (
                            <>
                              <ClockIcon size={13} />
                              <span>Set Pending</span>
                            </>
                          ) : (
                            <>
                              <CheckCircleIcon size={13} />
                              <span>Pay Seat</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartSwitchSeat(t)}
                          title="Switch to another seat"
                        >
                          <EditIcon size={13} />
                          <span>Switch Seat</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icon-sm btn-icon-delete"
                          onClick={() => handleDeleteSingleTicket(t.ticket_id, t.seat_number)}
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
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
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
                        Cancel Switch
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

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "10px" }}>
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
                onClick={() => handleDeleteGroup(managingBooking)}
              >
                <TrashIcon size={14} />
                <span>Cancel Entire Booking</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={closeManageModal}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
