# CampusLedger

CampusLedger is an attendance management platform for universities. Faculty record attendance by verifying each student with a camera, and students can see their own record and who attended each lecture.

## The problem

In many classrooms a student can be marked present by a classmate while they are absent. This is called proxy attendance. Paper registers and shared codes cannot show who was actually in the room.

## Objectives

- Mark a student present only after their identity is verified, or after a faculty member approves the entry and gives a reason.
- Let students check their own attendance and the confirmed attendance of their lectures.
- Keep a history of every manual entry and correction.
- Treat face data as sensitive: ask for consent, encrypt it, and delete it on request.

## Features

**Students**
- Mark their own attendance: scan the class QR code, then verify their face
- Overall and subject-wise attendance, with classes conducted, attended and missed
- How many classes they must attend, or can miss, to stay at the required minimum
- Attendance history filtered by semester, subject, status and date
- Who was present: pick a subject and date to see the classmates confirmed present
- Classes of the next seven days, profile, and consent for face verification

**Faculty**
- Today's classes, weekly timetable and assigned classes
- Attendance sessions with a QR code that changes every 30 seconds and a register that updates live
- Camera verification by faculty, review of failed matches, and manual entry
- Corrections after closing, within a time limit set by the administrator
- Records filtered by subject, class, status and date, with statistics per class and per student

**Administrators**
- Student, faculty and administrator accounts, including deactivation
- Courses, semesters, sections, subjects, classes, enrolments and faculty assignment
- Timetable with clash detection for section, faculty and room
- Supervised face enrolment
- Platform statistics, all attendance records, corrections and settings

## Technology

