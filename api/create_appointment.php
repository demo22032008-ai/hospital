<?php
// ============================================================
//  create_appointment.php  –  PHP/MySQL backend stub
//  Medical Teleconsultation App – Phase 1
//  NOTE: Primary backend is Firebase. This file is a modular
//        REST endpoint ready for MySQL if you switch backends.
//        Plug Google Meet API + Gemini in Phase 2.
// ============================================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST')    { http_response_code(405); echo json_encode(['error'=>'Method not allowed']); exit; }

// ── DB config (edit for your environment) ────────────────────
define('DB_HOST', 'localhost');
define('DB_NAME', 'mediconsult');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_PORT', 3306);

// ── Input validation ─────────────────────────────────────────
$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON body']);
    exit;
}

$required = ['patient_name', 'age', 'symptoms', 'slot_time'];
foreach ($required as $field) {
    if (empty($input[$field])) {
        http_response_code(422);
        echo json_encode(['error' => "Field '$field' is required"]);
        exit;
    }
}

$patient_name = trim(strip_tags($input['patient_name']));
$age          = (int) $input['age'];
$symptoms     = trim(strip_tags($input['symptoms']));
$slot_time    = $input['slot_time'];   // ISO-8601 or 'YYYY-MM-DD HH:MM:SS'
$status       = 'Scheduled';

if ($age < 1 || $age > 120) {
    http_response_code(422);
    echo json_encode(['error' => 'Age must be between 1 and 120']);
    exit;
}

// ── TODO (Phase 2): Call Google Meet REST API here ───────────
// $meet_link = createGoogleMeetRoom($patient_name, $slot_time);
$meet_link = '';   // placeholder

// ── DB insert ────────────────────────────────────────────────
try {
    $dsn = "mysql:host=".DB_HOST.";port=".DB_PORT.";dbname=".DB_NAME.";charset=utf8mb4";
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    $stmt = $pdo->prepare("
        INSERT INTO appointments (patient_name, age, symptoms, slot_time, meet_link, status)
        VALUES (:patient_name, :age, :symptoms, :slot_time, :meet_link, :status)
    ");
    $stmt->execute(compact('patient_name','age','symptoms','slot_time','meet_link','status'));
    $id = $pdo->lastInsertId();

    http_response_code(201);
    echo json_encode([
        'success'    => true,
        'id'         => $id,
        'meet_link'  => $meet_link,
        'message'    => 'Appointment created successfully'
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database error: ' . $e->getMessage()]);
}

