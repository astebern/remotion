# ReMotion

ReMotion is an IoT + AI-assisted post-stroke rehabilitation prototype. It combines connected sensor modules, a FastAPI backend, and a React/Vite dashboard to support upper-limb and hand exercise monitoring.

The current demo is built for local use. ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## System Modules

- IMU module: ESP32 + MPU6050 -> `POST /api/imu-data`
- Finger Extension + flex sensor: active hand module -> `POST /api/finger-extension-data`
- Camera/Posture module: MediaPipe webcam posture stream -> `POST /api/posture-data`
- FastAPI backend: ingestion, in-memory storage, rule-based analysis, dashboard APIs
- React/Vite frontend: Dashboard, Exercises, Session, Results, and Progress pages

`POST /api/grip-data` remains as legacy compatibility only. New hand-module work should use `POST /api/finger-extension-data`.

Active exercise ids:

```text
elbow_flexion
front_arm_raise
side_arm_raise
circular_motion
finger_extension
```

## Tech Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- Backend: FastAPI, Pydantic
- Storage: in-memory prototype storage
- AI webcam posture analysis: MediaPipe PoseLandmarker local script
- Sensor analysis: rule-based processing and backend fusion contract; no trained ML model is implemented
- Planned later: database persistence, authentication, and production webcam UX

## Setup

Install frontend dependencies from the project root:

```powershell
cd <project-root>
npm install
```

Create a local frontend environment file:

```powershell
Copy-Item .env.example .env.local
```

Install backend dependencies if the virtual environment is not already prepared:

```powershell
cd <project-root>
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Environment

`.env.example` contains:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=true
```

For backend mode, use this in `.env.local`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=false
```

For frontend-only mock mode:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=true
```

Restart Vite after changing `.env.local`.

Environment note:
- `.env.example` is committed as a safe template.
- `.env.local` is local-only and should not be committed.
- Do not place API keys, passwords, or private tokens in frontend `VITE_` variables because they are exposed to the browser build.

## Run Locally

Start the backend:

```powershell
cd <project-root>
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

For ESP32 devices on the same WiFi, run the backend on all network interfaces:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Use ipconfig on Windows to find the laptop local IPv4 address. ESP32 devices on the same WiFi should use the laptop IP address instead of 127.0.0.1.

Seed demo data from the project root:

```powershell
cd ..
backend\.venv\Scripts\python.exe backend\scripts\send_dummy_data.py
```

Run the posture rule test:

```powershell
backend\.venv\Scripts\python.exe backend\scripts\test_posture_rules.py
```

Run the optional AI webcam posture stream after placing the model at `backend/models/pose_landmarker.task`:

```powershell
backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py `
  --backend-url http://127.0.0.1:8000 `
  --patient-id P001 `
  --exercise-type elbow_flexion `
  --camera-index 0 `
  --interval-ms 500 `
  --valid-payload-target 10 `
  --invalid-frame-threshold 999 `
  --no-preview
```

The MediaPipe script reads shoulder and hip landmarks with PoseLandmarker, then sends posture summaries to `POST /api/posture-data`. For demos, `--valid-payload-target` lets the script stop automatically after enough valid posture payloads are sent, and `--invalid-frame-threshold 999` prevents invalid stop frames from overwriting valid demo results. The `pose_landmarker.task` model file is local-only and is not committed.

Start the frontend:

```powershell
npm run dev
```

Open the Vite URL printed in the terminal, usually:

```text
http://localhost:3001
```

## Build and Validation

```powershell
npm run lint
npm run build
```

## Frontend Pages

- Dashboard: patient summary, device status, backend/mock mode, latest result, posture warning, and sensor fusion summary
- Exercises: exercise catalog and selected-exercise start flow
- Session: selected exercise instructions, target reps, sensor mode, webcam placeholder, and current data source status
- Results: latest exercise result, repetitions, ROM, extension force indicator, feedback, data sources, and score breakdown
- Progress: weekly exercise monitoring trends and adherence summary

## API Summary

```text
GET  /
GET  /api/exercises
GET  /api/device-status
GET  /api/dashboard-summary
GET  /api/exercise-result
GET  /api/patient-progress
GET  /api/sensor-records-count
POST /api/imu-data
POST /api/finger-extension-data
POST /api/posture-data
POST /api/grip-data
```

Compatibility note: `/api/grip-data` is legacy-only for older grip/pressure payloads. It should remain available until compatibility support is formally retired.

## Sensor Responsibility and Fusion Contract

Sensor responsibilities in the current prototype:

- IMU: repetition, ROM estimate, and movement stability. Real hardware streaming is still baseline/demo until the ESP32 + MPU6050 integration is active.
- Finger Extension / Flex Sensor: finger extension percentage, extension repetition, and `extension_force_indicator`. Real flex sensor streaming is still demo/pending until hardware integration is active.
- AI Webcam: posture monitoring, shoulder compensation, body tilt, and camera frame validity. This is currently working through `backend/scripts/mediapipe_posture_stream.py`.

`GET /api/exercise-result` may include backend fusion attribution:

```json
{
  "data_sources": {
    "imu": "baseline",
    "finger_extension": "not_relevant",
    "posture": "live"
  },
  "score_breakdown": {
    "repetition_score": 100,
    "rom_score": 91,
    "extension_score": null,
    "posture_score": 100
  },
  "result_confidence": "medium"
}
```

Allowed source states are `live`, `baseline`, `demo`, `pending`, `missing`, and `not_relevant`. Confidence values are `high`, `medium`, and `low`.

## Folder Structure

```text
backend/
  app/
    main.py
    schemas.py
    analysis.py
    storage.py
    data.py
  scripts/
    mediapipe_posture_stream.py
    send_dummy_data.py
    test_posture_rules.py
  models/
    pose_landmarker.task  (local-only, ignored by git)

docs/
  DEMO_RUNBOOK.md
  HARDWARE_API_CONTRACT.md
  CAMERA_POSTURE_MODULE_PLAN.md
  FINAL_DEMO_READINESS.md
  SYSTEM_EVIDENCE_MAP.md
  FINAL_HANDOVER_SUMMARY.md

src/
  components/
    layout/
    ui/
  data/
  pages/
    Dashboard.tsx
    Exercises.tsx
    Session.tsx
    Results.tsx
    Progress.tsx
  services/
  types/
  utils/
```

## Important Docs

- [Local demo runbook](docs/DEMO_RUNBOOK.md)
- [Hardware API contract](docs/HARDWARE_API_CONTRACT.md)
- [Camera/Posture module plan](docs/CAMERA_POSTURE_MODULE_PLAN.md)
- [Final demo readiness checklist](docs/FINAL_DEMO_READINESS.md)
- [System evidence map](docs/SYSTEM_EVIDENCE_MAP.md)
- [Final handover summary](docs/FINAL_HANDOVER_SUMMARY.md)

## Limitations and Safety Notes

- In-memory data only; restarting the backend clears received records.
- No database or deployment pipeline yet.
- No authentication yet; this MVP does not include patient/fisioterapis account login.
- MediaPipe webcam posture processing runs as a local script, not as an embedded frontend camera experience.
- The `backend/models/pose_landmarker.task` model file is required locally and is ignored by Git via `backend/models/*.task`.
- AI is focused on webcam/computer vision posture analysis; IMU and Finger Extension data remain rule-based sensor processing.
- Sensor values are prototype/demo payloads.
- `extension_force_indicator` is a prototype force proxy derived from Finger Extension/flex sensor data. It is not a calibrated clinical force measurement.
- ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
