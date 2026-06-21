# README untuk LLM Lanjutan ReMotion

Dokumen ini dibuat sebagai konteks kerja untuk LLM lain yang akan membantu
mengembangkan, merapikan, atau mendetailkan dokumentasi ReMotion. Fokusnya
adalah alur frontend, backend, kontrak JSON/API, payload sensor, dan contoh
output yang terlihat pada aplikasi.

Root `README.md` tetap dipakai sebagai panduan setup umum. File ini lebih cocok
dipakai sebagai "handoff prompt" teknis.

## Ringkasan Sistem

ReMotion adalah prototipe rehabilitasi pasca-stroke berbasis:

- Frontend: React, Vite, TypeScript, Tailwind CSS.
- Backend: FastAPI + Pydantic.
- Storage: in-memory list di backend, reset saat server restart.
- Sensor:
  - IMU ESP32 + MPU6050 untuk repetisi, ROM, dan status gerak.
  - Flex sensor untuk Finger Extension.
  - AI Kamera berbasis MediaPipe untuk ringkasan postur.

Alur utama:

```text
ESP32 IMU -> WebSocket imu_raw -> frontend processor -> POST /api/imu-data
Flex sensor -> POST /api/finger-extension-data
Browser/MediaPipe camera -> POST /api/posture-data
Backend -> in-memory storage -> result/session/progress APIs
Frontend -> dashboard/session/results/progress UI
```

Catatan penting: raw IMU tidak langsung dikirim ke backend. Raw `imu_raw`
diproses di browser menjadi payload `source: "imu"` sebelum masuk ke backend.

## File Penting

- `src/App.tsx`: routing internal halaman.
- `src/services/remotionApi.ts`: semua request frontend ke backend dan normalizer response.
- `src/types/remotion.ts`: tipe data frontend.
- `src/data/exercises.ts`: katalog latihan frontend.
- `src/data/mockData.ts`: data mock frontend.
- `src/pages/Dashboard.tsx`: dashboard, status sensor, latest result.
- `src/pages/Exercises.tsx`: katalog latihan.
- `src/pages/Session.tsx`: sesi latihan, IMU WebSocket, AI Kamera, start/stop session.
- `src/pages/Results.tsx`: hasil sesi resmi dan hasil referensi backend.
- `src/pages/Progress.tsx`: agregasi perkembangan dari session history.
- `src/imu/useImuWebSocket.ts`: koneksi WebSocket ESP32.
- `src/imu/imuProcessor.ts`: pemrosesan raw IMU dan hitung repetisi.
- `src/imu/imuExerciseConfig.ts`: konfigurasi threshold IMU per latihan.
- `src/services/browserPoseService.ts`: MediaPipe PoseLandmarker di browser.
- `src/utils/postureAnalysis.ts`: konversi landmark bahu/pinggul ke payload postur.
- `backend/app/main.py`: endpoint FastAPI.
- `backend/app/schemas.py`: Pydantic schema payload sensor.
- `backend/app/analysis.py`: logic skor, posture warning, feedback.
- `backend/app/storage.py`: storage in-memory.
- `backend/app/data.py`: exercise catalog, device status, patient baseline.
- `firmware/imu-websocket/imu_websocket.ino`: firmware ESP32 WebSocket IMU.
- `docs/imu-reference/person-a/index.html`: referensi algoritma IMU lama.

## Mode Data Frontend