| Part | Used |
| --- | --- |
| Frontend | React, React Router, Axios, HTML, CSS, Vite |
| Backend | Node.js, Express, Zod (validation), Helmet, Multer, bcrypt |
| Database | MySQL 8 or later, with mysql2 |
| Face matching | [`@vladmandic/face-api`](https://github.com/vladmandic/face-api) on TensorFlow.js (WebAssembly) |
| Tests | Node test runner, Supertest |

## Architecture

```
React (browser)  -- JSON or image over HTTP -->  Express API  -- SQL -->  MySQL
                                                      |
                                                      +--> worker thread: face models
```

```
backend/
  database/migrations/   SQL schema
  src/config/            environment and database connection
  src/middleware/        login, roles, validation, uploads, errors
  src/routes/            URLs and the rules for each one
  src/controllers/       turn HTTP requests into service calls
  src/services/          business logic and SQL
  src/services/face/     face engine, matching, encrypted image storage
  tests/
frontend/src/
  auth/                  signed-in user and protected routes
  services/              API calls
  hooks/  components/  layouts/
  pages/                 student, faculty, admin, shared
```

A request passes through route, middleware, controller and service, in that order. Only services contain SQL.

### How a student is verified

1. The student gives consent on their Profile page.
2. An administrator checks their identity card and captures three samples. Students cannot enrol themselves, because someone could register a friend's face. A face that already belongs to another student is refused.
3. Faculty start a session. The browser sends one camera frame for each student.
4. The server finds the face and turns it into 128 numbers (a descriptor). It compares them with the enrolled students of that class.
5. The student is marked present only if the closest match is within the limit **and** clearly closer than the second-best match. Otherwise the capture waits for faculty review.
6. Closing the session marks everyone else absent and publishes the register to the class.

Decisions are made on the server, so a modified browser cannot claim a match. The match limit is 0.42, stricter than the commonly used 0.6: during development, two different people in the library's sample photos were only 0.45 apart.

To use another recognition technology, replace `backend/src/services/face/faceEngine.js` and keep its `analyseFace` function.

### How students mark their own attendance

1. Faculty start a session. The page shows a QR code that is replaced every 30 seconds.
2. The student signs in on their phone, opens **Mark attendance** and scans it. The server checks the code, the session and the student's enrolment in the class, then opens a three-minute window for that student.
3. The student's face is compared with the class, as above. It must match the **signed-in** student, whatever the request says.
4. The faculty page updates every three seconds: who is present, who has scanned, and whose face check failed.

After five failed matches a student has to speak to faculty. The latest failed capture waits for faculty review. A picture of a successful check-in is not stored. Only hashes of the codes are stored, and a code is no use without a matching face.

### Limits of face verification

- Self check-in makes misuse harder, but does not prevent it. A code can be photographed and sent to someone within its 30 seconds, and nothing proves that a phone is in the room. Faculty should compare the count with the people present.
- There is no liveness detection. A good photo or video held up to the camera could pass, so faculty must watch the camera.
- Accuracy depends on lighting and camera, and face models can be less accurate for some groups of people. Test with your own students before relying on it, and keep manual review available.
- Biometric data is regulated in many countries. Check the law and your institution's policy before real use.

### Security

- Passwords are hashed with bcrypt. Login tokens are random, stored only as hashes, and sent in an `httpOnly`, `SameSite=Strict` cookie. Sessions can be ended at once.
- Every API route checks the role. Session, record and image routes also check that the class belongs to the faculty member.
- All SQL is parameterised and all input is validated.
- Face templates and captured images are encrypted with AES-256-GCM. Images are deleted after a configurable time.

## Database

| Table | Purpose |
| --- | --- |
| `users`, `students`, `faculty` | Accounts, with one profile per role |
| `user_sessions` | Active logins |
| `courses`, `semesters`, `sections`, `subjects` | Academic structure |
| `faculty_subject_assignments` | A class: one subject, one section, one faculty member |
| `student_subject_enrolments` | Students in each class |
| `class_schedules` | Weekly timetable |
| `attendance_sessions` | One lecture for which attendance was taken |
| `attendance_records` | Present or absent, once per student and session |
| `attendance_corrections` | History of manual entries and changes |
| `camera_verifications` | Every camera attempt and its review |
| `biometric_consents`, `face_templates` | Consent and encrypted face samples |
| `system_settings` | Platform rules |

Unique keys enforce the important rules in the database itself: one record per student and session, one active session per class, and one session per timetable slot and day.

## Installation

You need Node.js 20.19 or later (22.12 or later on the 22 line) and MySQL 8 or later.

**1. Install and create the configuration**

```bash
git clone https://github.com/Krishdev771/CampusLedger.git
cd CampusLedger
npm install
npm run setup
```

`npm run setup` installs both applications and creates `backend/.env` with a new encryption key.

**2. Create a MySQL user**

Run `mysql -u root -p` and enter the following, with a password of your own:

```sql
CREATE USER 'campusledger'@'localhost' IDENTIFIED BY 'choose_a_password';
GRANT ALL PRIVILEGES ON `campusledger%`.* TO 'campusledger'@'localhost';
```

The `%` also covers the temporary databases used by the tests.

**3. Set the password** as `DB_PASSWORD` in `backend/.env`.

**4. Create the tables and load the sample data**

```bash
npm run db:migrate
npm run db:seed
```

**5. Start**

```bash
npm run dev
```

Open http://localhost:5173. The API runs on port 4000.

### Use it from a phone

Phones allow the camera only on a secure address, so start the app with HTTPS instead:

```bash
npm run dev:phone
```

Open the **Network** address it prints, such as `https://192.168.1.10:5173`, on the computer and on the phone. Both must be on the same Wi-Fi. The certificate is self-signed, so each browser shows a warning once; continue past it only for this address. Everyone on that network can reach the login page while this runs. Some campus and guest networks block devices from reaching each other; a phone hotspot usually works.

### Configuration

All settings are in `backend/.env` and described in [`backend/.env.example`](backend/.env.example).

| Variable | Meaning |
| --- | --- |
| `PORT` | API port |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `DB_SSL` | `true` to use TLS, needed when MySQL is on another machine |
| `DB_TIMEZONE` | Time zone for class dates, for example `+05:30` |
| `SESSION_HOURS` | Length of a login |
| `COOKIE_SECURE` | `true` when served over HTTPS |
| `FACE_ENCRYPTION_KEY` | Encrypts face data. Keep a safe copy |
| `SEED_PASSWORD` | Password of the sample accounts |

### Sample accounts

These exist only after `npm run db:seed`, which refuses to run in production. The password is the `SEED_PASSWORD` value, `Campus@123` by default.

| Role | Email |
| --- | --- |
| Administrator | `admin@campusledger.test` |
| Faculty | `meera.krishnan@campusledger.test` |
| Student | `krish.tanwar@campusledger.test` |

The sample people are invented and have no face data. Their past attendance is stored as manual entries.

### Update an existing installation

Run `npm run setup` and `npm run db:migrate`. Migrations only add what is new and keep existing records.

### Try the camera workflow

1. Sign in as the student, open **Profile** and agree to face verification.
2. Sign in as the administrator, open **People**, choose **Face** for that student and capture three samples.
3. Sign in as the faculty member, choose **Start unscheduled session**, pick CS251 section A and verify the student.
4. Close attendance, then sign in as the student and open **Who was present**.

Browsers allow the camera only on `localhost` or over HTTPS.

### Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the API and the frontend |
| `npm test` | Runs the backend tests in temporary databases |
| `npm run build` then `npm start` | Builds the frontend and serves everything from the API port |
| `npm run db:reset` | **Deletes all data**, then recreates the sample data |

The tests cover login, roles, calculations, admin features and the full camera workflow, using the real face models on the sample photos of the face library.

API reference: [docs/API.md](docs/API.md)

## Screenshots

**Student overview**
![Student overview](docs/screenshots/student-overview.png)

**Who was present**
![Classmates present in a lecture](docs/screenshots/student-who-was-present.png)

**Attendance session with QR code**
![Attendance session with QR code](docs/screenshots/faculty-session.png)

**Faculty class statistics**
![Faculty class statistics](docs/screenshots/faculty-class.png)

**Administrator overview**
![Administrator overview](docs/screenshots/admin-overview.png)

## Future improvements

- Liveness detection, to stop photos and videos
- Export of registers to CSV or PDF
- Bulk import of students
- Email alerts for low attendance
- Password reset by email
