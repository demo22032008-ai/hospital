<?php
// ============================================================
//  get_appointments.php  –  PHP/MySQL backend stub
//  Medical Teleconsultation App – Phase 1
//  Returns appointments as JSON (optionally filtered by status)
//  Phase 2: add pagination, doctor_id filter, JWT auth header
// ============================================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'GET')     { http_response_code(405); echo json_encode(['error'=>'Method not allowed']); exit; }

// ── DB config ────────────────────────────────────────────────
define('DB_HOST', 'localhost');
define('DB_NAME', 'mediconsult');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_PORT', 3306);

// ── Query params ─────────────────────────────────────────────
$status = isset($_GET['status']) ? trim($_GET['status']) : null;
$limit  = min((int)($_GET['limit'] ?? 50), 100);   // cap at 100
$offset = max((int)($_GET['offset'] ?? 0), 0);

$validStatuses = ['Scheduled', 'In Progress', 'Completed'];
if ($status && !in_array($status, $validStatuses, true)) {
    http_response_code(422);
    echo json_encode(['error' => 'Invalid status filter']);
    exit;
}

// ── Fetch ─────────────────────────────────────────────────────
try {
    $dsn = "mysql:host=".DB_HOST.";port=".DB_PORT.";dbname=".DB_NAME.";charset=utf8mb4";
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    $where  = $status ? 'WHERE status = :status' : '';
    $params = $status ? [':status' => $status] : [];

    $sql  = "SELECT id, patient_name, age, symptoms, slot_time, meet_link,
                    transcript, soap_notes, status, created_at, updated_at
             FROM   appointments
             $where
             ORDER  BY slot_time ASC
             LIMIT  :limit OFFSET :offset";

    $stmt = $pdo->prepare($sql);
    if ($status) $stmt->bindValue(':status', $status);
    $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
    $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
    $stmt->execute();

    $appointments = $stmt->fetchAll();

    // Count total (for pagination)
    $countSql = "SELECT COUNT(*) FROM appointments $where";
    $cStmt    = $pdo->prepare($countSql);
    if ($status) $cStmt->bindValue(':status', $status);
    $cStmt->execute();
    $total = (int) $cStmt->fetchColumn();

    echo json_encode([
        'success'      => true,
        'total'        => $total,
        'limit'        => $limit,
        'offset'       => $offset,
        'appointments' => $appointments
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Database error: ' . $e->getMessage()]);
}

