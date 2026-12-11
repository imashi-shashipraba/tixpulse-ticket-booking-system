<?php
@ini_set('display_errors', '0');
@ini_set('html_errors', '0');

$host = "127.0.0.1";
$dbname = "ticket_booking_db";
$username = "root";
$password = ""; // Set your MySQL password if required

try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    if (!headers_sent()) {
        header("Access-Control-Allow-Origin: *");
        header("Content-Type: application/json; charset=UTF-8");
        http_response_code(500);
    }
    echo json_encode(["error" => "Database connection failed"]);
    exit;
}
