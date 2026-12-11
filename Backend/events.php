<?php
require_once "cors.php";
require_once "db.php";

$method = $_SERVER['REQUEST_METHOD'];

/**
 * Inspect events.staff_id and event_team PK column safely so the API remains
 * compatible both before and after running the ALTER TABLE migration, and works
 * whether event_team's primary key is named `team_id` or `staff_id`.
 */
function getEventsSchemaInfo(PDO $pdo): array {
    $hasStaffId = false;
    $staffPkCol = 'team_id';

    try {
        $colCheck = $pdo->query("SHOW COLUMNS FROM events LIKE 'staff_id'");
        $hasStaffId = (bool)$colCheck->fetch();
    } catch (PDOException $e) {
        $hasStaffId = false;
    }

    try {
        $pkCheck = $pdo->query("SHOW COLUMNS FROM event_team LIKE 'staff_id'");
        if ($pkCheck->fetch()) {
            $staffPkCol = 'staff_id';
        }
    } catch (PDOException $e) {
        $staffPkCol = 'team_id';
    }

    return [
        'has_staff_id' => $hasStaffId,
        'staff_pk_col' => $staffPkCol,
    ];
}

/**
 * Validate optional `staff_id` from request payload.
 * Returns ['provided' => bool, 'value' => ?int].
 */
function resolveOptionalStaffId(PDO $pdo, array $data, string $staffPkCol): array {
    if (!array_key_exists('staff_id', $data)) {
        return ['provided' => false, 'value' => null];
    }

    $raw = $data['staff_id'];
    if ($raw === null || trim((string)$raw) === '') {
        return ['provided' => true, 'value' => null];
    }

    $staffId = filter_var($raw, FILTER_VALIDATE_INT);
    if ($staffId === false || $staffId < 1) {
        sendJson(400, ["error" => "Invalid staff_id. Must be a positive integer or empty."]);
    }

    try {
        $stmtCheck = $pdo->prepare("SELECT 1 FROM event_team WHERE {$staffPkCol} = :sid LIMIT 1");
        $stmtCheck->execute([':sid' => (int)$staffId]);
        if (!$stmtCheck->fetch()) {
            sendJson(400, ["error" => "Referenced staff_id ({$staffId}) does not exist in event_team."]);
        }
    } catch (PDOException $e) {
        sendJson(500, ["error" => "Failed to verify staff_id against event_team."]);
    }

    return ['provided' => true, 'value' => (int)$staffId];
}

$schema = getEventsSchemaInfo($pdo);
$hasStaffId = $schema['has_staff_id'];
$staffPkCol = $schema['staff_pk_col'];

if ($method === 'GET') {
    $search = trim($_GET['search'] ?? '');

    if ($hasStaffId) {
        $baseQuery = "SELECT
                        e.event_id,
                        e.event_title,
                        e.venue,
                        e.event_date,
                        e.ticket_price,
                        e.total_seats,
                        e.staff_id,
                        MAX(s.full_name) AS staff_name,
                        COUNT(CASE WHEN t.payment_status != 'Cancelled' THEN 1 END) AS booked_seats,
                        (e.total_seats - COUNT(CASE WHEN t.payment_status != 'Cancelled' THEN 1 END)) AS available_seats
                      FROM events e
                      LEFT JOIN event_team s ON e.staff_id = s.{$staffPkCol}
                      LEFT JOIN tickets t ON e.event_id = t.event_id";
    } else {
        $baseQuery = "SELECT
                        e.event_id,
                        e.event_title,
                        e.venue,
                        e.event_date,
                        e.ticket_price,
                        e.total_seats,
                        NULL AS staff_id,
                        NULL AS staff_name,
                        COUNT(CASE WHEN t.payment_status != 'Cancelled' THEN 1 END) AS booked_seats,
                        (e.total_seats - COUNT(CASE WHEN t.payment_status != 'Cancelled' THEN 1 END)) AS available_seats
                      FROM events e
                      LEFT JOIN tickets t ON e.event_id = t.event_id";
    }

    if ($search !== '') {
        $like = "%$search%";
        $stmt = $pdo->prepare(
            "$baseQuery
             WHERE e.event_title LIKE :q1 OR e.venue LIKE :q2
             GROUP BY e.event_id
             ORDER BY e.event_date ASC"
        );
        $stmt->execute([':q1' => $like, ':q2' => $like]);
    } else {
        $stmt = $pdo->query(
            "$baseQuery
             GROUP BY e.event_id
             ORDER BY e.event_date ASC"
        );
    }
    sendJson(200, $stmt->fetchAll());
}

