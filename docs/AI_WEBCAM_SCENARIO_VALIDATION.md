# ReMotion AI Webcam Scenario Validation

This document defines scenario validation for the AI webcam posture module now that the backend fusion contract and frontend fusion display are available.

The AI webcam module validates posture feedback only. ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation. Webcam output is a prototype posture indicator, not a clinical measurement or treatment decision.

## Scope

- Active exercise types only:
  - `elbow_flexion`
  - `front_arm_raise`
  - `side_arm_raise`
  - `circular_motion`
  - `finger_extension`
- Posture payload endpoint: `POST /api/posture-data`
- Result endpoint: `GET /api/exercise-result`
- Synthetic validation script: `backend/scripts/test_ai_webcam_scenarios.py`

This validation does not replace real webcam runtime testing with `backend/scripts/mediapipe_posture_stream.py`.

## Sensor Responsibilities

- AI Webcam: posture monitoring, shoulder compensation, body tilt, and camera frame validity. It currently works through `backend/scripts/mediapipe_posture_stream.py`.
- IMU: repetition, ROM estimate, and movement stability. It is currently baseline/demo until real ESP32 + MPU6050 streaming is active.
- Finger Extension / Flex Sensor: finger extension percentage, extension repetition, and `extension_force_indicator`. It is currently demo/pending until real flex sensor streaming is active.

The backend result may include fusion attribution fields. The frontend Dashboard, Session, and Results pages display them when available:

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

## Expected Scenario Matrix

Each active exercise type should pass the same posture scenarios.

| Scenario | Synthetic posture payload intent | Expected backend warning | Expected dashboard/result behavior |
| --- | --- | --- | --- |
| Normal upright posture | `valid_camera_frame=true`, no shoulder raise, no body tilt, low trunk tilt angle | `Posture acceptable` | Dashboard/result shows acceptable posture feedback for exercise monitoring |
| Intentional shoulder compensation | `shoulder_raise_detected=true`, body tilt false | Warning contains `Shoulder` | Dashboard/result shows shoulder compensation posture feedback |
| Intentional body tilt | `body_tilt_detected=true` or trunk tilt above threshold | Warning contains `Body tilt` | Dashboard/result shows body tilt posture feedback |
| Invalid/partial frame | `valid_camera_frame=false` | `Camera frame is unclear` | Dashboard/result asks to adjust camera frame/lighting |
| Combined shoulder + body tilt | `shoulder_raise_detected=true` and `body_tilt_detected=true` | Warning contains both shoulder and body tilt meaning | Dashboard/result shows combined posture feedback |

## Exercise Coverage

### `elbow_flexion`

- Normal upright posture: expect `Posture acceptable`.
- Intentional shoulder compensation: expect shoulder warning.
- Intentional body tilt: expect body tilt warning.
- Invalid/partial frame: expect `Camera frame is unclear`.
- Combined shoulder + body tilt: expect combined warning.

### `front_arm_raise`

- Normal upright posture: expect `Posture acceptable`.
- Intentional shoulder compensation: expect shoulder warning.
- Intentional body tilt: expect body tilt warning.
- Invalid/partial frame: expect `Camera frame is unclear`.
- Combined shoulder + body tilt: expect combined warning.

### `side_arm_raise`

- Normal upright posture: expect `Posture acceptable`.
- Intentional shoulder compensation: expect shoulder warning.
- Intentional body tilt: expect body tilt warning.
- Invalid/partial frame: expect `Camera frame is unclear`.
- Combined shoulder + body tilt: expect combined warning.

### `circular_motion`

- Normal upright posture: expect `Posture acceptable`.
- Intentional shoulder compensation: expect shoulder warning.
- Intentional body tilt: expect body tilt warning.
- Invalid/partial frame: expect `Camera frame is unclear`.
- Combined shoulder + body tilt: expect combined warning.

### `finger_extension`

- Normal upright posture: expect `Posture acceptable`.
- Intentional shoulder compensation: expect shoulder warning.
- Intentional body tilt: expect body tilt warning.
- Invalid/partial frame: expect `Camera frame is unclear`.
- Combined shoulder + body tilt: expect combined warning.

## Validation Command

Run the backend first, then run:

```powershell
backend\.venv\Scripts\python.exe backend\scripts\test_ai_webcam_scenarios.py
```

Then run the existing posture rule regression:

```powershell
backend\.venv\Scripts\python.exe backend\scripts\test_posture_rules.py
```

Expected result: all active exercise types pass all synthetic posture scenarios.

## Real Webcam Runtime Demo Commands

Use these commands after the backend is running and `backend/models/pose_landmarker.task` is available locally. Each command uses `--valid-payload-target 10` so the script exits automatically after ten valid posture payloads, `--invalid-frame-threshold 999` so unclear stop frames do not overwrite the latest valid result, and `--no-preview` for a terminal-only demo.

### `elbow_flexion`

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

### `front_arm_raise`

```powershell
backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py `
  --backend-url http://127.0.0.1:8000 `
  --patient-id P001 `
  --exercise-type front_arm_raise `
  --camera-index 0 `
  --interval-ms 500 `
  --valid-payload-target 10 `
  --invalid-frame-threshold 999 `
  --no-preview
```

### `side_arm_raise`

```powershell
backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py `
  --backend-url http://127.0.0.1:8000 `
  --patient-id P001 `
  --exercise-type side_arm_raise `
  --camera-index 0 `
  --interval-ms 500 `
  --valid-payload-target 10 `
  --invalid-frame-threshold 999 `
  --no-preview
```

### `circular_motion`

```powershell
backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py `
  --backend-url http://127.0.0.1:8000 `
  --patient-id P001 `
  --exercise-type circular_motion `
  --camera-index 0 `
  --interval-ms 500 `
  --valid-payload-target 10 `
  --invalid-frame-threshold 999 `
  --no-preview
```

### `finger_extension`

```powershell
backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py `
  --backend-url http://127.0.0.1:8000 `
  --patient-id P001 `
  --exercise-type finger_extension `
  --camera-index 0 `
  --interval-ms 500 `
  --valid-payload-target 10 `
  --invalid-frame-threshold 999 `
  --no-preview
```

## Runtime Calibration Checklist

- Place the camera around upper-body height when possible.
- Sit or stand far enough from the camera that shoulders and hips are visible.
- Keep both shoulders and both hips in frame before starting the command.
- Use even lighting and avoid strong backlighting.
- Avoid turning sideways too far; the prototype expects a mostly front-facing posture.
- Run `backend\.venv\Scripts\python.exe backend\scripts\mediapipe_posture_stream.py --list-cameras` to choose the integrated or external webcam index.

## Runtime Interpretation

- `Posture acceptable` means no prototype shoulder compensation or trunk tilt was detected.
- `Shoulder compensation detected` means the shoulder raise flag was detected.
- `Body tilt detected` means prototype trunk deviation exceeded the configured threshold.
- `Camera frame is unclear` means required shoulder/hip landmarks were not reliably visible.
- ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
- No trained ML model is implemented in this repository; MediaPipe PoseLandmarker provides pose estimation and the prototype applies rule-based posture logic.
