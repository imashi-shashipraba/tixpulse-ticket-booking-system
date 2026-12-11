CREATE DATABASE IF NOT EXISTS ticket_booking_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ticket_booking_db;

-- 1. Event Team / Management Staff table
CREATE TABLE IF NOT EXISTS event_team (
    team_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    role VARCHAR(50) NOT NULL DEFAULT 'Event Manager'
);

-- 2. Events table (3NF: attributes depend solely on event_id)
CREATE TABLE IF NOT EXISTS events (
    event_id INT AUTO_INCREMENT PRIMARY KEY,
    event_title VARCHAR(150) NOT NULL,
    venue VARCHAR(150) NOT NULL,
    event_date DATETIME NOT NULL,
    ticket_price DECIMAL(10, 2) NOT NULL CHECK (ticket_price >= 0),
    total_seats INT NOT NULL DEFAULT 30 CHECK (total_seats > 0),
    staff_id INT NULL DEFAULT NULL,
    CONSTRAINT fk_events_staff
        FOREIGN KEY (staff_id) REFERENCES event_team(team_id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);

-- 3. Attendees table (3NF: attributes depend solely on attendee_id)
CREATE TABLE IF NOT EXISTS attendees (
    attendee_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(25) NOT NULL,
    password VARCHAR(255) NOT NULL DEFAULT '123456'
);

-- 4. Tickets table (3NF: links event & attendee; transaction attributes depend on ticket_id)
CREATE TABLE IF NOT EXISTS tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    attendee_id INT NOT NULL,
    purchase_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    seat_number VARCHAR(20) NOT NULL,
    payment_status ENUM('Pending', 'Paid', 'Failed', 'Cancelled') NOT NULL DEFAULT 'Pending',
    CONSTRAINT fk_tickets_event
        FOREIGN KEY (event_id) REFERENCES events(event_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_tickets_attendee
        FOREIGN KEY (attendee_id) REFERENCES attendees(attendee_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT uq_event_seat UNIQUE (event_id, seat_number)
);

-- Sample data for demo
INSERT INTO event_team (username, password, full_name, email, role) VALUES
('admin', 'admin123', 'Event Operations Team', 'team@eventflow.com', 'Event Manager')
ON DUPLICATE KEY UPDATE full_name=VALUES(full_name);

INSERT INTO events (event_title, venue, event_date, ticket_price, total_seats) VALUES
('RUSL Drama Club: Autumn Night', 'Main Auditorium', '2026-12-05 18:30:00', 500.00, 30),
('Acoustic Campus Concert', 'Open Air Theatre', '2026-12-12 17:00:00', 750.00, 30),
('Web & SQL Hands-on Workshop', 'ICT Lab 02', '2026-12-18 09:00:00', 300.00, 30)
ON DUPLICATE KEY UPDATE event_title=VALUES(event_title);

INSERT INTO attendees (full_name, email, phone, password) VALUES
('Kasun Perera', 'kasun.perera@example.com', '0712345678', '123456'),
('Nimali Silva', 'nimali.silva@example.com', '0779876543', '123456')
ON DUPLICATE KEY UPDATE full_name=VALUES(full_name);

INSERT INTO tickets (event_id, attendee_id, seat_number, payment_status) VALUES
(1, 1, 'A-01', 'Paid'),
(1, 2, 'A-02', 'Pending')
ON DUPLICATE KEY UPDATE payment_status=VALUES(payment_status);
