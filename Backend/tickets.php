<?php
require_once "cors.php";
require_once "db.php";

$method = $_SERVER['REQUEST_METHOD'];
$allowedStatuses = ['Pending', 'Paid'];

if ($method === 'GET') {
    // 1. Enforce strict all-or-nothing synchronization in database:
    // If any ticket for an attendee + event booking is Paid, unify all seats to Paid; otherwise Pending
    try {
        $pdo->exec("
            UPDATE tickets t
            JOIN (
                SELECT event_id, attendee_id,
                       CASE WHEN SUM(CASE WHEN LOWER(payment_status) = 'paid' THEN 1 ELSE 0 END) > 0 THEN 'Paid' ELSE 'Pending' END AS unified_status
                FROM tickets
                GROUP BY event_id, attendee_id
            ) g ON t.event_id = g.event_id AND t.attendee_id = g.attendee_id
            SET t.payment_status = g.unified_status
        ");
    } catch (Exception $e) {
        // Fallback silently if table locked
    }

    $attendeeId = filter_var($_GET['attendee_id'] ?? null, FILTER_VALIDATE_INT);
    $eventId = filter_var($_GET['event_id'] ?? null, FILTER_VALIDATE_INT);
    $grouped = isset($_GET['grouped']) && in_array(strtolower((string)$_GET['grouped']), ['1', 'true', 'yes'], true);

    $sql = "SELECT
                t.ticket_id,
                t.event_id,
                t.attendee_id,
                t.purchase_date,
                t.seat_number,
                t.payment_status,
                e.event_title,
                e.venue,
                e.event_date,
                e.ticket_price,
                a.full_name AS attendee_name,
                a.email AS attendee_email
             FROM tickets t
             JOIN events e ON t.event_id = e.event_id
             JOIN attendees a ON t.attendee_id = a.attendee_id";

    $params = [];
    $where = [];

    if ($attendeeId) {
        $where[] = "t.attendee_id = :aid";
        $params[':aid'] = $attendeeId;
    }
    if ($eventId) {
        $where[] = "t.event_id = :eid";
        $params[':eid'] = $eventId;
    }

    if (!empty($where)) {
        $sql .= " WHERE " . implode(" AND ", $where);
    }

    $sql .= " ORDER BY t.ticket_id DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    if ($grouped) {
        // Group bookings by event_id and attendee_id
        $groupedMap = [];
        foreach ($rows as $row) {
            $key = $row['event_id'] . '_' . $row['attendee_id'];
            if (!isset($groupedMap[$key])) {
                $groupedMap[$key] = [
                    'group_id' => 'BK-' . $row['event_id'] . '-' . $row['attendee_id'],
                    'event_id' => (int)$row['event_id'],
                    'event_title' => $row['event_title'],
                    'venue' => $row['venue'],
                    'event_date' => $row['event_date'],
                    'ticket_price' => (float)$row['ticket_price'],
                    'attendee_id' => (int)$row['attendee_id'],
                    'attendee_name' => $row['attendee_name'],
                    'attendee_email' => $row['attendee_email'],
                    'purchase_date' => $row['purchase_date'],
                    'total_tickets' => 0,
                    'total_amount' => 0.0,
                    'seat_numbers' => [],
                    'payment_status' => 'Pending',
                    'tickets' => []
                ];
            }

            $groupedMap[$key]['total_tickets']++;
            $groupedMap[$key]['total_amount'] += (float)$row['ticket_price'];
            $groupedMap[$key]['seat_numbers'][] = $row['seat_number'];

            if (strcasecmp((string)$row['payment_status'], 'paid') === 0) {
                $groupedMap[$key]['payment_status'] = 'Paid';
            }

            $groupedMap[$key]['tickets'][] = [
                'ticket_id' => (int)$row['ticket_id'],
                'seat_number' => $row['seat_number'],
                'payment_status' => $row['payment_status'],
                'purchase_date' => $row['purchase_date']
            ];
        }

        // Finalize grouped properties: strictly all-or-nothing (Paid or Pending)
        foreach ($groupedMap as &$grp) {
            natcasesort($grp['seat_numbers']);
            $grp['seat_numbers'] = array_values($grp['seat_numbers']);
            $grp['seats_list'] = implode(', ', $grp['seat_numbers']);

            $isPaid = (strcasecmp($grp['payment_status'], 'Paid') === 0);
            $grp['payment_status'] = $isPaid ? 'Paid' : 'Pending';
            $grp['paid_tickets'] = $isPaid ? $grp['total_tickets'] : 0;
            $grp['paid_amount'] = $isPaid ? (float)$grp['total_amount'] : 0.0;

            // Ensure all individual ticket objects reflect the unified booking status
            foreach ($grp['tickets'] as &$t) {
                $t['payment_status'] = $grp['payment_status'];
            }
            unset($t);
        }
        unset($grp);

        sendJson(200, array_values($groupedMap));
    }

    sendJson(200, $rows);
}

