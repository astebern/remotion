# ReMotion Camera/Posture Module Plan

This document outlines the current contract and operating notes for the webcam-based Camera/Posture Module. It defines how the system monitors movement compensation during exercise to provide support feedback without performing clinical diagnoses.

## 1. Purpose

The Camera/Posture Module is designed to monitor common movement compensation patterns during stroke rehabilitation exercises, such as shoulder raising or body tilting. The current working engine uses the local MediaPipe PoseLandmarker script at `backend/scripts/mediapipe_posture_stream.py` to estimate shoulder and hip landmarks, then applies rule-based posture logic. ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## 2. MVP Scope

The core MVP scope for the Camera/Posture Module includes:
- **Webcam/Camera Input:** Capturing video frames using standard user webcam inputs.
- **Posture Warning Detection:** Identifying posture-related warning indicators through MediaPipe pose estimation and rule-based prototype thresholds.
- **Backend Data Transmission:** Summarizing posture records and sending them to the backend server.
- **Support Dashboard Integration:** Displaying active posture warning indicators, data source status, and fusion result context on the dashboard frontend and exercise summaries.

## 3. Out of Scope

The following features are explicitly out of scope for the current MVP:
- Clinical diagnosis or real medical assessment.
- Full-body rehabilitation evaluation or joint range-of-motion measurements outside of shoulder/trunk tilt metrics.
- Automatic treatment, dosage, or prescriptive exercise adjustments.
- Database persistence for historical video recordings.
- User authentication, authorization, or patient login sessions.
- Production-grade, high-accuracy computer vision pipeline implementation or clinical measurement.
- Trained ML model development inside this repository.

## 4. Target Compensation Indicators

The posture monitoring system targets the following compensation indicators:
- **Shoulder Raise Detection:** Whether the patient raises their shoulder abnormally during an arm movement.
- **Body Tilt Detection:** Whether the patient leans sideways to compensate for lack of limb movement.
- **Invalid/Unclear Camera Frame:** Frame obstruction, insufficient lighting, or patient out-of-frame.
- **Trunk Tilt Angle:** Calculated tilt angle of the patient's trunk in degrees.
- **Shoulder Height Difference:** The comparative difference between the left and right shoulder coordinates.

## 5. Payload Contract

The local MediaPipe webcam script submits posture summary records using HTTP POST to the `/api/posture-data` endpoint on the backend.

### Endpoint
```text
POST /api/posture-data
```

### Example JSON Payload
```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 1781776511319,
  "shoulder_raise_detected": true,
  "body_tilt_detected": false,
  "valid_camera_frame": true,
  "left_shoulder_y": 0.42,
  "right_shoulder_y": 0.44,
  "trunk_tilt_angle": 4.2
}
```

---

## 6. Field Explanation Table

| Field Name | Data Type | Required/Optional | Description |
| :--- | :--- | :--- | :--- |
| `source` | `string` | **Required** | Source identifier. Must be `"camera"`. |
| `patient_id` | `string` | **Required** | The active patient ID (e.g. `"P001"`). |
| `exercise_type` | `string` | **Required** | The current exercise identifier (e.g. `"elbow_flexion"`). |
| `timestamp_ms` | `integer` | *Optional* | Client-side timestamp in milliseconds. |
| `shoulder_raise_detected` | `boolean` | *Optional* | True if shoulder raise compensation is detected. Defaults to `false`. |
| `body_tilt_detected` | `boolean` | *Optional* | True if body tilt compensation is detected. Defaults to `false`. |
| `valid_camera_frame` | `boolean` | *Optional* | True if the camera frame contains a visible, valid patient pose. Defaults to `true`. |
| `left_shoulder_y` | `float` | *Optional* | Normalized Y coordinate of the left shoulder (0.0 to 1.0, top to bottom). |
| `right_shoulder_y` | `float` | *Optional* | Normalized Y coordinate of the right shoulder (0.0 to 1.0, top to bottom). |
| `trunk_tilt_angle` | `float` | *Optional* | Estimated angle of trunk tilt relative to the vertical axis in degrees. |

---

## 7. Simple Rule-Based Logic for MVP

The posture detection module uses simple rule-based thresholds to generate posture warning flags:
- **Rule 1 (Invalid Frame):** If `valid_camera_frame == false`, trigger a **Camera Frame Warning** (e.g., *"Cannot see patient clearly"*).
- **Rule 2 (Shoulder Raise):** If `shoulder_raise_detected == true`, trigger a **Shoulder Compensation Warning** (e.g., *"Shoulder compensation detected"*).
- **Rule 3 (Sideways Lean):** If `body_tilt_detected == true` or `trunk_tilt_angle > 10`, trigger a **Body Tilt Warning** (e.g., *"Body tilt detected"*).
- **Rule 4 (Acceptable Posture):** If none of the conditions above are met, the posture state is **Acceptable** (e.g., *"No posture warning recorded"*).

---

## 8. Current MediaPipe PoseLandmarker Runtime

The current local script uses MediaPipe PoseLandmarker through:

```text
backend/scripts/mediapipe_posture_stream.py
```

The local model path is:

```text
backend/models/pose_landmarker.task
```

The model file is not committed and is ignored by Git through:

```text
backend/models/*.task
```

Runtime options include:

```text
--list-cameras
--camera-index
--valid-payload-target
--invalid-frame-threshold
--model-path
--dry-run
--no-preview
```

MediaPipe PoseLandmarker estimates pose landmarks. Coordinates for `left_shoulder` (landmark 11), `right_shoulder` (landmark 12), `left_hip` (landmark 23), and `right_hip` (landmark 24) are used to calculate prototype posture indicators. No trained ML model is implemented in this repository.

Recommended demo command:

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

---

## 9. Integration Flow

```text
Webcam / Camera
   |
   v
Local MediaPipe PoseLandmarker Script
   |
   v
POST /api/posture-data
   |
   v
FastAPI Backend
   |
   v
Exercise Result + Dashboard Warning
```

The backend may include posture attribution in `GET /api/exercise-result` through `data_sources`, `score_breakdown`, and `result_confidence`. The frontend displays these fields when available.

---

## 10. Testing Plan

Verify correct handling of posture data under these manual testing scenarios:

1. **Normal Posture (Base Case):**
   - Submit: `valid_camera_frame: true`, `shoulder_raise_detected: false`, `body_tilt_detected: false`, `trunk_tilt_angle: 2.0`.
   - Expected: Dashboard posture panel displays *"No posture warning recorded"*.
2. **Shoulder Compensation Case:**
   - Submit: `valid_camera_frame: true`, `shoulder_raise_detected: true`, `body_tilt_detected: false`.
   - Expected: Dashboard shows warning *"Shoulder compensation detected"*.
3. **Body Tilt Case:**
   - Submit: `valid_camera_frame: true`, `shoulder_raise_detected: false`, `body_tilt_detected: true`.
   - Expected: Dashboard shows warning *"Body tilt detected"*.
4. **Invalid Frame Case:**
   - Submit: `valid_camera_frame: false`.
   - Expected: Dashboard displays camera frame warning and sets posture state appropriately.
5. **Combined Warning Case:**
   - Submit: `valid_camera_frame: true`, `shoulder_raise_detected: true`, `body_tilt_detected: true`, `trunk_tilt_angle: 12.5`.
   - Expected: Dashboard flags both shoulder raise and body tilt warnings.

---

## 11. Safety Wording

ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
