<?php
require_once "cors.php";
require_once "db.php";

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'login';

if ($method === 'POST') {
    $data = getJsonInput();

    // 1. LOGIN
    if ($action === 'login') {
        $role = trim($data['role'] ?? 'attendee'); // 'team' or 'attendee'
        $identifier = trim($data['identifier'] ?? $data['email'] ?? $data['username'] ?? '');
        $password = trim($data['password'] ?? '');

        if ($identifier === '' || $password === '') {
            sendJson(400, ["error" => "Username/Email and Password are required."]);
        }

        if ($role === 'team') {
            // Event Management Team login
            $stmt = $pdo->prepare(
                "SELECT team_id, username, password, full_name, email, role
                 FROM event_team
                 WHERE username = :u OR email = :e
                 LIMIT 1"
            );
            $stmt->execute([':u' => $identifier, ':e' => $identifier]);
            $team = $stmt->fetch();

            if (!$team || ($team['password'] !== $password && !password_verify($password, $team['password']))) {
                sendJson(401, ["error" => "Invalid Event Team credentials."]);
            }

            unset($team['password']);
            sendJson(200, [
                "message" => "Login successful as Event Team",
                "user" => [
                    "id" => (int)$team['team_id'],
                    "username" => $team['username'],
                    "full_name" => $team['full_name'],
                    "email" => $team['email'],
                    "role" => "team"
                ]
            ]);
        } else {
            // Attendee login
            $stmt = $pdo->prepare(
                "SELECT attendee_id, full_name, email, phone, password
                 FROM attendees
                 WHERE email = :email
                 LIMIT 1"
            );
            $stmt->execute([':email' => $identifier]);
            $attendee = $stmt->fetch();

            if (!$attendee || ($attendee['password'] !== $password && !password_verify($password, $attendee['password']))) {
                sendJson(401, ["error" => "Invalid Attendee email or password."]);
            }

            unset($attendee['password']);
            sendJson(200, [
                "message" => "Login successful as Attendee",
                "user" => [
                    "id" => (int)$attendee['attendee_id'],
                    "full_name" => $attendee['full_name'],
                    "email" => $attendee['email'],
                    "phone" => $attendee['phone'],
                    "role" => "attendee"
                ]
            ]);
        }
    }

    // 2. REGISTER (for attendees)
    if ($action === 'register') {
        $fullName = trim($data['full_name'] ?? '');
        $email = trim($data['email'] ?? '');
        $phone = trim($data['phone'] ?? '');
        $password = trim($data['password'] ?? '');

        if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^[0-9+\-\s]{7,20}$/', $phone) || strlen($password) < 4) {
            sendJson(400, ["error" => "Valid name, email, phone, and password (min 4 characters) are required."]);
        }

        try {
            $stmt = $pdo->prepare(
                "INSERT INTO attendees (full_name, email, phone, password)
                 VALUES (:full_name, :email, :phone, :password)"
            );
            $stmt->execute([
                ':full_name' => $fullName,
                ':email' => $email,
                ':phone' => $phone,
                ':password' => $password,
            ]);
            $newId = (int)$pdo->lastInsertId();

            sendJson(201, [
                "message" => "Registration successful! You can now log in.",
                "user" => [
                    "id" => $newId,
                    "full_name" => $fullName,
                    "email" => $email,
                    "phone" => $phone,
                    "role" => "attendee"
                ]
            ]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                sendJson(409, ["error" => "An attendee with this email already exists."]);
            }
            sendJson(500, ["error" => "Failed to register attendee."]);
        }
    }
}

sendJson(405, ["error" => "Method not allowed"]);
