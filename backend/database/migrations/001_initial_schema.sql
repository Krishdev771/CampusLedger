-- CampusLedger initial schema

-- ---------- Accounts ----------
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role          ENUM('student','faculty','admin') NOT NULL,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY ix_users_role_active (role, is_active)
) ENGINE=InnoDB;

-- Only a SHA-256 hash of the login token is stored, never the token itself.
CREATE TABLE user_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_user_sessions_expiry (expires_at),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Academic structure ----------
CREATE TABLE courses (
  id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL,
  name VARCHAR(150) NOT NULL,
  UNIQUE KEY uq_courses_code (code)
) ENGINE=InnoDB;

CREATE TABLE semesters (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(60) NOT NULL,
  start_date DATE NOT NULL,
  end_date   DATE NOT NULL,
  is_current TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_semesters_name (name),
  CONSTRAINT ck_semesters_dates CHECK (end_date > start_date)
) ENGINE=InnoDB;

-- A section is one group of students on a course during one semester.
CREATE TABLE sections (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_id   INT UNSIGNED NOT NULL,
  semester_id INT UNSIGNED NOT NULL,
  study_year  TINYINT UNSIGNED NOT NULL,
  name        VARCHAR(20) NOT NULL,
  UNIQUE KEY uq_sections (course_id, semester_id, study_year, name),
  CONSTRAINT ck_sections_year CHECK (study_year BETWEEN 1 AND 6),
  CONSTRAINT fk_sections_course FOREIGN KEY (course_id) REFERENCES courses (id),
  CONSTRAINT fk_sections_semester FOREIGN KEY (semester_id) REFERENCES semesters (id)
) ENGINE=InnoDB;

CREATE TABLE subjects (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_id INT UNSIGNED NOT NULL,
  code      VARCHAR(20) NOT NULL,
  name      VARCHAR(150) NOT NULL,
  credits   TINYINT UNSIGNED NOT NULL DEFAULT 3,
  UNIQUE KEY uq_subjects_code (code),
  CONSTRAINT fk_subjects_course FOREIGN KEY (course_id) REFERENCES courses (id)
) ENGINE=InnoDB;

-- ---------- Role profiles (one-to-one with users) ----------
CREATE TABLE students (
  user_id        INT UNSIGNED NOT NULL PRIMARY KEY,
  roll_number    VARCHAR(30) NOT NULL,
  section_id     INT UNSIGNED NOT NULL,
  admission_year SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_students_roll (roll_number),
  CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_students_section FOREIGN KEY (section_id) REFERENCES sections (id)
) ENGINE=InnoDB;