if ($method === 'POST') {
    $data = getJsonInput();
    $title = trim($data['event_title'] ?? '');
    $venue = trim($data['venue'] ?? '');
    $eventDate = trim($data['event_date'] ?? '');
    $price = $data['ticket_price'] ?? null;
    $totalSeats = filter_var($data['total_seats'] ?? 30, FILTER_VALIDATE_INT);
    if (!$totalSeats || $totalSeats < 1) $totalSeats = 30;

    if ($title === '' || $venue === '' || $eventDate === '' || !is_numeric($price) || (float)$price < 0) {
        sendJson(400, ["error" => "Valid event title, venue, date, and non-negative price are required."]);
    }

    try {
        if ($hasStaffId) {
            $staff = resolveOptionalStaffId($pdo, $data, $staffPkCol);
            $stmt = $pdo->prepare(
                "INSERT INTO events (event_title, venue, event_date, ticket_price, total_seats, staff_id)
                 VALUES (:title, :venue, :event_date, :price, :seats, :staff_id)"
            );
            $stmt->execute([
                ':title' => $title,
                ':venue' => $venue,
                ':event_date' => str_replace('T', ' ', $eventDate),
                ':price' => (float)$price,
                ':seats' => $totalSeats,
                ':staff_id' => $staff['value'],
            ]);
            sendJson(201, [
                "message" => "Event created",
                "event_id" => (int)$pdo->lastInsertId(),
                "staff_id" => $staff['value'],
            ]);
        } else {
            $stmt = $pdo->prepare(
                "INSERT INTO events (event_title, venue, event_date, ticket_price, total_seats)
                 VALUES (:title, :venue, :event_date, :price, :seats)"
            );
            $stmt->execute([
                ':title' => $title,
                ':venue' => $venue,
                ':event_date' => str_replace('T', ' ', $eventDate),
                ':price' => (float)$price,
                ':seats' => $totalSeats,
            ]);
            sendJson(201, [
                "message" => "Event created",
                "event_id" => (int)$pdo->lastInsertId(),
            ]);
        }
    } catch (PDOException $e) {
        sendJson(400, ["error" => "Failed to create event: " . $e->getMessage()]);
    }
}

if ($method === 'PUT') {
    $data = getJsonInput();
    $id = filter_var($data['event_id'] ?? null, FILTER_VALIDATE_INT);
    $title = trim($data['event_title'] ?? '');
    $venue = trim($data['venue'] ?? '');
    $eventDate = trim($data['event_date'] ?? '');
    $price = $data['ticket_price'] ?? null;
    $totalSeats = filter_var($data['total_seats'] ?? 30, FILTER_VALIDATE_INT);
    if (!$totalSeats || $totalSeats < 1) $totalSeats = 30;

    if (!$id || $title === '' || $venue === '' || $eventDate === '' || !is_numeric($price) || (float)$price < 0) {
        sendJson(400, ["error" => "Valid event ID and updated fields are required."]);
    }

    try {
        $params = [
            ':id' => $id,
            ':title' => $title,
            ':venue' => $venue,
            ':event_date' => str_replace('T', ' ', $eventDate),
            ':price' => (float)$price,
            ':seats' => $totalSeats,
        ];
        $staffClause = '';

        if ($hasStaffId) {
            $staff = resolveOptionalStaffId($pdo, $data, $staffPkCol);
            if ($staff['provided']) {
                $staffClause = ', staff_id = :staff_id';
                $params[':staff_id'] = $staff['value'];
            }
        }

        $stmt = $pdo->prepare(
            "UPDATE events
             SET event_title = :title, venue = :venue, event_date = :event_date, ticket_price = :price, total_seats = :seats{$staffClause}
             WHERE event_id = :id"
        );
        $stmt->execute($params);
        sendJson(200, ["message" => "Event updated"]);
    } catch (PDOException $e) {
        sendJson(400, ["error" => "Failed to update event: " . $e->getMessage()]);
    }
}

if ($method === 'DELETE') {
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) {
        sendJson(400, ["error" => "Valid event ID is required."]);
    }
    $stmt = $pdo->prepare("DELETE FROM events WHERE event_id = :id");
    $stmt->execute([':id' => $id]);
    sendJson(200, ["message" => "Event deleted"]);
}

sendJson(405, ["error" => "Method not allowed"]);
