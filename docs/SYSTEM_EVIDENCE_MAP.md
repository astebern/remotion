# ReMotion System Evidence Map

This document maps system requirements and features to the implemented evidence within the repository.

| Requirement / Feature | Evidence File or Endpoint | Current Status | Notes / Limitation |
| :--- | :--- | :--- | :--- |
| IMU data ingestion | `POST /api/imu-data`, `backend/app/main.py`, `backend/app/schemas.py`, `backend/scripts/send_dummy_data.py` | PASS | Hardened rules for MPU6050 payload validation; current demo uses baseline/demo records until real hardware streaming is active |
| Finger Extension + flex sensor data ingestion | `POST /api/finger-extension-data`, `backend/app/main.py`, `backend/app/schemas.py`, `backend/scripts/send_dummy_data.py` | PASS | Uses flex sensor fields including `extension_percent` and `extension_force_indicator` as prototype indicators; current demo is pending real flex sensor streaming; `/api/grip-data` kept for backward compatibility |
| Posture data ingestion | `POST /api/posture-data`, `backend/app/main.py`, `backend/app/schemas.py`, `backend/scripts/test_posture_rules.py`, `backend/scripts/mediapipe_posture_stream.py` | PASS | MediaPipe PoseLandmarker script sends webcam posture payloads; backend analysis remains rule-based |
| AI webcam posture analysis | `backend/scripts/mediapipe_posture_stream.py`, `backend/models/pose_landmarker.task` | PASS | Reads shoulder/hip landmarks, supports `--valid-payload-target` and `--invalid-frame-threshold`; model file is local-only and ignored by Git |
| Backend fusion contract | `GET /api/exercise-result`, `backend/app/main.py`, `backend/app/analysis.py`, `backend/scripts/test_fusion_contract.py` | PASS | Adds optional `data_sources`, `score_breakdown`, and `result_confidence` fields |
| Exercise result calculation | `GET /api/exercise-result`, `backend/app/analysis.py`, `backend/app/storage.py` | PASS | Calculates ROM, quality score, warning feedback, and sensor attribution |
| Patient progress summary | `GET /api/patient-progress`, `GET /api/dashboard-summary`, `backend/app/main.py` | PASS | Connects patient trends to dashboard |
| Frontend dashboard | `src/pages/Dashboard.tsx`, `src/services/remotionApi.ts` | PASS | Uses mock or live API dynamically and displays sensor fusion summary |
| Exercise catalog | `src/pages/Exercises.tsx`, `src/services/remotionApi.ts` | PASS | Lists active rehab plans |
| Session page | `src/pages/Session.tsx` | PASS | Contains safe wording and prototype placeholders |
| Results page | `src/pages/Results.tsx` | PASS | Displays backend calculated outcome, warnings, data sources, score breakdown, and result confidence |
| Progress page | `src/pages/Progress.tsx` | PASS | Charts progress over time (in-memory data) |
| Hardware API contract | `docs/HARDWARE_API_CONTRACT.md` | PASS | Includes specific endpoint payload shapes |
| Camera/posture plan | `docs/CAMERA_POSTURE_MODULE_PLAN.md` | PASS | Documents working local MediaPipe PoseLandmarker posture pipeline and safety wording |

AI scope note: webcam posture uses MediaPipe/computer vision pose estimation. IMU and Finger Extension remain rule-based sensor processing. No trained ML model is implemented in this repository.

Active exercise ids: `elbow_flexion`, `front_arm_raise`, `side_arm_raise`, `circular_motion`, `finger_extension`.

ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
