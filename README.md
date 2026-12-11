# EventFlow — Ticket Booking System

A full-stack web application developed for **ICT 2308: Database Systems (Mini Project)**.

---

## 👥 Dual-Portal Authentication & Access Roles

The system supports two distinct user logins:

| Portal Role | Access Capabilities | Demo Credentials |
| :--- | :--- | :--- |
| **🎟️ Event Management Team** | Full admin control: Schedule events, view/manage attendees, view all system bookings, assign multiple seats, monitor revenue. | **Username:** `admin`<br>**Password:** `admin123` |
| **👥 Attendee Portal** | Browse team-published events, select **multiple seats simultaneously on an interactive seat map**, view "My Bookings", edit seat numbers, and cancel reservations. | **Email:** `kasun.perera@example.com`<br>**Password:** `123456`<br>*(or register a new account)* |

---

## 🗄️ Relational Database Schema (3NF)

The database schema is defined in [`Database/schema.sql`](Database/schema.sql):

1. **`event_team`**:
   - `team_id` (INT, PK, Auto Increment)
   - `username` (VARCHAR(50), UNIQUE, NOT NULL)
   - `password` (VARCHAR(255), NOT NULL)
   - `full_name` (VARCHAR(120), NOT NULL)
   - `email` (VARCHAR(150), UNIQUE, NOT NULL)
   - `role` (VARCHAR(50), DEFAULT 'Event Manager')

2. **`attendees`**:
   - `attendee_id` (INT, PK, Auto Increment)
   - `full_name` (VARCHAR(120), NOT NULL)
   - `email` (VARCHAR(150), UNIQUE, NOT NULL)
   - `phone` (VARCHAR(25), NOT NULL)
   - `password` (VARCHAR(255), NOT NULL DEFAULT '123456')

3. **`events`**:
   - `event_id` (INT, PK, Auto Increment)
   - `event_title` (VARCHAR(150), NOT NULL)
   - `venue` (VARCHAR(150), NOT NULL)
   - `event_date` (DATETIME, NOT NULL)
   - `ticket_price` (DECIMAL(10,2), CHECK `ticket_price >= 0`)
   - `total_seats` (INT, NOT NULL DEFAULT 30, CHECK `total_seats > 0`)

4. **`tickets`**:
   - `ticket_id` (INT, PK, Auto Increment)
   - `event_id` (INT, FK -> `events.event_id` ON DELETE CASCADE)
   - `attendee_id` (INT, FK -> `attendees.attendee_id` ON DELETE CASCADE)
   - `purchase_date` (DATETIME, DEFAULT `CURRENT_TIMESTAMP`)
   - `seat_number` (VARCHAR(20), NOT NULL)
   - `payment_status` (ENUM('Pending', 'Paid', 'Failed', 'Cancelled'))
   - **Unique Constraint:** `uq_event_seat UNIQUE (event_id, seat_number)` prevents double booking of any seat.

---

## 🔌 REST API Endpoints

All endpoints are hosted at `http://localhost/ticket_api/` and return JSON.

| Endpoint | Method | Params / Payload | Description |
| :--- | :--- | :--- | :--- |
| `auth.php?action=login` | `POST` | `{ role, identifier, password }` | Authenticate Event Team or Attendee |
| `auth.php?action=register` | `POST` | `{ full_name, email, phone, password }` | Register new attendee account |
| `events.php` | `GET` | `?search={query}` | List events with `booked_seats` & `available_seats` |
| `events.php` | `POST` | `{ event_title, venue, event_date, ticket_price, total_seats }` | Create new event (Team) |
| `events.php` | `PUT` | `{ event_id, event_title, ... }` | Update event details & total seats |
| `events.php` | `DELETE` | `?id={id}` | Delete event & tickets (Team) |
| `attendees.php` | `GET` | `?search={query}` | List registered attendees |
| `tickets.php` | `GET` | `?attendee_id={id}` or `?event_id={id}` | List tickets (filtered by attendee or event) |
| `tickets.php` | `POST` | `{ event_id, attendee_id, seat_numbers: [...], payment_status }` | **Atomic multi-seat booking** with transaction rollback on conflict |
| `tickets.php` | `PUT` | `{ ticket_id, seat_number, payment_status }` | Edit seat number or status |
| `tickets.php` | `DELETE` | `?id={id}` | Cancel/delete ticket booking |

---

## 🚀 Running on Localhost

1. **MySQL**: Running on port `3306`, database `ticket_booking_db`.
2. **Backend API**: Running via WAMP on `http://localhost/ticket_api/`.
3. **Frontend UI**: Running via Vite on `http://localhost:5174/`.
