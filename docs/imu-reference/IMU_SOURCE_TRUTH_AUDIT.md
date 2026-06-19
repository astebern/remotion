# ReMotion IMU Source Truth Audit

This audit reviews Person A's IMU reference files before integration. It is documentation only. No frontend or backend implementation changes are included.

## 1. Files Reviewed

- `docs/imu-reference/person-a/README.md`
- `docs/imu-reference/person-a/arduinoIDE.cpp`
- `docs/imu-reference/person-a/index.html`

All required files were present during this audit.

## 2. Communication Findings

### README.md

- Describes ESP32 as a WebSocket server on port `81`.
- Expected dashboard connection format: `ws://<IP_ESP32>:81`.
- States raw IMU data is sent at 20 Hz, every 50 ms.
- Notes that an earlier `arduinoIDE.cpp` version used Serial, while the current processing interface is WebSocket-based.

### arduinoIDE.cpp

- Uses `Serial.begin(115200)`.
- Emits system status and raw IMU JSON with `Serial.println` / `Serial.print`.
- Does not include WiFi setup.
- Does not include a WebSocket server.
- Current file is Serial raw-stream firmware, not WebSocket firmware.

### index.html

- Expects user to enter ESP32 IP.
- Opens a browser WebSocket connection to `ws://${ip}:81`.
- Parses `event.data` as JSON.
- Processes messages where `source === "imu_raw"` through `processRawImu(data)`.
- The browser prototype expects WebSocket input, not direct Serial input.

### Mismatch

There is a communication mismatch:

- README and `index.html` describe the intended current architecture as WebSocket.
- `arduinoIDE.cpp` currently streams raw JSON over Serial.

Conclusion: `index.html` is the best available source of truth for the browser-side IMU processing algorithm. `arduinoIDE.cpp` is useful for raw IMU payload shape and hardware/I2C setup, but it is not the current WebSocket transport implementation.

## 3. Raw IMU Contract

ESP32 raw sensor payload from the reference files:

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

Fields:

- `source`: expected to be `imu_raw`.
- `timestamp_ms`: ESP32 `millis()` timestamp.
- `ax`, `ay`, `az`: accelerometer values.
- `gx`, `gy`, `gz`: gyroscope values in rad/s from Adafruit MPU6050.
- `temperature`: sensor temperature.

The ESP32 may also emit system status messages:

```json
{
  "source": "system",
  "status": "raw_stream_ready"
}
```

Known system statuses from references:

- `raw_stream_ready`
- `oled_failed`
- `mpu_failed`

## 4. Backend Contract

Current backend endpoint:

```text
POST /api/imu-data
```

Expected backend payload shape:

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

Important fields:

- `source`: must be `imu`.
- `patient_id`: active patient/test profile ID should be injected by the frontend.
- `exercise_type`: one of active IMU exercises:
  - `elbow_flexion`
  - `front_arm_raise`
  - `side_arm_raise`
  - `circular_motion`
- `timestamp_ms`: optional in backend, but useful for session filtering.
- `ax`, `ay`, `az`, `gx`, `gy`, `gz`: raw sensor values can be forwarded.
- `pitch`, `roll`: processed orientation values.
- `motion_status`: processed movement status.
- `rep_count`: processed repetition count.

## 5. Mismatch Summary

Raw `imu_raw` cannot be sent directly to `/api/imu-data` because:

- `source` is different: raw ESP32 sends `imu_raw`, backend expects `imu`.
- Raw payload does not include `patient_id`.
- Raw payload does not include `exercise_type`.
- Raw payload does not include processed `pitch` or `roll`.
- Raw payload does not include `motion_status`.
- Raw payload does not include `rep_count`.
- Raw payload does not include exercise-specific interpretation.
- Raw payload contains `temperature`, which is not part of the current backend IMU schema.

The browser algorithm must transform raw IMU readings into the backend IMU contract before posting.

## 6. Browser Algorithm Source

The primary source for IMU processing is `docs/imu-reference/person-a/index.html`.

Key sections and functions:

- `DEFAULT_EXERCISES`
  - Defines exercise-specific thresholds and movement modes.
- `connectWebSocket`
  - Connects to `ws://${ip}:81`.
  - Parses JSON messages.
  - Routes `source === "imu_raw"` to `processRawImu`.
- `processRawImu`
  - Main processing pipeline.
  - Reads raw `ax`, `ay`, `az`, `gx`, `gy`, `gz`, `timestamp_ms`.
  - Handles gyro calibration samples.
  - Runs accelerometer angle calculation.
  - Runs complementary filter.
  - Applies baseline subtraction.
  - Extracts exercise-specific movement signal.
  - Updates repetition state machine.
  - Builds processed payload fields.
- `calculateAccelAngles`
  - Computes `accPitch` and `accRoll` from accelerometer values.
- Complementary Filter
  - Uses `alpha`.
  - Converts gyro from rad/s to deg/s.
  - Updates `pitch` and `roll` using gyro integration and accelerometer angles.
- `baselinePitch` / `baselineRoll`
  - Saved from current pitch/roll as neutral starting position.
- `getExerciseSignal`
  - Converts `deltaPitch` and `deltaRoll` into exercise-specific signal.
  - Supports linear and circular movement types.
