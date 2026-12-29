# API reference

Base path: `/api`. Requests and responses use JSON unless noted.

- Login is kept in a cookie. Every request that changes data must also send the header `X-Requested-With: CampusLedger`.
- Errors look like `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }`.
- Paged lists accept `page` and `limit` (at most 100) and return `{ items, total, page, limit }`.
- Dates are `YYYY-MM-DD`. `dayOfWeek` runs from 0 (Monday) to 6 (Sunday).

## Login: `/auth`

| Method and path | Purpose |
| --- | --- |
| `POST /login` | `{ email, password }` |
| `POST /logout` | Ends this login |
| `GET /me` | The signed-in user |
| `POST /change-password` | `{ currentPassword, newPassword }`, ends all other logins |

## Students: `/student`

| Method and path | Purpose |
| --- | --- |
| `GET /profile` | Profile and face enrolment state |
| `GET /summary?semesterId=` | Totals, overall and by subject |
| `GET /semesters` | Semesters of the student |
| `GET /attendance` | History. Filters: `semesterId, subjectId, status, from, to` |
| `GET /upcoming` | Classes of the next seven days |
| `GET /classes/:assignmentId/lectures?date=` | Closed lectures of a class |
| `GET /lectures/:sessionId/classmates` | Students present: name and roll number |
| `POST /face-consent`, `DELETE /face-consent` | Give or withdraw consent. Withdrawing deletes face data |

## Faculty: `/faculty`

Limited to classes assigned to the signed-in faculty member.

| Method and path | Purpose |
| --- | --- |
| `GET /classes`, `GET /schedule` | Assigned classes, timetable |
| `GET /classes/:assignmentId/statistics` | Students and recent sessions |
| `GET /classes/:assignmentId/students/:studentId` | Records of one student |
| `GET /sessions` | Filters: `subjectId, assignmentId, semesterId, status, from, to` |
| `POST /sessions` | `{ assignmentId, scheduleId?, topic? }` |
| `GET /sessions/:id` | Session, register and camera log |
| `POST /sessions/:id/verify` | Form data: `image`, optional `studentId`. Returns the outcome |
| `PUT /sessions/:id/records/:studentId` | `{ status, reason }`, manual entry or correction |
| `POST /sessions/:id/close` | `{ dismissPending }`, marks the rest absent |
| `POST /sessions/:id/cancel` | Discards the session |
| `POST /verifications/:id/review` | `{ action: "approve", studentId, reason }` or `{ action: "dismiss" }` |
| `GET /verifications/:id/image` | Captured image (JPEG) |

Verification outcomes: `matched`, `duplicate`, `no_match`, `ambiguous`, `no_face`, `multiple_faces`, `low_quality`.

## Administrators: `/admin`

| Method and path | Purpose |
| --- | --- |
| `GET /overview?semesterId=` | Platform statistics |
| `GET /users?role=` | Filters: `search, sectionId, isActive` |
| `POST /users`, `PUT /users/:id` | Create or edit an account |
| `PATCH /users/:id/active` | `{ isActive }` |
| `GET, POST, DELETE /students/:id/face` | Enrolment state, add a sample (`image`), delete samples |
| `GET, POST /courses`, `PUT, DELETE /courses/:id` | Also for `/semesters`, `/sections` and `/subjects` |
| `GET, POST /assignments`, `DELETE /assignments/:id` | Classes |
| `PUT /assignments/:id/faculty` | `{ facultyId }` |
| `GET, POST /assignments/:id/students` | Enrolled students, enrol by `{ rollNumber }` |
| `DELETE /assignments/:id/students/:studentId` | Remove an enrolment |
| `GET, POST /schedules`, `PUT, DELETE /schedules/:id` | Timetable |
| `GET /sessions`, `GET /sessions/:id` | All sessions |
| `PUT /sessions/:id/records/:studentId` | Correct a closed session |
| `GET /verifications/:id/image` | Captured image (JPEG) |
| `GET, PATCH /settings` | Platform settings |