if ($method === 'POST') {
    $data = getJsonInput();
    $eventId = filter_var($data['event_id'] ?? null, FILTER_VALIDATE_INT);
    $attendeeId = filter_var($data['attendee_id'] ?? null, FILTER_VALIDATE_INT);
    $rawStatus = $data['payment_status'] ?? 'Pending';
    // Strictly enforce only two payment options: Paid or Pending
    $status = (strcasecmp((string)$rawStatus, 'Paid') === 0) ? 'Paid' : 'Pending';

    // Support both multiple seats (array `seat_numbers`) and single seat (`seat_number`)
    $seatNumbers = [];
    if (!empty($data['seat_numbers']) && is_array($data['seat_numbers'])) {
        $seatNumbers = $data['seat_numbers'];
    } elseif (!empty($data['seat_number'])) {
        $seatNumbers = array_map('trim', explode(',', $data['seat_number']));
    }

    // Filter, sanitize uppercase, remove duplicates
    $seatNumbers = array_values(array_filter(array_unique(array_map(function($s) {
        return strtoupper(trim((string)$s));
    }, $seatNumbers))));

    if (!$eventId || !$attendeeId || empty($seatNumbers)) {
        sendJson(400, ["error" => "Event, attendee, and at least one seat number are required."]);
    }

    try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare(
            "INSERT INTO tickets (event_id, attendee_id, seat_number, payment_status)
             VALUES (:event_id, :attendee_id, :seat_number, :status)"
        );
        $createdIds = [];

        foreach ($seatNumbers as $seat) {
            $stmt->execute([
                ':event_id' => $eventId,
                ':attendee_id' => $attendeeId,
                ':seat_number' => $seat,
                ':status' => $status
            ]);
            $createdIds[] = (int)$pdo->lastInsertId();
        }

        // Strictly synchronize ALL seats for this attendee + event booking to the chosen status
        $stmtSync = $pdo->prepare(
            "UPDATE tickets
             SET payment_status = :status
             WHERE event_id = :eid AND attendee_id = :aid"
        );
        $stmtSync->execute([':status' => $status, ':eid' => $eventId, ':aid' => $attendeeId]);

        $pdo->commit();
        $count = count($createdIds);
        sendJson(201, [
            "message" => "$count ticket(s) booked successfully with status $status",
            "ticket_ids" => $createdIds,
            "count" => $count,
            "payment_status" => $status
        ]);
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($e->getCode() === '23000') {
            sendJson(409, ["error" => "One or more of the selected seats are already booked for this event."]);
        }
        sendJson(500, ["error" => "Failed to book tickets."]);
    }
}

