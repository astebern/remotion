# ReMotion Final Handover Summary

## 1. Project Overview
ReMotion is an IoT + AI-assisted post-stroke rehabilitation prototype. It is designed to assist patients in performing upper-limb and hand rehabilitation exercises by providing real-time feedback and monitoring through connected sensor modules and a guided digital dashboard.

By combining hardware sensors with software analysis, the system aims to track range of motion, adherence, and movement quality, ultimately creating a more engaging and quantifiable rehabilitation experience for patients and valuable data for physiotherapists.

ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## 2. Final System Architecture
The system utilizes a modular data flow architecture:
```text
IMU Module + Finger Extension Module + Camera/Posture Module
        -> FastAPI Backend
        -> Rule-based Analysis + Backend Fusion Contract
        -> Dashboard Frontend Fusion Display
```

## 3. Module Responsibility Map

| Module | Responsible Person | Hardware/Software | Current Status | Evidence |
| ------ | ------------------ | ----------------- | -------------- | -------- |
| IMU wearable module | Person A | ESP32 + MPU6050 | Backend contract ready; current demo is baseline/demo until hardware streaming is active | `POST /api/imu-data` payload structure |
| Finger Extension + flex sensor module / physical prototype | Person B | ESP32 + Flex sensor | Backend contract ready; current demo is pending/demo until hardware streaming is active | `POST /api/finger-extension-data` payload structure |
| Camera, backend, dashboard, AI/software integration | Person C | FastAPI, React/Vite, MediaPipe webcam script | Functional | MediaPipe posture stream, API endpoints, backend fusion fields, frontend fusion display |

## 4. Backend API Summary
The FastAPI backend currently exposes the following active prototype endpoints:

```text
GET  /api/exercises
GET  /api/device-status
GET  /api/dashboard-summary
GET  /api/exercise-result
GET  /api/patient-progress
GET  /api/sensor-records-count
POST /api/imu-data
POST /api/finger-extension-data
POST /api/grip-data
POST /api/posture-data
```
*Note: `/api/grip-data` is a legacy endpoint that remains strictly for backward-compatible payload handling.*

`GET /api/exercise-result` may also include optional fusion attribution:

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

## 5. Final Finger Extension Correction
During the development phase, the hand module concept was corrected:
* The hand module is **not** a grip squeeze exercise anymore.
* The correctly selected exercise is **Finger Extension**.
* The active hand module is **Finger Extension + flex sensor**.
* The flex sensor measures bending/extension distance/angle, not direct pressure.
* The `extension_force_indicator` is utilized strictly as a prototype force proxy and is **not** a calibrated clinical force measurement.
* We avoid claiming true Newton-level force unless calibrated properly in future iterations.

## 6. Demo Readiness Status
* R2 final audit passed with notes.
* Failures: 0.
* Only compatibility warning remains (expected legacy grip/pressure terms localized safely to backend/types/services).
* Frontend `npm run lint` and `npm run build` passed.
* Backend endpoints passed.
* Backend fusion contract passed.
* Frontend dashboard/session/results fusion display passed.
* MediaPipe PoseLandmarker webcam posture stream works as a local script.
* Posture rule script passed.
* Seed script passed.
* CORS common Vite ports passed.

## 7. Current Limitations
* In-memory storage only.
* No database.
* No authentication.
* MediaPipe webcam processing runs as a local script, not as an embedded frontend camera experience.
* No trained ML model is implemented in this repository.
* IMU and Finger Extension hardware streaming remain baseline/demo/pending integration states.
* Finger Extension force is proxy/indicator only.
* ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.

## 8. Recommended Next Work
1. Hardware firmware integration for ESP32 + MPU6050.
2. Hardware firmware integration for ESP32 + flex sensor.
3. Physical prototype calibration for finger extension.
4. Production UX improvements for the local MediaPipe webcam workflow.
5. Database persistence.
6. Patient/fisioterapis account system.
7. Clinical/user testing with supervision.

## 9. Important Existing Documents
* [`docs/DEMO_RUNBOOK.md`](DEMO_RUNBOOK.md)
* [`docs/HARDWARE_API_CONTRACT.md`](HARDWARE_API_CONTRACT.md)
* [`docs/CAMERA_POSTURE_MODULE_PLAN.md`](CAMERA_POSTURE_MODULE_PLAN.md)
* [`docs/FINAL_DEMO_READINESS.md`](FINAL_DEMO_READINESS.md)
* [`docs/SYSTEM_EVIDENCE_MAP.md`](SYSTEM_EVIDENCE_MAP.md)
