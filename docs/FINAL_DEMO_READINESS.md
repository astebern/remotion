# ReMotion Final Demo Readiness

## Project Status Summary
ReMotion is an IoT + AI-assisted post-stroke rehabilitation prototype. Core frontend and backend modules are integrated, including IMU baseline/demo ingestion, Finger Extension + flex sensor demo ingestion, the working MediaPipe Camera/posture monitoring script, FastAPI backend fusion contract, and React/Vite dashboard fusion display. The system is ready for local demonstration.

## Safe Wording
* ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
* The prototype does not provide medical diagnosis, treatment decisions, trained ML model claims, clinical measurements, or calibrated force measurements.

## Local Demo Prerequisites
- Python 3.10+ installed
- Node.js 18+ installed
- Local environment variables configured (`.env.local` for frontend)
- Virtual environment created and dependencies installed for backend

## Starting the Application

### 1. Backend Start Command
Open a PowerShell terminal and run:
```powershell
cd C:\Users\User\Documents\remotion\remotion\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

### 2. Frontend Start Command
Open a new PowerShell terminal and run:
```powershell
cd C:\Users\User\Documents\remotion\remotion
npm run dev
```

## Demo Data Initialization

### Demo Seed Command
To populate the backend with simulated IMU and Finger Extension sensor data:
```powershell
backend\.venv\Scripts\python.exe backend\scripts\send_dummy_data.py
```

### Optional Posture Rule Test
To validate the rule-based posture engine:
```powershell
backend\.venv\Scripts\python.exe backend\scripts\test_posture_rules.py
```

### Optional AI Webcam Posture Stream
Place the MediaPipe PoseLandmarker model at `backend/models/pose_landmarker.task`, then run:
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

The script reads shoulder and hip landmarks with MediaPipe PoseLandmarker, sends posture payloads to `POST /api/posture-data`, and stops automatically after valid demo payloads. The `pose_landmarker.task` model file is local-only and ignored by Git through `backend/models/*.task`.

### Fusion Contract Display

`GET /api/exercise-result` may include:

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

Allowed source states are `live`, `baseline`, `demo`, `pending`, `missing`, and `not_relevant`. Confidence values are `high`, `medium`, and `low`. The frontend Dashboard, Session, and Results pages display these fields when the backend returns them.

## Demo Flow
1. **Open dashboard:** Navigate to `http://localhost:3001` in your browser.
2. **Show device/backend status:** Highlight backend mode and clarify which sensors are live, baseline/demo, pending, or not relevant.
3. **Show exercises page:** Navigate to the exercise catalog.
4. **Start an exercise:** Click "Mulai Latihan" on an exercise.
5. **Show session page:** Show the monitoring interface, AI webcam posture feedback, and current data source status.
6. **Show results page:** Display post-exercise metrics, data sources, score breakdown, and result confidence.
7. **Show progress page:** Demonstrate weekly trends and patient history.
8. **Show posture monitoring warning:** Highlight dynamic warnings (e.g., "Shoulder compensation detected") triggered during the session.

## Demo Limitations
* in-memory data only
* no database yet
* MediaPipe webcam processing runs as a local script, not as an embedded frontend camera experience
* `backend/models/pose_landmarker.task` is required locally and is not committed
* no auth yet
* IMU and Finger Extension hardware streaming are still baseline/demo/pending integration states
* AI webcam posture monitoring works through the local MediaPipe script
* no trained ML model is implemented in this repository
* The `extension_force_indicator` is a prototype force proxy derived from Finger Extension/flex sensor data and is not a calibrated clinical force measurement.
* ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