if ($method === 'PUT') {
    $data = getJsonInput();
    $ticketId = filter_var($data['ticket_id'] ?? null, FILTER_VALIDATE_INT);
    $eventId = filter_var($data['event_id'] ?? null, FILTER_VALIDATE_INT);
    $attendeeId = filter_var($data['attendee_id'] ?? null, FILTER_VALIDATE_INT);
    $seatNumber = !empty($data['seat_number']) ? strtoupper(trim($data['seat_number'])) : null;
    $rawStatus = $data['payment_status'] ?? null;
    $status = null;
    if ($rawStatus !== null) {
        $status = (strcasecmp((string)$rawStatus, 'Paid') === 0) ? 'Paid' : 'Pending';
    }

    // 1. Group update: update payment_status for all seats in this booking
    if ($eventId && $attendeeId && $status) {
        $stmt = $pdo->prepare(
            "UPDATE tickets
             SET payment_status = :status
             WHERE event_id = :eid AND attendee_id = :aid"
        );
        $stmt->execute([':status' => $status, ':eid' => $eventId, ':aid' => $attendeeId]);
        sendJson(200, ["message" => "Booking payment status updated to $status for all seats."]);
    }

    // 2. Single ticket update (seat position switch or status change)
    if ($ticketId) {
        try {
            // Find parent booking (event_id & attendee_id)
            $stmtOwner = $pdo->prepare("SELECT event_id, attendee_id FROM tickets WHERE ticket_id = :ticket_id");
            $stmtOwner->execute([':ticket_id' => $ticketId]);
            $owner = $stmtOwner->fetch();

            if ($seatNumber !== null && $seatNumber !== '') {
                $stmtSeat = $pdo->prepare("UPDATE tickets SET seat_number = :seat_number WHERE ticket_id = :ticket_id");
                $stmtSeat->execute([':seat_number' => $seatNumber, ':ticket_id' => $ticketId]);
            }

            if ($status !== null && $owner) {
                // Strictly synchronize all seats in this booking to the new payment status
                $stmtSync = $pdo->prepare(
                    "UPDATE tickets
                     SET payment_status = :status
                     WHERE event_id = :eid AND attendee_id = :aid"
                );
                $stmtSync->execute([':status' => $status, ':eid' => $owner['event_id'], ':aid' => $owner['attendee_id']]);
            }

            sendJson(200, ["message" => "Ticket updated successfully and booking synchronized."]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                sendJson(409, ["error" => "Seat $seatNumber is already taken for this event."]);
            }
            sendJson(500, ["error" => "Failed to update ticket."]);
        }
    }

    sendJson(400, ["error" => "Valid ticket ID or booking parameters are required."]);
}

if ($method === 'DELETE') {
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
    $ids = trim($_GET['ids'] ?? '');
    $eventId = filter_var($_GET['event_id'] ?? null, FILTER_VALIDATE_INT);
    $attendeeId = filter_var($_GET['attendee_id'] ?? null, FILTER_VALIDATE_INT);

    // 1. Delete all tickets for a specific attendee + event (group booking cancellation)
    if ($eventId && $attendeeId) {
        $stmt = $pdo->prepare("DELETE FROM tickets WHERE event_id = :eid AND attendee_id = :aid");
        $stmt->execute([':eid' => $eventId, ':aid' => $attendeeId]);
        sendJson(200, ["message" => "Group booking cancelled and deleted successfully"]);
    }

    // 2. Delete multiple tickets by comma-separated IDs (?ids=1,2,3)
    if ($ids !== '') {
        $idArray = array_filter(array_map('intval', explode(',', $ids)));
        if (!empty($idArray)) {
            $placeholders = implode(',', array_fill(0, count($idArray), '?'));
            $stmt = $pdo->prepare("DELETE FROM tickets WHERE ticket_id IN ($placeholders)");
            $stmt->execute($idArray);
            sendJson(200, ["message" => "Selected tickets cancelled and deleted successfully"]);
        }
    }

    // 3. Delete single ticket by ID (?id=1)
    if ($id) {
        $stmt = $pdo->prepare("DELETE FROM tickets WHERE ticket_id = :id");
        $stmt->execute([':id' => $id]);
        sendJson(200, ["message" => "Ticket cancelled and deleted successfully"]);
    }

    sendJson(400, ["error" => "Valid ticket ID, IDs list, or event and attendee IDs required."]);
}

sendJson(405, ["error" => "Method not allowed"]);
