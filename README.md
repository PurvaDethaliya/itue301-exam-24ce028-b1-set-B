# MediSlot – Clinic Appointment Booking System

**Course:** ITUE301 – Advanced Web Development Frameworks (Set B)  
**Student Roll Number:** 24CE028  

## 1. Objective

MediSlot is a full-stack clinic appointment booking web application enabling patients to register, authenticate with JWTs, view available doctors with live fee calculation, book in-person or video consultations without double-booking races, filter and cancel appointments, and allowing doctors to manage consultation status workflows and doctor availability.

## 2. Technology Stack

- **Frontend:** React 18, Vite 5, React Router DOM v6, JavaScript, CSS, Fetch API (`React.lazy` & `React.Suspense`)
- **Backend:** Node.js (`v22.18.0`), Express.js, REST API, JWT (`jsonwebtoken`), `bcrypt`, `dotenv`, `cors`
- **Database:** MongoDB (`8.2`), Mongoose (`8.9`)
- **Caching & Events:** `node-cache` (60s TTL), Node.js `EventEmitter`

## 3. Core Features

- Role-based JWT authentication (`patient` registration enforced server-side, `1h` token expiration).
- Live consultation fee calculation (`video` = `Math.round(consultationFee * 0.8)`, `in-person` = `consultationFee`) computed both during React rendering and authoritatively on the backend.
- Midnight-UTC date normalization, past-date rejection, and 8 fixed clinic time slots (`09:00`–`12:30`).
- Double-booking protection combining application-level `findOne` checks with a MongoDB partial unique index `{ doctorId: 1, date: 1, timeSlot: 1 }` over active statuses so concurrent booking races fail atomically (`409 Conflict`) while cancelled slots remain rebookable.
- Forward-only doctor consultation workflow (`booked` → `checked-in` → `in-consultation` → `completed`).
- `node-cache` (`doctors:all`, `TTL = 60s`) with `X-Cache: MISS` / `HIT` headers and automatic cache invalidation on `PATCH /api/v1/doctors/:id`.
- Asynchronous non-blocking SMS reminder simulation using a shared `EventEmitter` (`appointment-booked`).
- Lazy-loaded `/doctor` route (`React.lazy` + `Suspense`) with role protection.

## 4. Folder Structure

```text
d:\practicalexam\
├── backend\
│   ├── config\db.js
│   ├── controllers\
│   │   ├── appointmentController.js
│   │   ├── authController.js
│   │   └── doctorController.js
│   ├── events\appointmentEvents.js
│   ├── listeners\reminderListener.js
│   ├── middleware\
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models\
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes\
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── seed\seedDoctors.js
│   ├── utils\
│   │   ├── cache.js
│   │   └── constants.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── server.js
├── frontend\
│   ├── src\
│   │   ├── components\
│   │   │   ├── AppointmentCard.jsx
│   │   │   ├── NavBar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context\AuthContext.jsx
│   │   ├── pages\
│   │   │   ├── BookAppointmentPage.jsx
│   │   │   ├── DoctorPanel.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyAppointmentsPage.jsx
│   │   ├── services\api.js
│   │   ├── styles\style.css
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── README.md
└── 24CE028_SetB_Report.pdf
```

## 5. Prerequisites

- Node.js >= 18 (verified on `v22.18.0`) and npm (`10.9.3`)
- MongoDB Server running locally or MongoDB Atlas connection string

## 6. MongoDB Setup

1. Ensure MongoDB is running on `127.0.0.1:27017` (or set an Atlas URI).
2. Seed the clinic doctors and doctor account idempotently:
   ```bash
   cd backend
   npm run seed
   ```
   *(On Windows PowerShell where `npm.ps1` is restricted, run `npm.cmd run seed`.)*

## 7. Environment Configuration

Copy the `.env.example` templates and do not commit real `.env` files:

**`backend/.env`** (from `backend/.env.example`):
```env
MONGO_URI=mongodb://127.0.0.1:27017/medislot
JWT_SECRET=replace_with_a_strong_random_secret_key
PORT=5000
```
*(Note: If port `5000` is occupied on your local machine, set `PORT=5001` in `backend/.env` and update `VITE_API_URL` accordingly.)*

**`frontend/.env`** (from `frontend/.env.example`):
```env
VITE_API_URL=http://localhost:5000/api/v1
```

## 8. Backend Installation and Startup

```bash
cd backend
npm install
npm run seed
npm start
```
(`npm start` runs `node server.js`, connecting to MongoDB and registering the EventEmitter listener before accepting HTTP requests.)

## 9. Frontend Installation and Startup

```bash
cd frontend
npm install
npm run dev
```
Production build:
```bash
npm run build
```

## 10. REST API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Register a new patient (ignores client `role`, forces `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Verify password via `bcrypt` and issue 1-hour JWT (`{ id, role }`) |
| `GET` | `/api/v1/doctors` | Public | List doctors with fees; cached 60s via `node-cache` (`X-Cache: MISS/HIT`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor only | Toggle `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient only | Validate input, compute fee, check clash, save booking (`201`), emit event |
| `GET` | `/api/v1/appointments/my` | Patient only | Return logged-in patient's appointments sorted newest first with populated doctor |
| `GET` | `/api/v1/appointments` | Doctor only | Return clinic appointments for DoctorPanel status management |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner only | Cancel a `booked` appointment (`403` if non-owner, `400` if non-`booked`) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor only | Advance forward-only status (`booked` → `checked-in` → `in-consultation` → `completed`) |

## 11. Richardson Maturity Model

**Level Achieved:** **Level 2 (HTTP Verbs & Status Codes)**  
The API exposes distinct resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`) and pairs standard HTTP methods (`GET`, `POST`, `PATCH`) with semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because JSON responses do not embed HATEOAS hypermedia control links.

