# ReMotion Local Demo Runbook

Use this runbook to start a reliable local ReMotion demo with the FastAPI backend and Vite frontend. ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## 1. Start Backend

```powershell
cd C:\Users\User\Documents\remotion\remotion\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

## 2. Seed Demo Data

Run this from the root project folder after the backend is running:

```powershell
cd C:\Users\User\Documents\remotion\remotion
backend\.venv\Scripts\python.exe backend\scripts\send_dummy_data.py
```

The script posts demo IMU baseline and Finger Extension placeholder records for patient `P001`, then fetches dashboard, result, and progress data to confirm the in-memory backend is ready. It does not fake AI webcam posture output; posture records should come from `backend/scripts/mediapipe_posture_stream.py`.

The hand module uses Finger Extension + flex sensor. The `extension_force_indicator` is a prototype force proxy, not a calibrated clinical force measurement.

The backend accepts sensor payloads without `timestamp_ms` during the prototype phase. When a device omits it, the server fills `timestamp_ms` from the receive time and also stores `received_at_ms`.

See [docs/HARDWARE_API_CONTRACT.md](HARDWARE_API_CONTRACT.md) for ESP32 payload format and hardware integration notes, and [docs/CAMERA_POSTURE_MODULE_PLAN.md](CAMERA_POSTURE_MODULE_PLAN.md) for camera posture monitoring plans.

## 2A. Optional AI Webcam Posture Stream

The AI-assisted part of the current prototype is focused on webcam/computer vision posture analysis. The MediaPipe PoseLandmarker script reads shoulder and hip landmarks, converts them into posture flags, and sends the result to `POST /api/posture-data`. No trained ML model is implemented in this repository; IMU and Finger Extension processing remain rule-based.

The model file must exist locally at:

```text
backend/models/pose_landmarker.task
```

The model is not committed to Git. It is ignored by:

```text
backend/models/*.task
```

Run this from the root project folder after the backend is running:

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

For demos, `--valid-payload-target` is recommended so the user does not need to press Q while moving away from the webcam. `--invalid-frame-threshold 999` prevents invalid stop frames from overwriting the last valid posture result. Use `--no-preview` for a terminal-only demo.

Camera setup checklist:

- Camera height should show the upper body clearly.
- Patient distance should keep shoulders and hips visible.
- Lighting should be even, without strong backlighting.
- Avoid turning sideways too far.
- Run `backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py --list-cameras` to find integrated or external webcam indexes.

Runtime posture interpretation:

- `Posture acceptable` means no prototype compensation was detected.
- `Shoulder compensation detected` means shoulder raise was detected.
- `Body tilt detected` means prototype trunk deviation exceeded the threshold.
- `Camera frame is unclear` means required landmarks were not reliably visible.

For commands covering every active exercise type, see [docs/AI_WEBCAM_SCENARIO_VALIDATION.md](AI_WEBCAM_SCENARIO_VALIDATION.md).

IMU and Finger Extension remain rule-based sensor processing. The IMU is currently baseline/demo until real ESP32 + MPU6050 streaming is active. Finger Extension is currently demo/pending until the real flex sensor stream is active.

## 2B. Backend Fusion Result

The backend exercise result can include fusion attribution fields. The frontend Dashboard, Session, and Results pages display these fields when available.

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

Allowed source states: `live`, `baseline`, `demo`, `pending`, `missing`, `not_relevant`.

Confidence values: `high`, `medium`, `low`.

ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## 3. Start Frontend

```powershell
cd C:\Users\User\Documents\remotion\remotion
npm run dev
```

Frontend URL:

```text
http://localhost:3001
```

If Vite chooses another port, use the URL printed by `npm run dev`.

## Backend Mode

Use this `.env.local` for the integrated backend demo:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=false
```

Restart Vite after editing `.env.local`.

## Mock Mode

Use this `.env.local` to run without backend calls:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=true
```

Restart Vite after editing `.env.local`.

## Demo Checklist

- Dashboard renders.
- Exercises page shows the active exercise catalog.
- Session page opens the selected exercise.
- Dashboard, Session, and Results show data source status or fusion details when backend fields are available.
- Results page renders exercise result data and score breakdown.
- Progress page renders weekly progress data.
- Browser console has no red runtime errors.

## Reset Note

The backend stores demo records in memory. Restarting uvicorn clears the posted demo data, so run the seed script again after a backend restart.

## Debug Endpoint

Use this endpoint to verify how many in-memory sensor records have been received:

```text
GET http://127.0.0.1:8000/api/sensor-records-count
```

## Related Final Demo Documents

- `docs/FINAL_DEMO_READINESS.md` - final local demo checklist, commands, limitations, and demo flow.
- `docs/SYSTEM_EVIDENCE_MAP.md` - mapping between system requirements, implemented files/endpoints, and current prototype status.
- `docs/FINAL_HANDOVER_SUMMARY.md` - high-level project summary, module responsibilities, and system constraints.
