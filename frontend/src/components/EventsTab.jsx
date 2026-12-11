import React, { useState, useEffect } from "react";
import { api } from "../api";
import {
  CalendarIcon,
  MapPinIcon,
  SearchIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  ClockIcon,
  SparklesIcon,
  TicketIcon,
  CheckCircleIcon,
} from "./Icons";

export default function EventsTab({ showToast }) {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  const [form, setForm] = useState({
    event_title: "",
    venue: "",
    event_date: "",
    ticket_price: "",
    total_seats: 30,
  });

  const fetchEvents = async (query = "") => {
    setLoading(true);
    try {
      const data = await api.getEvents(query);
      setEvents(data);
    } catch (err) {
      showToast?.("error", err.message || "Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEvents(search);
  };

  const handleClearSearch = () => {
    setSearch("");
    fetchEvents("");
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setForm({
      event_title: "",
      venue: "",
      event_date: "",
      ticket_price: "",
      total_seats: 30,
    });
    setModalOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingEvent(ev);
    setForm({
      event_title: ev.event_title,
      venue: ev.venue,
      event_date: ev.event_date.replace(" ", "T").substring(0, 16),
      ticket_price: ev.ticket_price,
      total_seats: ev.total_seats || 30,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingEvent(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingEvent) {
        await api.updateEvent({
          event_id: editingEvent.event_id,
          ...form,
          total_seats: parseInt(form.total_seats, 10) || 30,
        });
        showToast?.("success", "Event updated successfully!");
      } else {
        await api.createEvent({
          ...form,
          total_seats: parseInt(form.total_seats, 10) || 30,
        });
        showToast?.("success", "Event created successfully!");
      }
      closeModal();
      fetchEvents(search);
    } catch (err) {
      showToast?.("error", err.message || "Operation failed");
    }
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete "${title}"? All associated tickets will also be deleted.`)) {
      return;
    }
    try {
      await api.deleteEvent(id);
      showToast?.("success", "Event deleted successfully!");
      fetchEvents(search);
    } catch (err) {
      showToast?.("error", err.message || "Failed to delete event");
    }
  };

  // Helper: check if event is finished
  const isFinished = (ev) => new Date(ev.event_date) < new Date();

  // Sort: upcoming first (soonest → latest), then finished (most recent → oldest)
  const sortedEvents = [...events].sort((a, b) => {
    const aFinished = isFinished(a);
    const bFinished = isFinished(b);
    if (aFinished !== bFinished) return aFinished ? 1 : -1; // upcoming first
    if (!aFinished) return new Date(a.event_date) - new Date(b.event_date); // upcoming: soonest first
    return new Date(b.event_date) - new Date(a.event_date); // finished: most recent first
  });

  // Metrics
  const totalEvents = events.length;
  const upcomingCount = events.filter((e) => !isFinished(e)).length;

  return (
    <div className="tab-container">
      {/* Metrics Row */}
      <div className="metrics-grid grid-2">
        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Total Events</span>
            <span className="metric-value">{totalEvents}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-primary">
            <CalendarIcon size={24} />
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Upcoming Shows</span>
            <span className="metric-value">{upcomingCount}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-success">
            <ClockIcon size={24} />
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="action-bar">
        <div className="action-bar-title">
          <h2>Events Management</h2>
          <p>Schedule campus concerts, drama nights, workshops, and manage ticket pricing and seat capacity.</p>
        </div>

        <div className="action-bar-controls">
          <form onSubmit={handleSearchSubmit} className="search-input-wrap">
            <SearchIcon className="search-icon" size={17} />
            <input
              type="text"
              placeholder="Search title or venue..."
              className="search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={handleClearSearch}
                aria-label="Clear search"
              >
                <XIcon size={14} />
              </button>
            )}
          </form>

          <button onClick={openCreateModal} className="btn btn-primary">
            <PlusIcon size={18} />
            <span>Create Event</span>
          </button>
        </div>
      </div>

      {/* Events Table View */}
      <div className="table-card">
        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Loading scheduled events...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-wrap">
              <CalendarIcon size={32} />
            </div>
            <h4>No Events Found</h4>
            <p>
              {search
                ? `No events match "${search}". Try clearing your search.`
                : "No events have been added yet. Click 'Create Event' to start."}
            </p>
            {search ? (
              <button onClick={handleClearSearch} className="btn btn-secondary">
                Clear Search
              </button>
            ) : (
              <button onClick={openCreateModal} className="btn btn-primary">
                <PlusIcon size={16} />
                <span>Create First Event</span>
              </button>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Event ID</th>
                  <th>Title</th>
                  <th>Venue</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Seats Remaining</th>
                  <th style={{ textAlign: "right" }}>Ticket Price</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedEvents.map((ev) => {
                  const total = ev.total_seats || 30;
                  const available = ev.available_seats !== undefined ? ev.available_seats : total;
                  const finished = isFinished(ev);

                  return (
                    <tr key={ev.event_id} className={finished ? "row-finished" : ""}>
                      <td>
                        <span className="id-badge">EVT_{String(ev.event_id).padStart(2, "0")}</span>
                      </td>
                      <td>
                        <div className="cell-primary-text">
                          <span>{ev.event_title}</span>
                        </div>
                      </td>
                      <td>
                        <span className="chip chip-venue">
                          <MapPinIcon size={14} />
                          <span>{ev.venue}</span>
                        </span>
                      </td>
                      <td>
                        <span className="chip">
                          <ClockIcon size={14} />
                          <span>
                            {new Date(ev.event_date).toLocaleString([], {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </span>
                        </span>
                      </td>
                      <td>
                        {finished ? (
                          <span className="status-pill status-finished">
                            <CheckCircleIcon size={13} />
                            <span>Finished</span>
                          </span>
                        ) : (
                          <span className="status-pill status-upcoming">
                            <ClockIcon size={13} />
                            <span>Upcoming</span>
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className="chip">
                          <TicketIcon size={14} />
                          <strong>{available}</strong> / {total} Available
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className="price-pill">
                          LKR {Number(ev.ticket_price).toFixed(2)}
                        </span>
                      </td>
                      <td>
                        <div className="actions-cell" style={{ justifyContent: "flex-end" }}>
                          <button
                            className="btn-icon-sm btn-icon-edit"
                            onClick={() => openEditModal(ev)}
                            title="Edit Event"
                            aria-label="Edit"
                          >
                            <EditIcon size={15} />
                          </button>
                          <button
                            className="btn-icon-sm btn-icon-delete"
                            onClick={() => handleDelete(ev.event_id, ev.event_title)}
                            title="Delete Event"
                            aria-label="Delete"
                          >
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Dialog for Create & Edit */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEvent ? "Edit Event" : "Create New Event"}</h3>
              <button className="modal-close-btn" onClick={closeModal}>
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Event Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RUSL Drama Club: Autumn Night"
                    className="form-input"
                    value={form.event_title}
                    onChange={(e) => setForm({ ...form, event_title: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Venue Location</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Main Auditorium, Open Air Theatre"
                    className="form-input"
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Date & Time</label>
                    <input
                      type="datetime-local"
                      required
                      className="form-input"
                      value={form.event_date}
                      onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Ticket Price (LKR)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      placeholder="e.g. 500.00"
                      className="form-input"
                      value={form.ticket_price}
                      onChange={(e) => setForm({ ...form, ticket_price: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Total Seat Capacity</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    placeholder="e.g. 30"
                    className="form-input"
                    value={form.total_seats}
                    onChange={(e) => setForm({ ...form, total_seats: e.target.value })}
                  />
                  <small style={{ color: "var(--text-body)", fontSize: "0.8125rem", marginTop: "6px" }}>
                    * Defines the total number of bookable seats on the interactive seat map (default: 30).
                  </small>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingEvent ? "Update Event" : "Publish Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