Environment frontend:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_USE_MOCK_DATA=true
```

Mode:

- `VITE_USE_MOCK_DATA=true`: frontend memakai `src/data/mockData.ts`; request backend tidak diperlukan.
- `VITE_USE_MOCK_DATA=false`: frontend memanggil FastAPI backend.
- Saat dev dan base URL mengarah ke `127.0.0.1:8000` atau `localhost:8000`,
  `src/services/remotionApi.ts` memakai dev proxy Vite (`API_BASE_URL = ""`).

## Exercise ID Aktif

```json
[
  "elbow_flexion",
  "front_arm_raise",
  "side_arm_raise",
  "circular_motion",
  "finger_extension"
]
```

## Patient Profile Frontend

Sumber: `src/data/patientProfiles.ts`.

```json
[
  {
    "patient_id": "P001",
    "name": "Budi Santoso",
    "label": "P001 - Budi Santoso"
  },
  {
    "patient_id": "P002",
    "name": "Pasien Demo 2",
    "label": "P002 - Pasien Demo 2"
  },
  {
    "patient_id": "P_TEST",
    "name": "Testing Lokal",
    "label": "P_TEST - Testing Lokal",
    "is_test_profile": true
  }
]
```

LocalStorage key:

```text
remotion_active_patient_id
```

## Mapping Halaman Frontend ke API

Dashboard:

- `getDashboardSummary(patientId, patientName)` -> `GET /api/dashboard-summary`
- `getExercises()` -> `GET /api/exercises`
- `getSensorRecordsCount()` -> `GET /api/sensor-records-count`
- `getLiveSensorStatus(patientId)` -> `GET /api/live-sensor-status`
- `getExerciseResult(patientId, exerciseType)` -> `GET /api/exercise-result`

Exercises:

- `getExercises()` -> `GET /api/exercises`

Session:

- `getExercises()` -> `GET /api/exercises`
- `getDashboardSummary(...)` -> `GET /api/dashboard-summary`
- `getExerciseResult(...)` -> `GET /api/exercise-result`
- `startBackendSession(...)` -> `POST /api/session/start`
- `stopBackendSession(...)` -> `POST /api/session/stop`
- `getBackendSessionResult(...)` -> `GET /api/session-result`
- `getSessionLiveData(...)` -> `GET /api/session-live-data`
- `postImuData(...)` -> `POST /api/imu-data`
- `postPostureData(...)` -> `POST /api/posture-data`
- Browser AI Kamera juga dapat membuat payload postur langsung dari video.

Results:

- `getBackendSessionResult(...)` -> `GET /api/session-result`
- `getExerciseResult(...)` -> `GET /api/exercise-result`

Progress:

- `getPatientProgress(patientId)` -> `GET /api/patient-progress`
- `getSessionHistory(patientId)` -> `GET /api/session-history`

## Output Mock Frontend

Sumber: `src/data/mockData.ts`. Ini adalah bentuk data saat
`VITE_USE_MOCK_DATA=true`.

```json
{
  "patient": {
    "patient_id": "P001",
    "name": "Budi Santoso"
  },
  "device_status": [
    {
      "id": "imu-right-arm",
      "label": "Wearable IMU",
      "type": "imu",
      "state": "connected",
      "battery_percent": 86,
      "last_seen_ms": 123456,
      "description": "ESP32 + MPU6050 module is streaming movement data."
    },
    {
      "id": "finger_extension-sensor",
      "label": "Finger Extension Sensor",
      "type": "finger_extension",
      "state": "calibrating",
      "battery_percent": 72,
      "last_seen_ms": 123456,
      "description": "Flex sensor module is available for finger extension exercises."
    },
    {
      "id": "webcam-posture",
      "label": "Webcam",
      "type": "camera",
      "state": "ready",
      "last_seen_ms": 123456,
      "description": "Camera posture stream is ready for live guidance."
    }
  ],
  "latest_exercise_result": {
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "valid_repetition": 8,
    "total_repetition": 10,
    "average_rom": 68,
    "extension_force_indicator": null,
    "movement_quality_score": 74,
    "posture_warning": "Shoulder compensation detected",
    "feedback": "Movement quality is acceptable, but shoulder compensation is still present.",
    "data_sources": {
      "imu": "baseline",
      "finger_extension": "not_relevant",
      "posture": "demo"
    },
    "score_breakdown": {
      "repetition_score": 80,
      "rom_score": 91,
      "extension_score": null,
      "posture_score": 75
    },
    "result_confidence": "medium"
  },
  "weekly_progress": {
    "completed_session_count": 0,
    "total_valid_repetitions": 0,
    "total_duration_seconds": 0,
    "average_movement_quality": 0,
    "average_rom": 0,
    "average_extension_indicator": 0,
    "most_common_posture_warning": "Tidak ada",
    "latest_session_at_ms": 0,
    "data_basis": "demo_baseline",
    "progress_message": "Memuat data..."
  },
  "session_state": {
    "session_id": "session-20260618-001",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "status": "active",
    "current_rep": 5,
    "target_reps": 10,
    "elapsed_seconds": 195,
    "remaining_seconds": 105,
    "started_at_ms": 123456
  },
  "posture_warning": {
    "source": "camera",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "timestamp_ms": 123456,
    "shoulder_raise_detected": true,
    "body_tilt_detected": false,
    "valid_camera_frame": true,
    "left_shoulder_y": 0.42,
    "right_shoulder_y": 0.44,
    "trunk_tilt_angle": 4.2
  },
  "backend_mock_mode": {
    "use_mock_data": true,
    "api_base_url": "http://127.0.0.1:8000",
    "mode": "mock",
    "message": "Frontend is using local mock data. No backend calls are required."
  }
}
```

## Katalog Latihan Frontend

Sumber: `src/data/exercises.ts`. Backend juga memiliki katalog mirip di
`backend/app/data.py`, tetapi format field sedikit berbeda.

```json
[
  {
    "id": "elbow_flexion",
    "title": "Elbow Flexion",
    "description": "Bend and straighten the elbow slowly while keeping the shoulder relaxed.",
    "target_reps": 10,
    "estimated_duration_minutes": 5,
    "primary_sensor": "imu",
    "instructions": [
      "Start with the arm relaxed at the side.",
      "Bend the elbow toward the shoulder in a smooth motion.",
      "Lower the forearm with the same controlled speed."
    ],
    "warning_notes": [
      "Avoid lifting the shoulder.",
      "Stop if sharp pain appears."
    ],
    "image_src": "/images/elbow_flexion_male_1782023730020.jpg"
  },
  {
    "id": "front_arm_raise",
    "title": "Front Arm Raise",
    "description": "Raise the arm forward to shoulder height with controlled posture.",
    "target_reps": 8,
    "estimated_duration_minutes": 6,
    "primary_sensor": "camera",
    "instructions": [
      "Stand or sit tall with the arm at the side.",
      "Lift the arm forward slowly.",
      "Return to the starting position without dropping the arm."
    ],
    "warning_notes": [
      "Keep the trunk upright.",
      "Avoid shrugging the shoulder."
    ],
    "image_src": "/images/front_arm_raise_no_dumbbell_1782023622254.jpg"
  },
  {
    "id": "side_arm_raise",
    "title": "Side Arm Raise",
    "description": "Raise the arm outward to the side while watching for shoulder compensation.",
    "target_reps": 8,
    "estimated_duration_minutes": 6,
    "primary_sensor": "camera",
    "instructions": [
      "Begin with the arm relaxed at the side.",
      "Raise the arm out to the side in a slow arc.",
      "Lower the arm gently with control."
    ],
    "warning_notes": [
      "Keep the neck relaxed.",
      "Do not lean the trunk away from the moving arm."
    ],
    "image_src": "/images/side_arm_raise_front_pov_1782022811531.jpg"
  },
  {
    "id": "circular_motion",
    "title": "Circular Motion",
    "description": "Trace a slow circle with the hand to train coordination and range control.",
    "target_reps": 8,
    "estimated_duration_minutes": 5,
    "primary_sensor": "imu",
    "instructions": [
      "Hold the arm in a comfortable forward position.",
      "Trace a small circle with the hand.",
      "Reverse direction after each set."
    ],
    "warning_notes": [
      "Keep circles small if fatigue appears.",
      "Avoid rapid swinging."
    ],
    "image_src": "/images/circular_motion_male_no_accents_1782024216529.jpg"
  },
  {
    "id": "finger_extension",
    "title": "Finger Extension",
    "description": "Open the fingers against the flex sensor, hold briefly, and relax slowly.",
    "target_reps": 10,
    "estimated_duration_minutes": 3,
    "primary_sensor": "finger_extension",
    "instructions": [
      "Place the hand relaxed.",
      "Extend the fingers steadily until the flex sensor records maximum extension.",
      "Release slowly until the hand is relaxed."
    ],
    "warning_notes": [
      "Avoid breath holding.",
      "Stop if hand pain or numbness increases."
    ],
    "image_src": "/images/finger_extension_no_accents_1782024228103.jpg"
  }
]
```

## Backend API Summary

Base URL lokal:

```text
http://127.0.0.1:8000
```

Untuk perangkat di WiFi yang sama, pakai IP laptop:

```text
http://192.168.x.x:8000
```

Endpoint aktif:

```text
GET  /
POST /api/session/start
GET  /api/session/current
POST /api/session/stop
GET  /api/session-result
GET  /api/exercises
GET  /api/device-status
GET  /api/sensor-records-count
GET  /api/live-sensor-status
GET  /api/session-live-data
GET  /api/dashboard-summary
POST /api/imu-data
POST /api/grip-data
POST /api/finger-extension-data
POST /api/posture-data
GET  /api/exercise-result
GET  /api/session-history
GET  /api/patient-progress
GET  /api/dashboard
GET  /api/status
```

`/api/dashboard` adalah alias untuk `/api/dashboard-summary`.
`/api/status` adalah alias untuk `/api/device-status`.
`/api/grip-data` adalah legacy compatibility. Untuk hand module baru, gunakan
`/api/finger-extension-data`.

## Backend Output JSON

Nilai `timestamp_ms`, `received_at_ms`, `started_at_ms`, `ended_at_ms`, dan
`session_id` bersifat dinamis. Contoh berikut memakai nilai sample.

### GET /

```json
{
  "status": "ok",
  "service": "ReMotion Backend API",
  "version": "0.1.0"
}
```

### GET /api/exercises

```json
{
  "items": [
    {
      "id": "elbow_flexion",
      "exercise_type": "elbow_flexion",
      "title": "Elbow Flexion-Extension",
      "description": "Latihan menekuk dan meluruskan siku untuk melatih kontrol lengan.",
      "target_reps": 10,
      "estimated_duration": "2-3 menit",
      "primary_sensor": "imu",
      "sensor": "imu",
      "instruction": "Tekuk siku secara perlahan, lalu luruskan kembali ke posisi awal.",
      "warning_notes": "Jaga bahu tetap rileks dan hindari badan ikut miring."
    },
    {
      "id": "front_arm_raise",
      "exercise_type": "front_arm_raise",
      "title": "Front Arm Raise",
      "description": "Latihan mengangkat lengan ke depan untuk melatih kontrol bahu dan lengan.",
      "target_reps": 8,
      "estimated_duration": "3 menit",
      "primary_sensor": "imu",
      "sensor": "imu_camera",
      "instruction": "Angkat lengan ke depan secara perlahan, lalu turunkan kembali.",
      "warning_notes": "Hindari mengangkat bahu terlalu tinggi."
    },
    {
      "id": "side_arm_raise",
      "exercise_type": "side_arm_raise",
      "title": "Side Arm Raise",
      "description": "Latihan mengangkat lengan ke samping tubuh.",
      "target_reps": 8,
      "estimated_duration": "3 menit",
      "primary_sensor": "imu",
      "sensor": "imu_camera",
      "instruction": "Angkat lengan ke samping secara perlahan, lalu turunkan kembali.",
      "warning_notes": "Jaga badan tetap tegak dan tidak miring."
    },
    {
      "id": "circular_motion",
      "exercise_type": "circular_motion",
      "title": "Circular Motion",
      "description": "Latihan gerakan melingkar untuk melatih koordinasi dan smoothness.",
      "target_reps": 8,
      "estimated_duration": "2-3 menit",
      "primary_sensor": "imu",
      "sensor": "imu",
      "instruction": "Lakukan gerakan melingkar secara perlahan dan stabil.",
      "warning_notes": "Jaga kecepatan tetap konsisten."
    },
    {
      "id": "finger_extension",
      "exercise_type": "finger_extension",
      "title": "Finger Extension",
      "description": "Latihan ekstensi jari untuk melenturkan tangan.",
      "target_reps": 10,
      "estimated_duration": "2 menit",
      "primary_sensor": "finger_extension",
      "sensor": "finger_extension",
      "instruction": "Buka jari perlahan hingga flex sensor merekam ekstensi maksimal, lalu rileks.",
      "warning_notes": "Jangan dipaksakan jika tangan terasa nyeri."
    }
  ],
  "total": 5
}
```

### GET /api/device-status

```json
{
  "wearable": "connected",
  "finger_extension": "ready",
  "webcam": "ready",
  "backend": "online",
  "mode": "backend"
}
```

Frontend menormalisasi output ini menjadi array `DeviceStatus[]` untuk UI.

### GET /api/sensor-records-count

Kosong:

```json
{
  "imu_records": 0,
  "grip_records": 0,
  "finger_extension_records": 0,
  "posture_records": 0,
  "total_records": 0
}
```

Setelah sample IMU, Finger Extension, dan posture masuk:

```json
{
  "imu_records": 1,
  "grip_records": 0,
  "finger_extension_records": 2,
  "posture_records": 1,
  "total_records": 4
}
```

### GET /api/live-sensor-status

Query:

```text
patient_id=P001
```

Kosong:

```json
{
  "patient_id": "P001",
  "backend": {
    "state": "online"
  },
  "imu": {
    "state": "waiting",
    "last_received_at_ms": null,
    "latest_exercise_type": null
  },
  "finger_extension": {
    "state": "waiting",
    "last_received_at_ms": null,
    "latest_exercise_type": null
  },
  "ai_camera": {
    "state": "waiting",
    "last_received_at_ms": null,
    "latest_exercise_type": null
  }
}
```

Dengan data baru dalam jendela 30 detik:

```json
{
  "patient_id": "P001",
  "backend": {
    "state": "online"
  },
  "imu": {
    "state": "live",
    "last_received_at_ms": 1782027008050,
    "latest_exercise_type": "elbow_flexion"
  },
  "finger_extension": {
    "state": "live",
    "last_received_at_ms": 1782027008069,
    "latest_exercise_type": "finger_extension"
  },
  "ai_camera": {
    "state": "live",
    "last_received_at_ms": 1782027008063,
    "latest_exercise_type": "elbow_flexion"
  }
}
```

State sensor:

```json
[
  "online",
  "live",
  "waiting",
  "stale",
  "offline"
]
```

### POST /api/imu-data

Request:

```json
{
  "source": "imu",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 1710000000000,
  "ax": 0.12,
  "ay": 0.05,
  "az": 9.81,
  "gx": 0.1,
  "gy": 0.32,
  "gz": 0.05,
  "pitch": 68.0,
  "roll": 4.8,
  "motion_status": "MOVING",
  "rep_count": 10
}
```

Response:

```json
{
  "status": "received",
  "type": "imu",
  "data": {
    "source": "imu",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "timestamp_ms": 1710000000000,
    "ax": 0.12,
    "ay": 0.05,
    "az": 9.81,
    "gx": 0.1,
    "gy": 0.32,
    "gz": 0.05,
    "pitch": 68.0,
    "roll": 4.8,
    "motion_status": "MOVING",
    "rep_count": 10,
    "received_at_ms": 1782027008050
  }
}
```

### POST /api/finger-extension-data

Request:

```json
{
  "source": "finger_extension",
  "patient_id": "P001",
  "exercise_type": "finger_extension",
  "timestamp_ms": 1710000000100,
  "flex_raw": 1840,
  "flex_normalized": 62.5,
  "extension_angle": 38.0,
  "extension_percent": 65.0,
  "extension_status": "EXTENDING",
  "extension_rep_count": 8,
  "peak_extension": 78.2,
  "average_extension": 54.7,
  "extension_force_indicator": 58.0
}
```

Response:

```json
{
  "status": "received",
  "type": "finger_extension",
  "data": {
    "source": "finger_extension",
    "patient_id": "P001",
    "exercise_type": "finger_extension",
    "timestamp_ms": 1710000000100,
    "flex_raw": 1840,
    "flex_normalized": 62.5,
    "extension_angle": 38.0,
    "extension_percent": 65.0,
    "extension_status": "EXTENDING",
    "extension_rep_count": 8,
    "peak_extension": 78.2,
    "average_extension": 54.7,
    "extension_force_indicator": 58.0,
    "received_at_ms": 1782027008056
  }
}
```

### POST /api/posture-data

Request:

```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 1710000000200,
  "shoulder_raise_detected": true,
  "body_tilt_detected": false,
  "valid_camera_frame": true,
  "left_shoulder_y": 0.42,
  "right_shoulder_y": 0.5,
  "trunk_tilt_angle": 4.2
}
```

Response:

```json
{
  "status": "received",
  "type": "posture",
  "data": {
    "source": "camera",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "timestamp_ms": 1710000000200,
    "shoulder_raise_detected": true,
    "body_tilt_detected": false,
    "valid_camera_frame": true,
    "left_shoulder_y": 0.42,
    "right_shoulder_y": 0.5,
    "trunk_tilt_angle": 4.2,
    "received_at_ms": 1782027008063
  }
}
```

### POST /api/grip-data

Legacy endpoint. Jika payload memiliki `source: "finger_extension"` atau
`exercise_type: "finger_extension"`, backend menyimpannya sebagai
Finger Extension record.

Request legacy finger-extension alias:

```json
{
  "source": "finger_extension",
  "patient_id": "P001",
  "exercise_type": "finger_extension",
  "timestamp_ms": 1710000000300,
  "flex_raw": 1840,
  "flex_normalized": 62.5,
  "extension_angle": 38.0,
  "extension_percent": 65.0,
  "extension_status": "EXTENDING",
  "extension_rep_count": 8,
  "peak_extension": 78.2,
  "average_extension": 54.7,
  "extension_force_indicator": 58.0
}
```

Response:

```json
{
  "status": "received",
  "type": "finger_extension",
  "data": {
    "source": "finger_extension",
    "patient_id": "P001",
    "exercise_type": "finger_extension",
    "timestamp_ms": 1710000000300,
    "flex_raw": 1840,
    "flex_normalized": 62.5,
    "extension_angle": 38.0,
    "extension_percent": 65.0,
    "extension_status": "EXTENDING",
    "extension_rep_count": 8,
    "peak_extension": 78.2,
    "average_extension": 54.7,
    "extension_force_indicator": 58.0,
    "received_at_ms": 1782027008069
  }
}
```

Jika payload lama benar-benar grip/pressure, backend mengembalikan
`type: "grip"` dan menyimpannya di `grip_records`.

### GET /api/exercise-result

Query:

```text
patient_id=P001
exercise_type=elbow_flexion
```

Output kosong untuk IMU exercise:

```json
{
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "valid_repetition": 0,
  "total_repetition": 0,
  "average_rom": 0.0,
  "grip_strength_indicator": null,
  "extension_force_indicator": null,
  "movement_quality_score": 48,
  "posture_warning": "No posture data available",
  "feedback": "Movement baseline data is available. AI webcam posture data is not available yet.",
  "data_sources": {
    "imu": "missing",
    "finger_extension": "not_relevant",
    "posture": "missing"
  },
  "score_breakdown": {
    "repetition_score": 0,
    "rom_score": 0,
    "extension_score": null,
    "posture_score": null
  },
  "result_confidence": "low"
}
```

Output setelah sample IMU + posture:

```json
{
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "valid_repetition": 9,
  "total_repetition": 10,
  "average_rom": 68.0,
  "grip_strength_indicator": null,
  "extension_force_indicator": null,
  "movement_quality_score": 74,
  "posture_warning": "Shoulder compensation detected",
  "feedback": "Shoulder compensation detected. Suggest slower movement and relaxed shoulder.",
  "data_sources": {
    "imu": "baseline",
    "finger_extension": "not_relevant",
    "posture": "live"
  },
  "score_breakdown": {
    "repetition_score": 90,
    "rom_score": 91,
    "extension_score": null,
    "posture_score": 75
  },
  "result_confidence": "medium"
}
```

Output untuk `finger_extension` setelah sample flex sensor:

```json
{
  "patient_id": "P001",
  "exercise_type": "finger_extension",
  "valid_repetition": 8,
  "total_repetition": 8,
  "average_rom": 0.0,
  "grip_strength_indicator": null,
  "extension_force_indicator": 58.0,
  "movement_quality_score": 79,
  "posture_warning": "No posture data available",
  "feedback": "Finger extension demo data is available. AI webcam posture context is not available yet.",
  "data_sources": {
    "imu": "not_relevant",
    "finger_extension": "demo",
    "posture": "missing"
  },
  "score_breakdown": {
    "repetition_score": 100,
    "rom_score": null,
    "extension_score": 58,
    "posture_score": null
  },
  "result_confidence": "medium"
}
```

### GET /api/dashboard-summary

Query:

```text
patient_id=P001
```

Response kosong atau baseline:

```json
{
  "patient": {
    "patient_id": "P001",
    "name": "Budi Santoso",
    "program": "Upper-limb rehabilitation"
  },
  "device_status": {
    "wearable": "connected",
    "finger_extension": "ready",
    "webcam": "ready",
    "backend": "online",
    "mode": "backend"
  },
  "today_exercises": [
    {
      "id": "elbow_flexion",
      "exercise_type": "elbow_flexion",
      "title": "Elbow Flexion-Extension",
      "description": "Latihan menekuk dan meluruskan siku untuk melatih kontrol lengan.",
      "target_reps": 10,
      "estimated_duration": "2-3 menit",
      "primary_sensor": "imu",
      "sensor": "imu",
      "instruction": "Tekuk siku secara perlahan, lalu luruskan kembali ke posisi awal.",
      "warning_notes": "Jaga bahu tetap rileks dan hindari badan ikut miring."
    },
    {
      "id": "front_arm_raise",
      "exercise_type": "front_arm_raise",
      "title": "Front Arm Raise",
      "description": "Latihan mengangkat lengan ke depan untuk melatih kontrol bahu dan lengan.",
      "target_reps": 8,
      "estimated_duration": "3 menit",
      "primary_sensor": "imu",
      "sensor": "imu_camera",
      "instruction": "Angkat lengan ke depan secara perlahan, lalu turunkan kembali.",
      "warning_notes": "Hindari mengangkat bahu terlalu tinggi."
    },
    {
      "id": "side_arm_raise",
      "exercise_type": "side_arm_raise",
      "title": "Side Arm Raise",
      "description": "Latihan mengangkat lengan ke samping tubuh.",
      "target_reps": 8,
      "estimated_duration": "3 menit",
      "primary_sensor": "imu",
      "sensor": "imu_camera",
      "instruction": "Angkat lengan ke samping secara perlahan, lalu turunkan kembali.",
      "warning_notes": "Jaga badan tetap tegak dan tidak miring."
    }
  ],
  "latest_result": {
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "valid_repetition": 0,
    "total_repetition": 0,
    "average_rom": 0.0,
    "grip_strength_indicator": null,
    "extension_force_indicator": null,
    "movement_quality_score": 48,
    "posture_warning": "No posture data available",
    "feedback": "Movement baseline data is available. AI webcam posture data is not available yet.",
    "data_sources": {
      "imu": "missing",
      "finger_extension": "not_relevant",
      "posture": "missing"
    },
    "score_breakdown": {
      "repetition_score": 0,
      "rom_score": 0,
      "extension_score": null,
      "posture_score": null
    },
    "result_confidence": "low"
  },
  "mode": "backend",
  "note": "Prototype backend summary uses in-memory data."
}
```

Frontend menormalisasi `latest_result` menjadi `latest_exercise_result`.

### POST /api/session/start

Request:

```json
{
  "patient_id": "P001",
  "exercise_type": "elbow_flexion"
}
```

Response:

```json
{
  "session_id": "session-37684c238d4a",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "status": "running",
  "started_at_ms": 1782027008112
}
```

Valid `exercise_type`:

```json
[
  "elbow_flexion",
  "front_arm_raise",
  "side_arm_raise",
  "circular_motion",
  "finger_extension"
]
```

Unsupported exercise menghasilkan HTTP 400:

```json
{
  "detail": "Unsupported exercise_type"
}
```

### GET /api/session/current

Query:

```text
patient_id=P001
```

Jika belum ada sesi:

```json
{
  "patient_id": "P001",
  "status": "empty",
  "session": null
}
```

Jika ada sesi berjalan:

```json
{
  "patient_id": "P001",
  "status": "running",
  "session": {
    "session_id": "session-37684c238d4a",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "status": "running",
    "started_at_ms": 1782027008112
  }
}
```

### GET /api/session-live-data

Query:

```text
patient_id=P001
exercise_type=elbow_flexion
session_started_at_ms=1782027008112
```

Kosong:

```json
{
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "imu": {
    "source_state": "pending",
    "current_reps": 0,
    "average_rom": null,
    "motion_status": "WAITING",
    "last_received_at_ms": null,
    "ax": null,
    "ay": null,
    "az": null,
    "gx": null,
    "gy": null,
    "gz": null,
    "pitch": null,
    "roll": null
  },
  "finger_extension": {
    "source_state": "pending",
    "current_reps": 0,
    "extension_percent": null,
    "extension_status": "WAITING",
    "extension_force_indicator": null,
    "last_received_at_ms": null
  }
}
```

Dengan data IMU sesi:

```json
{
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "imu": {
    "source_state": "live",
    "current_reps": 7,
    "average_rom": 60.0,
    "motion_status": "MOVING",
    "last_received_at_ms": 1782027008120,
    "ax": 0.12,
    "ay": 0.05,
    "az": 9.81,
    "gx": 0.1,
    "gy": 0.32,
    "gz": 0.05,
    "pitch": 60.0,
    "roll": 4.8
  },
  "finger_extension": {
    "source_state": "pending",
    "current_reps": 0,
    "extension_percent": null,
    "extension_status": "WAITING",
    "extension_force_indicator": null,
    "last_received_at_ms": null
  }
}
```

Untuk `exercise_type=finger_extension`, backend mengisi blok
`finger_extension` dan membiarkan blok `imu` tetap pending.

### POST /api/session/stop

Request:

```json
{
  "patient_id": "P001",
  "session_id": "session-37684c238d4a"
}
```

Response:

```json
{
  "session_id": "session-37684c238d4a",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "status": "completed",
  "started_at_ms": 1782027008112,
  "ended_at_ms": 1782027008147,
  "duration_seconds": 0,
  "result": {
    "session_id": "session-37684c238d4a",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "status": "completed",
    "started_at_ms": 1782027008112,
    "ended_at_ms": 1782027008147,
    "duration_seconds": 0,
    "valid_repetition": 7,
    "total_repetition": 10,
    "average_rom": 60.0,
    "grip_strength_indicator": null,
    "extension_force_indicator": null,
    "movement_quality_score": 90,
    "posture_warning": "Posture acceptable",
    "feedback": "Ringkasan latihan berbasis data sesi. AI Kamera membantu konteks postur; sensor gerak menentukan metrik latihan.",
    "data_sources": {
      "imu": "live",
      "finger_extension": "not_relevant",
      "posture": "live"
    },
    "score_breakdown": {
      "repetition_score": 70,
      "rom_score": 80,
      "extension_score": null,
      "posture_score": 100
    },
    "result_confidence": "medium"
  },
  "session": {
    "session_id": "session-37684c238d4a",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "status": "completed",
    "started_at_ms": 1782027008112,
    "ended_at_ms": 1782027008147,
    "duration_seconds": 0
  }
}
```

Jika session tidak ditemukan, HTTP 404:

```json
{
  "detail": "Session not found"
}
```

### GET /api/session-result

Query:

```text
patient_id=P001
session_id=session-37684c238d4a
```

Response:

```json
{
  "session_id": "session-37684c238d4a",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "status": "completed",
  "started_at_ms": 1782027008112,
  "ended_at_ms": 1782027008147,
  "duration_seconds": 0,
  "valid_repetition": 7,
  "total_repetition": 10,
  "average_rom": 60.0,
  "grip_strength_indicator": null,
  "extension_force_indicator": null,
  "movement_quality_score": 90,
  "posture_warning": "Posture acceptable",
  "feedback": "Ringkasan latihan berbasis data sesi. AI Kamera membantu konteks postur; sensor gerak menentukan metrik latihan.",
  "data_sources": {
    "imu": "live",
    "finger_extension": "not_relevant",
    "posture": "live"
  },
  "score_breakdown": {
    "repetition_score": 70,
    "rom_score": 80,
    "extension_score": null,
    "posture_score": 100
  },
  "result_confidence": "medium"
}
```

Jika belum ada result, HTTP 404:

```json
{
  "detail": "Session result not found"
}
```

### GET /api/session-history

Query:

```text
patient_id=P001
```

Kosong:

```json
{
  "patient_id": "P001",
  "sessions": []
}
```

Dengan satu sesi:

```json
{
  "patient_id": "P001",
  "sessions": [
    {
      "session_id": "session-37684c238d4a",
      "patient_id": "P001",
      "exercise_type": "elbow_flexion",
      "status": "completed",
      "started_at_ms": 1782027008112,
      "ended_at_ms": 1782027008147,
      "duration_seconds": 0,
      "valid_repetition": 7,
      "total_repetition": 10,
      "average_rom": 60.0,
      "grip_strength_indicator": null,
      "extension_force_indicator": null,
      "movement_quality_score": 90,
      "posture_warning": "Posture acceptable",
      "feedback": "Ringkasan latihan berbasis data sesi. AI Kamera membantu konteks postur; sensor gerak menentukan metrik latihan.",
      "data_sources": {
        "imu": "live",
        "finger_extension": "not_relevant",
        "posture": "live"
      },
      "score_breakdown": {
        "repetition_score": 70,
        "rom_score": 80,
        "extension_score": null,
        "posture_score": 100
      },
      "result_confidence": "medium"
    }
  ]
}
```

### GET /api/patient-progress

Query:

```text
patient_id=P001
```

Kosong:

```json
{
  "completed_session_count": 0,
  "total_valid_repetitions": 0,
  "total_duration_seconds": 0,
  "average_movement_quality": 0,
  "average_rom": 0,
  "average_extension_indicator": 0,
  "most_common_posture_warning": "Tidak ada",
  "latest_session_at_ms": 0,
  "data_basis": "no_session_data",
  "progress_message": "Belum ada histori sesi latihan resmi. Mulai dan selesaikan sesi latihan terlebih dahulu agar perkembangan dapat dihitung."
}
```

Dengan satu sesi:

```json
{
  "completed_session_count": 1,
  "total_valid_repetitions": 7,
  "total_duration_seconds": 0,
  "average_movement_quality": 90,
  "average_rom": 60,
  "average_extension_indicator": 0,
  "most_common_posture_warning": "Posture acceptable",
  "latest_session_at_ms": 1782027008147,
  "data_basis": "session_history",
  "progress_message": "Perkembangan dihitung dari sesi aktual."
}
```

### GET /api/dashboard

Alias untuk `/api/dashboard-summary`. Response shape sama.

### GET /api/status

Alias untuk `/api/device-status`.

```json
{
  "wearable": "connected",
  "finger_extension": "ready",
  "webcam": "ready",
  "backend": "online",
  "mode": "backend"
}
```

## Sensor Payload dan Pipeline

### ESP32 WebSocket Raw IMU

Firmware mengirim ke frontend via:

```text
ws://<ESP32_IP>:81
```

Raw data:

```json
{
  "source": "imu_raw",
  "timestamp_ms": 123456,
  "ax": 0.052,
  "ay": -0.012,
  "az": 9.81,
  "gx": 0.001234,
  "gy": -0.005678,
  "gz": 0.000123,
  "temperature": 36.5
}
```

System status:

```json
{
  "source": "system",
  "status": "raw_stream_ready"
}
```

Status lain:

```json
[
  "oled_failed",
  "mpu_failed"
]
```

### Frontend Processed IMU

`src/imu/imuProcessor.ts` menghasilkan data internal lengkap:

```json
{
  "source": "imu_processed_web_v2",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "movement_type": "linear_peak_return",
  "timestamp_ms": 123456,
  "ax": 0.12,
  "ay": 0.05,
  "az": 9.81,
  "gx": 0.1,
  "gy": 0.32,
  "gz": 0.05,
  "pitch": 35.2,
  "roll": 4.8,
  "delta_pitch": 22.4,
  "delta_roll": 2.1,
  "raw_movement_signal": 22.4,
  "movement_signal": 19.8,
  "axis_mode": "PITCH",
  "primary_axis": "PITCH",
  "direction": -1,
  "dominant_axis": "PITCH",
  "motion_status": "MOVING",
  "rep_state": "MOVING",
  "rep_count": 3,
  "invalid_rep_count": 0,
  "current_peak_signal": 80.2,
  "last_peak_signal": 95.1,
  "average_peak_signal": 92.4,
  "last_rep_duration_ms": 1800,
  "average_rep_duration_ms": 1900,
  "movement_quality_score": 82.5,
  "feedback": "good",
  "gyro_offset_x": 0,
  "gyro_offset_y": 0,
  "gyro_offset_z": 0,
  "gyro_mag": 0.35,
  "abs_delta_pitch": 22.4,
  "abs_delta_roll": 2.1,
  "primary_signal": 22.4,
  "secondary_signal": 2.1,
  "dynamic_return_threshold": 18,
  "return_ratio": 0.25,
  "circular_accum_deg": 0,
  "circular_peak_radius": 0,
  "circular_active": false,
  "processor_note": "linear_start"
}
```

Yang dikirim ke backend hanya versi ringkas:

```json
{
  "source": "imu",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 123456,
  "ax": 0.12,
  "ay": 0.05,
  "az": 9.81,
  "gx": 0.1,
  "gy": 0.32,
  "gz": 0.05,
  "pitch": 35.2,
  "roll": 4.8,
  "motion_status": "MOVING",
  "rep_count": 3
}
```

### AI Kamera Browser Payload

`src/services/browserPoseService.ts` memanggil MediaPipe PoseLandmarker.
`src/utils/postureAnalysis.ts` mengubah landmark menjadi:

```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 1782027008128,
  "shoulder_raise_detected": false,
  "body_tilt_detected": false,
  "valid_camera_frame": true,
  "left_shoulder_y": 0.42,
  "right_shoulder_y": 0.43,
  "trunk_tilt_angle": 4.2
}
```

Jika frame tidak valid:

```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "timestamp_ms": 1782027008128,
  "shoulder_raise_detected": false,
  "body_tilt_detected": false,
  "valid_camera_frame": false,
  "left_shoulder_y": 0,
  "right_shoulder_y": 0,
  "trunk_tilt_angle": 0
}
```

Threshold browser:

- Landmark visibility minimum: `0.5`.
- Shoulder raise: selisih `left_shoulder_y` dan `right_shoulder_y` lebih dari `0.06`.
- Body tilt: `trunk_tilt_angle > 10`.

### MediaPipe Backend Script Payload

Script `backend/scripts/mediapipe_posture_stream.py` dapat mengirim payload
yang sama ke `/api/posture-data`. Untuk invalid frame, beberapa field dapat
bernilai `null`.

```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "shoulder_raise_detected": false,
  "body_tilt_detected": false,
  "valid_camera_frame": false,
  "left_shoulder_y": null,
  "right_shoulder_y": null,
  "trunk_tilt_angle": 0.0
}
```

## Enum Penting

Fusion source state:

```json
[
  "live",
  "baseline",
  "demo",
  "pending",
  "missing",
  "not_relevant"
]
```

Result confidence:

```json
[
  "high",
  "medium",
  "low"
]
```

Posture warning:

```json
[
  "No posture data available",
  "Camera frame is unclear",
  "Shoulder compensation and body tilt detected",
  "Shoulder compensation detected",
  "Body tilt detected",
  "Posture acceptable"
]
```

Motion status frontend/backend:

```json
[
  "IDLE",
  "MOVING",
  "HOLDING",
  "WAITING",
  "UNKNOWN",
  "BASELINE",
  "LARGE MOVE",
  "CIRCULAR"
]
```

Session status:

```json
[
  "running",
  "completed"
]
```

Frontend local session status:

```json
[
  "idle",
  "running",
  "paused",
  "stopped"
]
```

## Scoring dan Fusion

Backend `analysis.py`:

- `get_posture_warning(posture)` menentukan warning dari frame posture.
- `calculate_valid_repetition(total_repetition, posture_warning)` mengurangi
  repetisi berdasarkan masalah postur pada hasil fused/latest result.
- `calculate_quality_score(...)` memberi skor dasar 45, lalu menambah/mengurangi
  dari repetisi, ROM, postur, dan extension indicator.
- `build_exercise_result(...)` membuat result umum untuk latest/fused result.

Backend session result di `main.py`:

- Saat `POST /api/session/stop`, backend mengambil sensor record dalam rentang
  `started_at_ms` sampai `ended_at_ms`.
- Untuk IMU exercise:
  - `valid_repetition` berasal dari max `rep_count` dalam sesi.
  - `average_rom` adalah rata-rata max absolut `pitch`/`roll`.
  - `data_sources.imu` menjadi `live` jika ada record.
- Untuk `finger_extension`:
  - `valid_repetition` berasal dari max `extension_rep_count`.
  - `extension_force_indicator` dari latest finger payload dalam sesi.
  - `data_sources.finger_extension` menjadi `live` jika ada record.

Data source di `GET /api/exercise-result` berbeda dari session result:

- IMU latest/fused memakai `imu: "baseline"` jika ada record, bukan `live`.
- Finger latest/fused memakai `finger_extension: "demo"` jika ada record.
- Session result memakai `live` karena dihitung dari rentang sesi aktual.

## Cara Menjalankan

Install frontend:

```powershell
npm install
```

Jalankan frontend:

```powershell
npm run dev
```

Install backend:

```powershell
cd backend
python -m pip install -r requirements.txt
```

Jalankan backend:

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Seed demo data:

```powershell
python backend\scripts\send_dummy_data.py
```

Demo live IMU:

```powershell
python backend\scripts\send_live_imu_demo.py --exercise-type elbow_flexion --reps 5
```

Demo live Finger Extension:

```powershell
python backend\scripts\send_live_finger_extension_demo.py --reps 5
```

Demo posture dry-run:

```powershell
python backend\scripts\mediapipe_posture_stream.py --dry-run --no-preview
```

## Validasi

Frontend:

```powershell
npm run lint
npm run build
```

Backend test scripts:

```powershell
python backend\scripts\test_posture_rules.py
python backend\scripts\test_session_lifecycle.py
python backend\scripts\test_session_progress.py
python backend\scripts\test_patient_isolation.py
python backend\scripts\test_fusion_contract.py
python backend\scripts\test_ai_webcam_scenarios.py
```

## Batasan Prototipe

- Backend masih in-memory; restart server menghapus semua record.
- Belum ada database, auth, role fisioterapis/pasien, atau deployment pipeline.
- AI Kamera di browser memakai MediaPipe model dari URL CDN/storage.
- AI Kamera backend script membutuhkan model lokal
  `backend/models/pose_landmarker.task`.
- `extension_force_indicator` adalah indikator prototipe, bukan pengukuran
  klinis terkalibrasi.
- ReMotion membantu pemantauan latihan dan tidak menggantikan evaluasi
  fisioterapis.

## Instruksi untuk LLM Lain

Jika diminta mengerjakan fitur baru:

1. Baca `src/services/remotionApi.ts` dan `backend/app/main.py` terlebih dahulu.
2. Jangan mengubah kontrak JSON sensor tanpa memperbarui frontend normalizer,
   backend schema, script demo, dan dokumentasi.
3. Pertahankan pemrosesan raw IMU di frontend kecuali pengguna secara eksplisit
   meminta migrasi ke backend.
4. Jika menambah endpoint, tambahkan contoh request/response JSON di dokumen ini.
5. Jika menambah field result, update:
   - `src/types/remotion.ts`
   - `src/services/remotionApi.ts`
   - halaman yang memakai field tersebut
   - `backend/app/schemas.py` atau builder response terkait
   - test script backend yang relevan
6. Bedakan hasil sesi resmi dari hasil latest/demo/baseline. UI Results saat ini
   sengaja tidak mencampur hasil sesi resmi dengan hasil referensi backend.
