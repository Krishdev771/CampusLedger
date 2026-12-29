-- Student self-attendance: a rotating QR code, then face verification.
-- This migration only adds; existing rows are not changed.

-- Codes shown by faculty. Only a SHA-256 hash is stored, never the code.
CREATE TABLE session_qr_tokens (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  session_id INT UNSIGNED NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  KEY ix_qr_tokens_session (session_id, expires_at),
  CONSTRAINT fk_qr_tokens_session FOREIGN KEY (session_id) REFERENCES attendance_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- A student who scanned a valid code. Until expires_at they may verify their
-- face for this session. failed_attempts is kept when they scan again.
CREATE TABLE self_check_ins (
  session_id      INT UNSIGNED NOT NULL,
  student_id      INT UNSIGNED NOT NULL,
  scanned_at      DATETIME(3) NOT NULL,
  expires_at      DATETIME(3) NOT NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, student_id),
  CONSTRAINT fk_check_ins_session FOREIGN KEY (session_id) REFERENCES attendance_sessions (id) ON DELETE CASCADE,
  CONSTRAINT fk_check_ins_student FOREIGN KEY (student_id) REFERENCES students (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 'self' = the student verified their own face after scanning the code.
ALTER TABLE attendance_records
  MODIFY COLUMN method ENUM('face','manual','system','self') NOT NULL;
