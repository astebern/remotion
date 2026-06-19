# ReMotion Hardware API Contract

This document describes the current prototype contract for sending hardware sensor data to the ReMotion FastAPI backend.

## Backend Base URL

Local laptop backend:

```text
http://127.0.0.1:8000
```

For ESP32 devices on the same WiFi network, replace `127.0.0.1` with the laptop's local IP address:

```text
http://192.168.x.x:8000
```

`127.0.0.1` means "this device", so an ESP32 using `127.0.0.1` would try to call itself instead of the laptop backend.

## Hardware Module Overview

- IMU module: ESP32 + MPU6050
- Finger Extension module: ESP32 analog input + flex sensor
- Camera/Posture module: local MediaPipe PoseLandmarker script

## Endpoint Summary

- `GET /api/sensor-records-count` - returns the current in-memory count of IMU, Finger Extension, legacy grip, and posture records.
- `GET /api/exercise-result` - returns the latest exercise result, including optional backend fusion attribution.

```text
POST /api/imu-data
POST /api/finger-extension-data
POST /api/posture-data
GET /api/sensor-records-count
GET /api/exercise-result
```

## Shared Fields

Required for sensor posts:

- `source`: sensor source identifier.
- `patient_id`: current prototype patient id, usually `P001`.
- `exercise_type`: exercise id being monitored.

Optional:

- `timestamp_ms`: device-side timestamp in milliseconds.

The backend accepts missing `timestamp_ms`. If it is missing or null, the backend fills `timestamp_ms` from the receive time and also stores `received_at_ms`.

Valid exercise ids:

```text
elbow_flexion
front_arm_raise
side_arm_raise
circular_motion
finger_extension
```

## Sensor Responsibility

IMU:

- repetition
- ROM estimate
- movement stability
- currently baseline/demo until real hardware streaming is active

Finger Extension / Flex Sensor:

- finger extension percentage
- extension repetition
- `extension_force_indicator`
- currently demo/pending until real flex sensor streaming is active

AI Webcam:

- posture monitoring
- shoulder compensation
- body tilt
- camera frame validity
- currently working through MediaPipe script

## IMU Data

MPU6050 produces accelerometer and gyroscope data for `/api/imu-data`.

Endpoint:

```text
POST http://192.168.x.x:8000/api/imu-data
```

Required fields:

- `source`: must be `imu`.
- `patient_id`
- `exercise_type`
- `ax`, `ay`, `az`
- `gx`, `gy`, `gz`

Optional fields:

- `timestamp_ms`
- `pitch`
- `roll`
- `motion_status`
- `rep_count`

Example payload:

```json
{
  "source": "imu",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "ax": 0.12,
  "ay": 0.05,
  "az": 9.81,
  "gx": 0.10,
  "gy": 0.32,
  "gz": 0.05,
  "pitch": 68.0,
  "roll": 4.8,
  "motion_status": "MOVING",
  "rep_count": 10
}
```

## Finger Extension Data

The flex sensor produces finger extension data for `/api/finger-extension-data`.

Endpoint:

```text
POST http://192.168.x.x:8000/api/finger-extension-data
```

Required fields:

- `source`: must be `finger_extension`.
- `patient_id`
- `exercise_type`: must be `finger_extension`.
- `flex_raw`
- `flex_normalized`
- `extension_angle`
- `extension_percent`
- `extension_status`

Optional fields:

- `timestamp_ms`
- `extension_rep_count`
- `peak_extension`
- `average_extension`
- `extension_force_indicator`

Example payload:

