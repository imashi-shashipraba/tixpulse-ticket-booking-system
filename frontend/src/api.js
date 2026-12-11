const API_BASE = "http://localhost:8000";

async function request(endpoint, options = {}) {
  const url = `${API_BASE}/${endpoint}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  const rawText = await res.text();
  let data = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (parseErr) {
      console.error("API returned non-JSON response:", {
        url,
        status: res.status,
        statusText: res.statusText,
        body: rawText,
      });

      const plainText = rawText
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const preview = plainText
        ? plainText.slice(0, 160) + (plainText.length > 160 ? "…" : "")
        : `Server returned HTTP ${res.status} (${res.statusText || "Invalid response"})`;

      throw new Error(`Backend error: ${preview}`);
    }
  }

  if (!res.ok) {
    throw new Error(data?.error || data?.message || `Request failed (HTTP ${res.status})`);
  }

  return data;
}

export const api = {
  // Authentication
  login: (role, identifier, password) =>
    request("auth.php?action=login", {
      method: "POST",
      body: JSON.stringify({ role, identifier, password }),
    }),
  register: (payload) =>
    request("auth.php?action=register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Events
  getEvents: (search = "") =>
    request(`events.php?search=${encodeURIComponent(search)}`),
  createEvent: (payload) =>
    request("events.php", { method: "POST", body: JSON.stringify(payload) }),
  updateEvent: (payload) =>
    request("events.php", { method: "PUT", body: JSON.stringify(payload) }),
  deleteEvent: (id) =>
    request(`events.php?id=${id}`, { method: "DELETE" }),

  // Attendees
  getAttendees: (search = "") =>
    request(`attendees.php?search=${encodeURIComponent(search)}`),
  createAttendee: (payload) =>
    request("attendees.php", { method: "POST", body: JSON.stringify(payload) }),
  updateAttendee: (payload) =>
    request("attendees.php", { method: "PUT", body: JSON.stringify(payload) }),
  deleteAttendee: (id) =>
    request(`attendees.php?id=${id}`, { method: "DELETE" }),

  // Tickets
  getTickets: (attendeeId = null, grouped = true) => {
    const params = new URLSearchParams();
    if (attendeeId) params.append("attendee_id", attendeeId);
    if (grouped) params.append("grouped", "1");
    const q = params.toString() ? `?${params.toString()}` : "";
    return request(`tickets.php${q}`);
  },
  getEventTickets: (eventId) =>
    request(`tickets.php?event_id=${eventId}`),
  createTicket: (payload) =>
    request("tickets.php", { method: "POST", body: JSON.stringify(payload) }),
  updateTicket: (payload) =>
    request("tickets.php", { method: "PUT", body: JSON.stringify(payload) }),
  deleteTicket: (id) =>
    request(`tickets.php?id=${id}`, { method: "DELETE" }),
  deleteGroupBooking: (eventId, attendeeId) =>
    request(`tickets.php?event_id=${eventId}&attendee_id=${attendeeId}`, { method: "DELETE" }),
};
