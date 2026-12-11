import React, { useState, useEffect } from "react";
import { api } from "../api";
import {
  UsersIcon,
  SearchIcon,
  PlusIcon,
  EditIcon,
  TrashIcon,
  XIcon,
  CheckCircleIcon,
} from "./Icons";

export default function AttendeesTab({ showToast }) {
  const [attendees, setAttendees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAttendee, setEditingAttendee] = useState(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
  });

  const fetchAttendees = async (query = "") => {
    setLoading(true);
    try {
      const data = await api.getAttendees(query);
      setAttendees(data);
    } catch (err) {
      showToast?.("error", err.message || "Failed to load attendees");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendees();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAttendees(search);
  };

  const handleClearSearch = () => {
    setSearch("");
    fetchAttendees("");
  };

  const openRegisterModal = () => {
    setEditingAttendee(null);
    setForm({ full_name: "", email: "", phone: "" });
    setModalOpen(true);
  };

  const openEditModal = (att) => {
    setEditingAttendee(att);
    setForm({
      full_name: att.full_name,
      email: att.email,
      phone: att.phone,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingAttendee(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingAttendee) {
        await api.updateAttendee({
          attendee_id: editingAttendee.attendee_id,
          ...form,
        });
        showToast?.("success", "Attendee updated successfully!");
      } else {
        await api.createAttendee(form);
        showToast?.("success", "Attendee registered successfully!");
      }
      closeModal();
      fetchAttendees(search);
    } catch (err) {
      showToast?.("error", err.message || "Operation failed");
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete attendee "${name}"? Their booked tickets will also be cancelled.`)) {
      return;
    }
    try {
      await api.deleteAttendee(id);
      showToast?.("success", "Attendee deleted successfully!");
      fetchAttendees(search);
    } catch (err) {
      showToast?.("error", err.message || "Failed to delete attendee");
    }
  };

  // Helper for avatar initials
  const getInitials = (name) => {
    if (!name) return "AT";
    const parts = name.trim().split(" ");
    return parts.length > 1
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : parts[0].substring(0, 2).toUpperCase();
  };

  return (
    <div className="tab-container">
      {/* Metrics Row */}
      <div className="metrics-grid grid-2">
        <div className="metric-card">
          <div className="metric-content">
            <span className="metric-label">Total Attendees</span>
            <span className="metric-value">{attendees.length}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-primary">
            <UsersIcon size={24} />
          </div>
        </div>

        <div className="metric-card" title="Unique validated attendee emails">
          <div className="metric-content">
            <span className="metric-label">Registered Emails</span>
            <span className="metric-value">{attendees.length}</span>
          </div>
          <div className="metric-icon-wrap metric-icon-success">
            <CheckCircleIcon size={24} />
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="action-bar">
        <div className="action-bar-title">
          <h2>Attendee Directory</h2>
          <p>Register participants, manage contact details, and organize university event rosters.</p>
        </div>

        <div className="action-bar-controls">
          <form onSubmit={handleSearchSubmit} className="search-input-wrap">
            <SearchIcon className="search-icon" size={17} />
            <input
              type="text"
              placeholder="Search name, email, phone..."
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

          <button onClick={openRegisterModal} className="btn btn-primary">
            <PlusIcon size={18} />
            <span>Register Attendee</span>
          </button>
        </div>
      </div>

      {/* Attendees Table View */}
      <div className="table-card">
        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Loading attendees list...</p>
          </div>
        ) : attendees.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon-wrap">
              <UsersIcon size={32} />
            </div>
            <h4>No Attendees Found</h4>
            <p>
              {search
                ? `No attendee records match "${search}". Try clearing your search.`
                : "No attendees have been registered yet. Click 'Register Attendee' to start."}
            </p>
            {search ? (
              <button onClick={handleClearSearch} className="btn btn-secondary">
                Clear Search
              </button>
            ) : (
              <button onClick={openRegisterModal} className="btn btn-primary">
                <PlusIcon size={16} />
                <span>Register First Attendee</span>
              </button>
            )}
          </div>
        ) : (
          <div className="table-responsive">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Attendee ID</th>
                  <th>Participant</th>
                  <th>Email Address</th>
                  <th>Phone Number</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((att) => (
                  <tr key={att.attendee_id}>
                    <td>
                      <span className="id-badge">ATT_{String(att.attendee_id).padStart(2, "0")}</span>
                    </td>
                    <td>
                      <div className="cell-primary-text">
                        <span className="avatar-chip">{getInitials(att.full_name)}</span>
                        <span>{att.full_name}</span>
                      </div>
                    </td>
                    <td>
                      <a
                        href={`mailto:${att.email}`}
                        style={{ color: "inherit", textDecoration: "none" }}
                        className="chip"
                      >
                        {att.email}
                      </a>
                    </td>
                    <td>
                      <span className="chip">{att.phone}</span>
                    </td>
                    <td>
                      <div className="actions-cell" style={{ justifyContent: "flex-end" }}>
                        <button
                          className="btn-icon-sm btn-icon-edit"
                          onClick={() => openEditModal(att)}
                          title="Edit Attendee"
                          aria-label="Edit"
                        >
                          <EditIcon size={15} />
                        </button>
                        <button
                          className="btn-icon-sm btn-icon-delete"
                          onClick={() => handleDelete(att.attendee_id, att.full_name)}
                          title="Delete Attendee"
                          aria-label="Delete"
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

      {/* Modal Dialog for Register & Edit */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingAttendee ? "Edit Attendee Details" : "Register New Attendee"}</h3>
              <button className="modal-close-btn" onClick={closeModal}>
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kasun Perera"
                    className="form-input"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. kasun.perera@example.com"
                    className="form-input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 0712345678"
                    className="form-input"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingAttendee ? "Update Attendee" : "Save Attendee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