```json
{
  "source": "finger_extension",
  "patient_id": "P001",
  "exercise_type": "finger_extension",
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

## Posture Data

Posture data can be sent by the local MediaPipe webcam script at `backend/scripts/mediapipe_posture_stream.py`. The script uses MediaPipe PoseLandmarker to read shoulder and hip landmarks, converts them into posture flags, and posts the summary to `/api/posture-data`. This is AI-assisted posture monitoring through computer vision pose estimation; no trained ML model is implemented in this repository.

The model file must be placed locally at `backend/models/pose_landmarker.task`. It is not committed because `backend/models/*.task` is ignored by Git.

The script supports:

```text
--list-cameras
--camera-index
--valid-payload-target
--invalid-frame-threshold
--model-path
--dry-run
--no-preview
```

For detailed webcam integration plans, rule thresholds, and manual test cases, see the [docs/CAMERA_POSTURE_MODULE_PLAN.md](CAMERA_POSTURE_MODULE_PLAN.md).

Endpoint:

```text
POST http://192.168.x.x:8000/api/posture-data
```

Required fields:

- `source`: must be `camera`.
- `patient_id`
- `exercise_type`

Optional fields:

- `timestamp_ms`
- `shoulder_raise_detected`
- `body_tilt_detected`
- `valid_camera_frame`
- `left_shoulder_y`
- `right_shoulder_y`
- `trunk_tilt_angle`

Example payload:

```json
{
  "source": "camera",
  "patient_id": "P001",
  "exercise_type": "elbow_flexion",
  "shoulder_raise_detected": true,
  "body_tilt_detected": false,
  "valid_camera_frame": true,
  "left_shoulder_y": 0.42,
  "right_shoulder_y": 0.44,
  "trunk_tilt_angle": 4.2
}
```

Demo command:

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

`--valid-payload-target` is recommended for demos so the stream exits automatically after valid posture payloads. `--invalid-frame-threshold 999` helps prevent invalid stop frames from overwriting the last valid result.

## Exercise Result Fusion Contract

`GET /api/exercise-result` may include backend fusion attribution fields:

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

Allowed source states:

```text
live
baseline
demo
pending
missing
not_relevant
```

Confidence values:

```text
high
medium
low
```

For IMU-based exercises, IMU contributes repetition/ROM/movement stability, AI Webcam contributes posture context, and Finger Extension is `not_relevant`. For `finger_extension`, Finger Extension / Flex Sensor contributes extension values, IMU is `not_relevant`, and AI Webcam may provide posture context.

## Example Response

The POST endpoints return the same wrapper shape:

```json
{
  "status": "received",
  "type": "imu",
  "data": {
    "source": "imu",
    "patient_id": "P001",
    "exercise_type": "elbow_flexion",
    "timestamp_ms": 1781776511319,
    "received_at_ms": 1781776511336
  }
}
```

## Minimal ESP32 HTTP POST Pseudo-Code

Documentation-only sketch for Person A's IMU module:

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* ssid = "YOUR_WIFI_NAME";
const char* password = "YOUR_WIFI_PASSWORD";
const char* endpoint = "http://192.168.x.x:8000/api/imu-data";

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(endpoint);
    http.addHeader("Content-Type", "application/json");

    String body = "{";
    body += "\"source\":\"imu\",";
    body += "\"patient_id\":\"P001\",";
    body += "\"exercise_type\":\"elbow_flexion\",";
    body += "\"ax\":0.12,\"ay\":0.05,\"az\":9.81,";
    body += "\"gx\":0.10,\"gy\":0.32,\"gz\":0.05,";
    body += "\"pitch\":68.0,\"roll\":4.8,";
    body += "\"motion_status\":\"MOVING\",";
    body += "\"rep_count\":10";
    body += "}";

    int responseCode = http.POST(body);
    Serial.println(responseCode);
    Serial.println(http.getString());
    http.end();
  }

  delay(1000);
}
```

Person B's finger extension module uses the same pattern with endpoint `/api/finger-extension-data` and the finger extension JSON payload.
`/api/grip-data` is legacy/backward-compatible and should be used only for old grip/pressure payloads.

## Troubleshooting

- If ESP32 cannot reach the backend, check the laptop's local IP address.
- On Windows, run `ipconfig` and look for the active WiFi adapter IPv4 address.
- Make sure the ESP32 and laptop are on the same WiFi network.
- Check Windows Firewall if requests time out.
- Run the backend on all network interfaces for ESP32 access:

```powershell
cd C:\Users\User\Documents\remotion\remotion\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Confirm received records:

```text
GET http://192.168.x.x:8000/api/sensor-records-count
```

## Prototype Limitations

- Sensor records are stored in memory only.
- Restarting the backend clears received records.
- ESP32 does not need a real-time clock for the MVP.
- The webcam posture module is a local MediaPipe script, not an embedded frontend webcam experience.
- AI is focused on webcam/computer vision posture analysis. IMU and Finger Extension remain rule-based sensor processing.
- No trained ML model is implemented in this repository.
- ReMotion provides exercise monitoring support and does not replace physiotherapist evaluation.