- `getFilteredSignal`
  - Applies deadband and smoothing.
- `processLinearRep`
  - Linear state machine for start, peak, return, and valid rep.
- `processCircularRep`
  - Circular path state machine using radius and angular accumulation.
- `movementQualityScore`
  - Updated from amplitude, duration, completion, plane validity, and invalid-rep penalty.

The processed browser object currently contains fields beyond the backend contract, including debug and scoring details. Only the backend-compatible subset should be posted to `/api/imu-data`.

## 7. Exercise Configs

Configured active IMU exercises in `DEFAULT_EXERCISES`:

### elbow_flexion

- Display name: `Elbow Flex`
- Movement type: `linear_peak_return`
- Primary axis: `PITCH`
- Direction: `-1`
- Start threshold: `25`
- Peak threshold: `80`
- Return threshold: `18`
- Minimum valid peak: `90`
- Status: reportedly working.

### front_arm_raise

- Display name: `Front Raise`
- Movement type: `linear_peak_return`
- Primary axis: `PITCH`
- Direction: `0`
- Start threshold: `20`
- Peak threshold: `55`
- Return threshold: `18`
- Minimum valid peak: `50`
- Status: config present, threshold tuning pending.

### side_arm_raise

- Display name: `Side Raise`
- Movement type: `linear_peak_return`
- Primary axis: `ROLL`
- Direction: `0`
- Start threshold: `20`
- Peak threshold: `55`
- Return threshold: `18`
- Minimum valid peak: `50`
- Status: config present, threshold tuning pending.

### circular_motion

- Display name: `Circular`
- Movement type: `circular_path`
- Primary axis: `AUTO`
- Start threshold: `8`
- Peak threshold: `18`
- Return threshold: `7`
- Circular radius min: `10`
- Circular min rotation: `300` degrees
- Status: config present, threshold tuning pending.

## 8. Recommended Architecture

Recommended architecture unless Person A provides a newer firmware file:

```text
ESP32 -> raw imu_raw over WebSocket
Frontend -> process IMU data with migrated index.html algorithm
Frontend -> POST processed /api/imu-data payload
Backend -> keep existing session/live-data/result aggregation unchanged
```

Reasoning:

- The browser prototype already owns baseline, calibration, exercise selection, rep state, and movement-quality logic.
- The backend currently expects processed IMU values, not raw `imu_raw`.
- Keeping the backend unchanged preserves existing session lifecycle and progress tests.
- Frontend can inject active `patient_id` and selected `exercise_type`.

If the firmware remains Serial-only, E1 should not start WebSocket integration until either:

- a WebSocket firmware version is provided, or
- an agreed bridge path is created outside the main frontend/backend code.

## 9. Future Migration Notes

Functions and state to migrate in E1/E2:

- `DEFAULT_EXERCISES`
- `connectWebSocket` / disconnect behavior
- `processRawImu`
- `calculateAccelAngles`
- complementary filter block
- `getExerciseSignal`
- `resolvePrimaryAxis`
- `getFilteredSignal`
- `processExerciseRep`
- `processLinearRep`
- `processCircularRep`
- `validateLinearPlane`
- `updateQualityScore`
- `makeFeedback`
- baseline control:
  - `setBaseline`
  - `baselinePitch`
  - `baselineRoll`
- gyro calibration:
  - `startGyroCalibration`
  - `collectGyroCalibrationSample`
  - `gyroOffsetX`
  - `gyroOffsetY`
  - `gyroOffsetZ`

High-frequency values that should use `useRef` or non-reactive mutable storage in React:

- raw IMU latest sample
- `pitch`
- `roll`
- `accPitch`
- `accRoll`
- `lastSensorTimestamp`
- `baselinePitch`
- `baselineRoll`
- `gyroOffsetX`
- `gyroOffsetY`
- `gyroOffsetZ`
- `smoothedSignal`
- `repState`
- `repCount`
- `invalidRepCount`
- `currentPeakSignal`
- `lastPeakSignal`
- `lastRepTimeMs`
- `repStartTimeMs`
- `circularActive`
- `circularAccumDeg`
- `circularLastThetaDeg`
- `circularPeakRadius`
- `movementQualityScore`

React state should be reserved for low-frequency UI display:

- connection status
- selected exercise
- visible current reps
- visible ROM
- visible movement status
- user-facing feedback
- last posted backend payload summary

## 10. Open Questions

- Is there a newer Arduino firmware file that implements WiFi and WebSocket server on port `81`?
- Is `arduinoIDE.cpp` intentionally kept as Serial-only for hardware debugging?
- Is `index.html` the exact tested version used by Person A?
- Which exercise has been hardware-validated besides reportedly working `elbow_flexion`?
- Should E1 begin with WebSocket browser integration, or should firmware be updated first?
- Should frontend inject active `patient_id` from the Step C profile selector into each processed IMU post?
- Should the frontend post every processed raw frame or throttle `/api/imu-data` posts to a lower rate?
- Should movement-quality fields beyond the backend contract remain frontend-only for now?
- Are gyro calibration and baseline controls required before the first E1 demo, or can default baseline behavior be used initially?
- What exact ESP32 IP discovery UX should be used in the React Session page?
