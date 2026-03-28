# TADIS (Drainage Monitoring) – Full Stack

TADIS is a drainage monitoring system with:
- **Backend**: Express + MongoDB + Socket.IO (`tadis/backend`)
- **Frontend**: Vite + React + Tailwind + Leaflet + Chart.js (`frontend`)
- **ESP32**: sensor ingestion example (`esp32-example`)

## Installation

### Prerequisites
- Node.js (LTS recommended)
- MongoDB (local or Atlas)

### Backend setup

```bash
cd tadis/backend
npm install
```

Create `.env` (use `.env.example` as a base):

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://localhost:27017/tadis
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CORS_ORIGINS=http://localhost:5173
```

Run backend:

```bash
npm run dev
```

### Frontend setup

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Run frontend:

```bash
npm run dev
```

## Production build (serve frontend from backend)

Build the frontend:

```bash
cd frontend
npm run build
```

Start backend with `NODE_ENV=production` so it serves `frontend/dist`:

```bash
cd tadis/backend
set NODE_ENV=production
npm start
```

Then open the backend URL in a browser (default `http://localhost:5000`).

## Environment variables

### Backend (`tadis/backend/.env`)
- **`PORT`**: Express + Socket.IO port (default 5000)
- **`MONGO_URI`**: Mongo connection string
- **`JWT_SECRET`**: signing secret for auth JWTs
- **`JWT_EXPIRES_IN`**: JWT TTL (e.g. `1d`)
- **`CORS_ORIGINS`**: comma-separated list or `*`
- **`NODE_ENV`**: `development` or `production`

### Frontend (`frontend/.env`)
- **`VITE_API_BASE_URL`**: API base, typically `http://localhost:5000/api`
- **`VITE_SOCKET_URL`**: Socket.IO base, typically `http://localhost:5000`

## ESP32 integration guide

### Backend endpoint used
- `POST /api/sensors/reading`

Expected JSON (example):

```json
{
  "sensorId": "SEN-001",
  "capturedAt": "2026-03-27T12:00:00.000Z",
  "waterLevelCm": 84.2,
  "flowRateLpm": 12.3,
  "rainfallMm": 0,
  "temperatureC": 30.5,
  "qualityScore": 100
}
```

### Duplicate alert prevention + severity
Backend creates alerts from incoming readings using the alert service:
- Prevents duplicates per-sensor within a recent time window
- Emits realtime updates to ward rooms and the commissioner room

## API documentation (high level)

### Auth
- `POST /api/auth/login` (phone + password → JWT)
- `POST /api/auth/verify` (Bearer JWT → decoded user)

### Sensors
- `POST /api/sensors/reading` (ESP32 ingestion)
- `GET /api/sensors/:sensorId` (sensor + last reading)
- `GET /api/sensors/status/all` (commissioner/admin)

### Alerts
- `GET /api/alerts/active` (engineer; assigned wards)
- `GET /api/alerts/ward/:ward` (public)
- `POST /api/alerts/:alertId/acknowledge`
- `POST /api/alerts/:alertId/dispatch`
- `POST /api/alerts/:alertId/resolve`
- `GET /api/alerts/statistics` (commissioner/admin)

### Commissioner
- `GET /api/commissioner/dashboard`
- `GET /api/commissioner/alerts`
- `GET /api/commissioner/reports/daily`

### Citizen
- `POST /api/citizen/register`
- `POST /api/citizen/verify`
- `GET /api/citizen/alerts/:ward`

## Testing scenarios

1. **Backend health**
   - `GET /health` should return `200`.

2. **ESP32 ingestion**
   - POST a reading to `/api/sensors/reading` using a known `sensorId`.
   - Confirm a `Reading` is created and `Sensor.lastSeenAt` updates.

3. **Alert creation + realtime**
   - After a reading, confirm an `Alert` is created (if not a duplicate).
   - Engineer dashboard should receive `new_alert` / `alert:new` events.

4. **Engineer actions**
   - Acknowledge → status becomes `acknowledged`
   - Dispatch → status becomes `in-progress`
   - Resolve → status becomes `resolved`

5. **Escalation**
   - Leave an alert unacknowledged and verify escalation levels update every 5 minutes.

