# ResQTrack
## Vehicle Checkpoint Monitoring & Emergency Rescue Management System

ResQTrack is a full-stack MERN (MongoDB, Express, React, Node.js) web application designed for forest areas, remote biosphere reserves, hill stations, and isolated locations.

The primary objective is to assist police officers, checkpoint personnel, and emergency rescue units in monitoring vehicles that enter remote territories and ensuring their safe return before designated deadlines.

---

### Key System Capabilities

1. **Role-Based Command Portals**:
   - **Police Command**: Full administrative control, all checkpoints, live spatial map, overdue vehicle alerts, emergency rescue case management, audit logs, and analytics.
   - **Checkpoint Staff**: Station-scoped vehicle entry registration, exit verification, manual & OCR plate scanning, and local overdue monitoring.
   - **Rescue Teams**: Assigned mission queue, driver contact information, last known spatial coordinates, live operational status updates, and chronological rescue notes.

2. **Automated Overdue Detection**:
   - A server-side scheduled daemon (`node-cron`) automatically audits active vehicle journeys every minute.
   - If a return deadline passes without a recorded exit, the vehicle is flagged as `OVERDUE`.
   - Generates an investigative verification alert and broadcasts it in real-time via Socket.IO.

3. **GPS & Checkpoint Spatial Tracking**:
   - Real-time interactive Leaflet map featuring CartoDB Dark Matter styling.
   - Clear distinction between checkpoint fixed sensor proximity vs. direct GPS transponder telemetry.
   - Built-in GPS telemetry simulator to test live vehicle movements.

4. **Camera OCR Scanner Interface**:
   - Manual license plate lookup and camera-based OCR simulation pipeline ready for OpenCV integration.

---

### Technology Stack

- **Database**: MongoDB (Local `mongodb://127.0.0.1:27017/resqtrack` with zero-friction in-memory fallback engine).
- **Backend**: Node.js, Express.js, Socket.IO, JWT, bcryptjs, node-cron, Mongoose.
- **Frontend**: React 18, Vite, Tailwind CSS, React Router DOM v6, Axios, Leaflet, Recharts, Lucide Icons.

---

### Project Structure

```text
ResQTrack/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/       # ProtectedRoute, UI widgets
│   │   ├── context/          # AuthContext, SocketContext
│   │   ├── layouts/          # DashboardLayout (Sidebar, Command Header)
│   │   ├── pages/            # 14 System Pages
│   │   │   ├── Login.jsx
│   │   │   ├── PoliceDashboard.jsx
│   │   │   ├── CheckpointDashboard.jsx
│   │   │   ├── RescueDashboard.jsx
│   │   │   ├── VehicleRegistration.jsx
│   │   │   ├── VehicleVerification.jsx
│   │   │   ├── CheckpointManagement.jsx
│   │   │   ├── VehicleJourneyHistory.jsx
│   │   │   ├── OverdueAlerts.jsx
│   │   │   ├── EmergencyCaseManagement.jsx
│   │   │   ├── GpsTrackingMap.jsx
│   │   │   ├── UserManagement.jsx
│   │   │   ├── ReportsAndAnalytics.jsx
│   │   │   └── ProfileSettings.jsx
│   │   ├── services/         # Axios API client (JWT interceptors)
│   │   ├── index.css         # Dark theme & custom scrollbars
│   │   ├── main.jsx
│   │   └── App.jsx
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
├── server/
│   ├── config/               # db.js (Local MongoDB + Fallback)
│   ├── controllers/          # Business logic for all modules
│   ├── middleware/           # auth.js (JWT & RBAC), errorHandler.js
│   ├── models/               # 7 Mongoose Schemas (User, Checkpoint, Vehicle, Journey, Scan, Alert, Case)
│   ├── routes/               # Modular Express API routes
│   ├── services/             # overdueMonitor.js (Cron daemon & Socket notifications)
│   ├── utils/                # seed.js (Rich sample data), jwt.js
│   ├── .env.example
│   ├── .env
│   ├── server.js
│   └── package.json
├── package.json
└── README.md
```

---

### Quick Start Guide

#### 1. Start Backend Server
In a terminal:
```bash
cd d:\Projects\ResQTrack\server
npm run dev
```
Backend will start on `http://localhost:5000`.

#### 2. Seed Database (Optional / Auto-seeds on empty start)
```bash
cd d:\Projects\ResQTrack\server
npm run seed
```

#### 3. Start Frontend Client
In a second terminal:
```bash
cd d:\Projects\ResQTrack\client
npm run dev
```
Frontend will be accessible at `http://localhost:5173`.

---

### Demonstration Accounts

The login interface includes **one-click role demonstration buttons** for testing:

| Role | Email | Password | Assigned Scope |
| :--- | :--- | :--- | :--- |
| **Police Officer** | `police@resqtrack.gov` | `Password123` | Central HQ (Full System Access) |
| **Checkpoint Staff** | `staff@resqtrack.gov` | `Password123` | Bandipur North Gate (`CP-B01`) |
| **Rescue Team Lead** | `rescue@resqtrack.gov` | `Password123` | Search & Recovery Unit Alpha |

---

### End-to-End Operational Workflow

1. **Intake Registration**:
   - Log in as Checkpoint Staff or Police.
   - Navigate to **Vehicle Registration**.
   - Input number plate (e.g. `KA-04-ME-2041`) or click **Trigger Camera Plate Scan (OCR)**.
   - Enter driver details, passenger count, expected return deadline, and submit.
   - Vehicle journey status transitions to `ACTIVE`.

2. **Passage Scans**:
   - At intermediate or exit posts, use **Vehicle Verification & Scanner**.
   - Type plate or simulate OCR scan.
   - Select `INTERMEDIATE` to record progress, or `EXIT` to mark journey `COMPLETED`.

3. **Overdue Deadline Monitoring**:
   - If scheduled return deadline elapses without an exit scan, the background daemon changes status to `OVERDUE`.
   - Real-time notification is broadcast to all dashboards via Socket.IO.
   - Under **Overdue Alerts**, officers can review the delay and decide to dispatch an Emergency Case.

4. **Rescue Mission Coordination**:
   - Police officer authorizes an **Emergency Case** and assigns it to Rescue Unit.
   - Rescue Unit sees case on **Rescue Dashboard**, marks milestones (`EN_ROUTE`, `ON_SITE`, `LOCATED`, `RESCUED`, `RESOLVED`), and logs progress notes.
   - Coordinates visual search on the **GPS Tracking Map**.