## 12. Lazy-Loading Bundle-Size Comparison (Task 2E)

Measured directly from `npm run build` (`vite build`) before and after applying `React.lazy` and `Suspense` to `DoctorPanel`:

| Build Variant | Main JS Bundle | Gzip Size | Separate `DoctorPanel` Chunk |
| --- | --- | --- | --- |
| Baseline (Eager import, initial UI) | `index-Dymz_T5J.js` — **183.99 kB** | 58.61 kB | None (bundled in main chunk) |
| After `React.lazy` + `Suspense` | `index-q9EJX5GC.js` — **194.97 kB** | 61.53 kB | `DoctorPanel-D7vyZDPt.js` — **9.87 kB** (gzip: 2.94 kB) |

`dist/index.html` references only `index-q9EJX5GC.js`, so `DoctorPanel-D7vyZDPt.js` is requested only when an authenticated `doctor` user navigates to `/doctor`.

## 13. Cache MISS / HIT Measurement (Task 5B)

Measured end-to-end against `GET /api/v1/doctors` (`node-cache`, key `doctors:all`, TTL `60s`), invalidating the cache between runs via `PATCH /api/v1/doctors/:id`:

| Request | Run 1 | Run 2 | Run 3 | Average |
| --- | --- | --- | --- | --- |
| **MISS** (`X-Cache: MISS`) | 12.60 ms | 7.09 ms | 5.97 ms | **8.55 ms** |
| **HIT** (`X-Cache: HIT`) | 5.31 ms | 3.02 ms | 2.66 ms | **3.66 ms** |

*(Server-side `requestLogger` timings for the same runs averaged `7.15 ms` on MISS vs `1.66 ms` on HIT.)*

Serving doctor records from in-memory `node-cache` eliminated the MongoDB round-trip and cut average response time by more than half (`8.55 ms` down to `3.66 ms`).

## 14. EventEmitter Asynchronous Processing

`events/appointmentEvents.js` exports a singleton `EventEmitter`. After `POST /api/v1/appointments` saves the appointment, it emits `appointment-booked` without awaiting the listener. `listeners/reminderListener.js` (registered once at startup) logs `[REMINDER] start`, waits 2 seconds asynchronously to simulate an SMS dispatch, logs `[REMINDER] done`, and wraps execution in `try/catch` plus an `'error'` handler so listener failures never crash Express.

Actual captured server console log:
```text
[REMINDER] start [2026-12-08T09:01:20.201Z] Appointment MS1796720480192225 (Dr. Ananya Sharma, 2026-12-25 09:00)
[POST] [/api/v1/appointments] [201] [13.19 ms]
[REMINDER] done [2026-12-08T09:01:22.215Z] Simulated SMS reminder dispatched for MS1796720480192225
```

## 15. Multi-Instance Scaling Analysis (Task 5E)

When MediSlot scales to three backend instances behind a load balancer, in-memory `node-cache` diverges per process (a `PATCH /api/v1/doctors/:id` invalidation on one instance leaves stale data on the other two), `EventEmitter` events remain trapped inside the emitting process, and simultaneous booking requests hitting different instances can race past application-side `findOne` checks. To keep every API instance stateless and horizontally scalable, replace `node-cache` with a shared **Redis** cache, replace local `EventEmitter` with a durable message broker/queue (such as **Redis Streams / BullMQ / RabbitMQ**), and enforce booking exclusivity via **atomic database unique constraints or transactions**.

## 16. Testing Instructions

1. Start MongoDB, seed doctors (`npm run seed`), and start the backend (`npm start`).
2. Test all 8+ REST endpoints using Postman/Thunder Client (register, login, `GET /doctors` MISS/HIT headers, `PATCH /doctors/:id` cache invalidation, `POST /appointments` `201` + `409` conflict + `400` past-date/invalid-slot, `PATCH /appointments/:id/cancel` `403`/`200`/`400`, `PATCH /appointments/:id/status` forward transitions).
3. Start the frontend (`npm run dev` or `npm run preview`), verify patient registration/login, live fee preview, `MyAppointmentsPage` filters & cancel state updates, and Chrome DevTools Network tab under **Slow 3G** showing `DoctorPanel-*.js` downloads only upon opening `/doctor`.

## 17. Sample Logins & Seeded Doctors

- **Seeded Doctor Accounts** *(password for all: `Doctor@123`, role: `doctor`)*:
  - `doctor@medislot.com` — Dr. Ananya Sharma
  - `rohan@medislot.com` — Dr. Rohan Mehta
  - `kavita@medislot.com` — Dr. Kavita Nair
  - `vikram@medislot.com` — Dr. Vikram Joshi
- **Patient Account:** Register via `/` ("Patient Register" tab) or `POST /api/v1/auth/register`.
- **Seeded Doctors:**
  - `Dr. Ananya Sharma` — Cardiology — ₹1200 (`isAvailable: true`)
  - `Dr. Rohan Mehta` — Dermatology — ₹800 (`isAvailable: true`)
  - `Dr. Kavita Nair` — General Medicine — ₹500 (`isAvailable: true`)
  - `Dr. Vikram Joshi` — Orthopedics — ₹1500 (`isAvailable: false`)

## 18. Security Notes

- Passwords are hashed with `bcrypt` (10 salt rounds) and excluded by default (`select: false`).
- `JWT_SECRET` is loaded strictly from `.env` and never hardcoded or committed.
- Public registration ignores client-supplied `role` and always persists `role: 'patient'`.
- Appointment fees are computed strictly on the server from the doctor's database fee.
- Error responses use `{ success: false, message }` and never leak stack traces.
