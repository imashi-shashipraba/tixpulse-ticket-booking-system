<?php
if (ob_get_level() === 0) {
    ob_start();
}

@ini_set('display_errors', '0');
@ini_set('html_errors', '0');
error_reporting(E_ALL);

function getAllowedOrigin(): string {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    return $origin === 'http://localhost:5174' ? 'http://localhost:5174' : '*';
}

header("Access-Control-Allow-Origin: " . getAllowedOrigin());
header("Vary: Origin");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    http_response_code(200);
    exit;
}

function getJsonInput(): array {
    $raw = file_get_contents("php://input");
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function sendJson(int $statusCode, array $payload): void {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    if (!headers_sent()) {
        header("Access-Control-Allow-Origin: " . getAllowedOrigin());
        header("Vary: Origin");
        header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
        header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
        header("Content-Type: application/json; charset=UTF-8");
        http_response_code($statusCode);
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

set_error_handler(function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

set_exception_handler(function (Throwable $e): void {
    error_log(sprintf("[TixPulse API Error] %s in %s:%d", $e->getMessage(), $e->getFile(), $e->getLine()));
    $statusCode = ($e instanceof PDOException) ? 500 : 500;
    sendJson($statusCode, [
        "error" => "Server error: " . $e->getMessage()
    ]);
});

register_shutdown_function(function (): void {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR], true)) {
        error_log(sprintf("[TixPulse Fatal Error] %s in %s:%d", $err['message'], $err['file'], $err['line']));
        while (ob_get_level() > 0) {
            ob_end_clean();
        }
        if (!headers_sent()) {
            header("Access-Control-Allow-Origin: " . getAllowedOrigin());
            header("Vary: Origin");
            header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
            header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
            header("Content-Type: application/json; charset=UTF-8");
            http_response_code(500);
        }
        echo json_encode(["error" => "Fatal server error: " . $err['message']], JSON_UNESCAPED_UNICODE);
    }
});