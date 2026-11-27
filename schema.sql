-- ============================================================
--  schema.sql  –  Medical Teleconsultation App – Phase 1
--  Reference schema (use Firebase Firestore for this project)
--  For MySQL / MariaDB / PostgreSQL parity with Firestore doc
-- ============================================================

CREATE DATABASE IF NOT EXISTS mediconsult
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE mediconsult;

-- ── appointments ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS appointments (
  id            VARCHAR(36)   NOT NULL DEFAULT (UUID()),      -- Firestore auto-id equivalent
  patient_name  VARCHAR(120)  NOT NULL,
  age           TINYINT UNSIGNED NOT NULL,
  symptoms      TEXT          NOT NULL,
  slot_time     DATETIME      NOT NULL,
  meet_link     VARCHAR(512)  DEFAULT NULL,                   -- Populated by Google Meet API (Phase 2)
  transcript    LONGTEXT      DEFAULT NULL,                   -- Populated by Gemini STT  (Phase 2)
  soap_notes    TEXT          DEFAULT NULL,                   -- S/O/A/P or plain clinical notes
  status        ENUM('Scheduled','In Progress','Completed')
                              NOT NULL DEFAULT 'Scheduled',
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_status    (status),
  INDEX idx_slot_time (slot_time),
  INDEX idx_patient   (patient_name)
) ENGINE=InnoDB;

-- ── doctors  (stub – Phase 2 auth) ───────────────────────────
CREATE TABLE IF NOT EXISTS doctors (
  id            VARCHAR(36)   NOT NULL DEFAULT (UUID()),
  full_name     VARCHAR(120)  NOT NULL,
  specialty     VARCHAR(80)   DEFAULT NULL,
  email         VARCHAR(200)  NOT NULL UNIQUE,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

-- ── Seed sample data for local SQL testing ────────────────────
INSERT INTO appointments (patient_name, age, symptoms, slot_time, status) VALUES
  ('Priya Sharma',    34, 'Fever for 3 days, mild headache',          '2026-11-28 09:00:00', 'Scheduled'),
  ('Rahul Verma',     45, 'Chest tightness, shortness of breath',     '2026-11-28 10:00:00', 'In Progress'),
  ('Anjali Mehta',    27, 'Skin rash on forearms, itching',           '2026-11-27 11:30:00', 'Completed');

