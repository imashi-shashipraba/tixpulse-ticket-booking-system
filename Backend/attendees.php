<?php
require_once "cors.php";
require_once "db.php";

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $search = trim($_GET['search'] ?? '');
    if ($search !== '') {
        $like = "%$search%";
        $stmt = $pdo->prepare(
            "SELECT * FROM attendees
             WHERE full_name LIKE :q1 OR email LIKE :q2 OR phone LIKE :q3
             ORDER BY attendee_id DESC"
        );
        $stmt->execute([':q1' => $like, ':q2' => $like, ':q3' => $like]);
    } else {
        $stmt = $pdo->query("SELECT * FROM attendees ORDER BY attendee_id DESC");
    }
    sendJson(200, $stmt->fetchAll());
}

if ($method === 'POST') {
    $data = getJsonInput();
    $fullName = trim($data['full_name'] ?? '');
    $email = trim($data['email'] ?? '');
    $phone = trim($data['phone'] ?? '');

    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^[0-9+\-\s]{7,20}$/', $phone)) {
        sendJson(400, ["error" => "Please provide a valid full name, email address, and phone number."]);
    }

    try {
        $stmt = $pdo->prepare(
            "INSERT INTO attendees (full_name, email, phone)
             VALUES (:full_name, :email, :phone)"
        );
        $stmt->execute([
            ':full_name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
        ]);
        sendJson(201, ["message" => "Attendee registered", "attendee_id" => (int)$pdo->lastInsertId()]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            sendJson(409, ["error" => "An attendee with this email already exists."]);
        }
        sendJson(500, ["error" => "Failed to register attendee."]);
    }
}

if ($method === 'PUT') {
    $data = getJsonInput();
    $id = filter_var($data['attendee_id'] ?? null, FILTER_VALIDATE_INT);
    $fullName = trim($data['full_name'] ?? '');
    $email = trim($data['email'] ?? '');
    $phone = trim($data['phone'] ?? '');

    if (!$id || $fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^[0-9+\-\s]{7,20}$/', $phone)) {
        sendJson(400, ["error" => "Valid attendee ID, name, email, and phone are required."]);
    }

    try {
        $stmt = $pdo->prepare(
            "UPDATE attendees
             SET full_name = :full_name, email = :email, phone = :phone
             WHERE attendee_id = :id"
        );
        $stmt->execute([
            ':id' => $id,
            ':full_name' => $fullName,
            ':email' => $email,
            ':phone' => $phone,
        ]);
        sendJson(200, ["message" => "Attendee updated"]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            sendJson(409, ["error" => "Email is already used by another attendee."]);
        }
        sendJson(500, ["error" => "Failed to update attendee."]);
    }
}

if ($method === 'DELETE') {
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$id) {
        sendJson(400, ["error" => "Valid attendee ID is required."]);
    }
    $stmt = $pdo->prepare("DELETE FROM attendees WHERE attendee_id = :id");
    $stmt->execute([':id' => $id]);
    sendJson(200, ["message" => "Attendee deleted"]);
}

sendJson(405, ["error" => "Method not allowed"]);