CREATE TABLE faculty (
  user_id       INT UNSIGNED NOT NULL PRIMARY KEY,
  employee_code VARCHAR(30) NOT NULL,
  department    VARCHAR(120) NOT NULL,
  designation   VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_faculty_code (employee_code),
  CONSTRAINT fk_faculty_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------- Teaching ----------
-- One row is a "class": a subject taught to a section by a faculty member.
CREATE TABLE faculty_subject_assignments (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT UNSIGNED NOT NULL,
  subject_id INT UNSIGNED NOT NULL,
  section_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_assignment_subject_section (subject_id, section_id),
  CONSTRAINT fk_assignment_faculty FOREIGN KEY (faculty_id) REFERENCES faculty (user_id),
  CONSTRAINT fk_assignment_subject FOREIGN KEY (subject_id) REFERENCES subjects (id),
  CONSTRAINT fk_assignment_section FOREIGN KEY (section_id) REFERENCES sections (id)
) ENGINE=InnoDB;

CREATE TABLE student_subject_enrolments (
  assignment_id INT UNSIGNED NOT NULL,
  student_id    INT UNSIGNED NOT NULL,
  enrolled_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (assignment_id, student_id),
  CONSTRAINT fk_enrolment_assignment FOREIGN KEY (assignment_id)
    REFERENCES faculty_subject_assignments (id) ON DELETE CASCADE,
  CONSTRAINT fk_enrolment_student FOREIGN KEY (student_id) REFERENCES students (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- day_of_week: 0 = Monday ... 6 = Sunday, matching MySQL WEEKDAY()
CREATE TABLE class_schedules (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT UNSIGNED NOT NULL,
  day_of_week   TINYINT UNSIGNED NOT NULL,
  start_time    TIME NOT NULL,
  end_time      TIME NOT NULL,
  room          VARCHAR(40) NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  KEY ix_schedules_day (day_of_week, start_time),
  CONSTRAINT ck_schedules_day CHECK (day_of_week BETWEEN 0 AND 6),
  CONSTRAINT ck_schedules_time CHECK (end_time > start_time),
  CONSTRAINT fk_schedules_assignment FOREIGN KEY (assignment_id) REFERENCES faculty_subject_assignments (id)
) ENGINE=InnoDB;

-- ---------- Attendance ----------
-- The generated columns let UNIQUE keys enforce two rules in the database:
--   * a class has at most one active session;
--   * a timetable slot has at most one session per date, ignoring cancelled ones.
CREATE TABLE attendance_sessions (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT UNSIGNED NOT NULL,
  schedule_id   INT UNSIGNED NULL,
  conducted_by  INT UNSIGNED NOT NULL,
  session_date  DATE NOT NULL,
  topic         VARCHAR(200) NULL,
  status        ENUM('active','closed','cancelled') NOT NULL DEFAULT 'active',
  started_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at      DATETIME NULL,
  active_key    INT UNSIGNED GENERATED ALWAYS AS (IF(status = 'active', assignment_id, NULL)) VIRTUAL,
  slot_key      INT UNSIGNED GENERATED ALWAYS AS (IF(status <> 'cancelled', schedule_id, NULL)) VIRTUAL,
  UNIQUE KEY uq_sessions_one_active (active_key),
  UNIQUE KEY uq_sessions_slot_date (slot_key, session_date),
  KEY ix_sessions_assignment_date (assignment_id, session_date),
  KEY ix_sessions_status_date (status, session_date),
  CONSTRAINT fk_sessions_assignment FOREIGN KEY (assignment_id) REFERENCES faculty_subject_assignments (id),
  CONSTRAINT fk_sessions_schedule FOREIGN KEY (schedule_id) REFERENCES class_schedules (id),
  CONSTRAINT fk_sessions_faculty FOREIGN KEY (conducted_by) REFERENCES faculty (user_id)
) ENGINE=InnoDB;

-- Every capture is logged. image_file is set only when a student was matched
-- or when the capture needs faculty review.
CREATE TABLE camera_verifications (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id         INT UNSIGNED NOT NULL,
  claimed_student_id INT UNSIGNED NULL,
  student_id         INT UNSIGNED NULL,
  outcome            ENUM('matched','duplicate','no_match','ambiguous','no_face','multiple_faces','low_quality') NOT NULL,
  distance           DECIMAL(5,4) NULL,
  image_file         VARCHAR(80) NULL,
  review_status      ENUM('not_required','pending','approved','dismissed') NOT NULL DEFAULT 'not_required',
  reviewed_by        INT UNSIGNED NULL,
  reviewed_at        DATETIME NULL,
  captured_by        INT UNSIGNED NOT NULL,
  captured_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_verifications_review (session_id, review_status),
  KEY ix_verifications_captured (captured_at),
  CONSTRAINT fk_verifications_session FOREIGN KEY (session_id) REFERENCES attendance_sessions (id),
  CONSTRAINT fk_verifications_claimed FOREIGN KEY (claimed_student_id) REFERENCES students (user_id),
  CONSTRAINT fk_verifications_student FOREIGN KEY (student_id) REFERENCES students (user_id),
  CONSTRAINT fk_verifications_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id),
  CONSTRAINT fk_verifications_captured_by FOREIGN KEY (captured_by) REFERENCES users (id)
) ENGINE=InnoDB;

-- The unique key makes duplicate attendance in one session impossible.
CREATE TABLE attendance_records (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id      INT UNSIGNED NOT NULL,
  student_id      INT UNSIGNED NOT NULL,
  status          ENUM('present','absent') NOT NULL,
  method          ENUM('face','manual','system') NOT NULL,
  verification_id INT UNSIGNED NULL,
  marked_by       INT UNSIGNED NOT NULL,
  marked_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_records_session_student (session_id, student_id),
  KEY ix_records_student_status (student_id, status),
  CONSTRAINT fk_records_session FOREIGN KEY (session_id) REFERENCES attendance_sessions (id),
  CONSTRAINT fk_records_student FOREIGN KEY (student_id) REFERENCES students (user_id),
  CONSTRAINT fk_records_verification FOREIGN KEY (verification_id) REFERENCES camera_verifications (id),
  CONSTRAINT fk_records_marked_by FOREIGN KEY (marked_by) REFERENCES users (id)
) ENGINE=InnoDB;

-- Append-only history of every manual entry or change.
CREATE TABLE attendance_corrections (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  record_id  INT UNSIGNED NOT NULL,
  old_status ENUM('present','absent') NULL,
  new_status ENUM('present','absent') NOT NULL,
  reason     VARCHAR(255) NOT NULL,
  changed_by INT UNSIGNED NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_corrections_record FOREIGN KEY (record_id) REFERENCES attendance_records (id),
  CONSTRAINT fk_corrections_user FOREIGN KEY (changed_by) REFERENCES users (id)
) ENGINE=InnoDB;

-- ---------- Face enrolment ----------
CREATE TABLE biometric_consents (
  student_id   INT UNSIGNED NOT NULL PRIMARY KEY,
  granted_at   DATETIME NOT NULL,
  withdrawn_at DATETIME NULL,
  CONSTRAINT fk_consents_student FOREIGN KEY (student_id) REFERENCES students (user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- template is an AES-256-GCM encrypted 128-value face descriptor, not a photo.
CREATE TABLE face_templates (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id  INT UNSIGNED NOT NULL,
  template    VARBINARY(1024) NOT NULL,
  enrolled_by INT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_templates_student FOREIGN KEY (student_id) REFERENCES students (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_templates_enrolled_by FOREIGN KEY (enrolled_by) REFERENCES users (id)
) ENGINE=InnoDB;

-- ---------- Settings ----------
CREATE TABLE system_settings (
  setting_key   VARCHAR(60) NOT NULL PRIMARY KEY,
  setting_value VARCHAR(60) NOT NULL
) ENGINE=InnoDB;

INSERT INTO system_settings (setting_key, setting_value) VALUES
  ('minimum_attendance_percent', '75'),
  ('face_match_threshold', '0.42'),
  ('correction_window_days', '7'),
  ('image_retention_days', '30');
