# ReMotion IMU Algorithm Migration Map

This document maps Person A's browser-side IMU processing algorithm from `docs/imu-reference/person-a/index.html` into the future ReMotion React frontend implementation.

This is a planning document only. No active frontend or backend code has been modified.

## 1. Migration Objective

The goal is to migrate Person A's proven browser-side IMU algorithm from the standalone `index.html` reference into the ReMotion React frontend.

For the next implementation phases:

- Keep raw IMU processing in the frontend.
- Do not move raw IMU processing to the backend yet.
- Preserve the backend `/api/imu-data` contract.
- Preserve existing backend session, result, and progress logic.
- Convert raw ESP32 `imu_raw` frames into processed frontend IMU payloads before posting to the backend.

Recommended architecture remains:

```text
ESP32 -> raw imu_raw stream
Frontend -> process pitch/roll, motion status, reps, quality
Frontend -> POST processed payload to /api/imu-data
Backend -> store and aggregate session/result/progress
```

## 2. Source Algorithm Inventory

### DEFAULT_EXERCISES

`DEFAULT_EXERCISES` is the exercise-specific tuning catalog in `index.html`.

It contains:

- `exerciseType`
- `displayName`
- `movementType`
- `primaryAxis`
- `axisMode`
- `direction`
- threshold values
- movement duration limits
- circular motion parameters

This should be copied into TypeScript without renaming parameter names.

### processRawImu

`processRawImu(raw)` is the main data pipeline.

Responsibilities:

- Ignore raw frames when session processing is inactive.
- Parse `ax`, `ay`, `az`, `gx`, `gy`, `gz`, and `timestamp_ms`.
- Reject malformed numeric input.
- Collect gyro calibration samples when calibration is active.
- Run `calculateAccelAngles`.
- Initialize `pitch` and `roll` on the first valid frame.
- Compute `dt` from sensor timestamps.
- Clamp invalid `dt` back to `0.05` seconds.
- Apply complementary filter.
- Auto-set baseline if baseline has not been set.
- Compute `deltaPitch` and `deltaRoll`.
- Compute gyro magnitude.
- Extract exercise-specific signal with `getExerciseSignal`.
- Smooth the signal with `getFilteredSignal`.
- Compute movement status and dominant axis.
- Process repetition state with `processExerciseRep`.
- Update `latestProcessed`.
- Render cards/logs in the standalone prototype.

In ReMotion, the processing part should become a pure processor method. Rendering/logging should remain outside the processor.

### calculateAccelAngles

`calculateAccelAngles(ax, ay, az)` calculates:

- `accRoll = atan2(ay, az)`
- `accPitch = atan2(-ax, sqrt(ay^2 + az^2))`

The returned angles are in degrees.

### Complementary Filter

The complementary filter is embedded inside `processRawImu`.

Important details:

- Gyro values from Adafruit MPU6050 are rad/s.
- Gyro offsets are subtracted first:
  - `gyroOffsetX`
  - `gyroOffsetY`
  - `gyroOffsetZ`
- Corrected gyro values are converted to deg/s.
- `roll` integrates `gxDeg * dt`.
- `pitch` integrates `gyDeg * dt`.
- Accelerometer angles are blended using `alpha`.

Current formula:

```text
roll  = alpha * (roll + gxDeg * dt) + (1 - alpha) * accRoll
pitch = alpha * (pitch + gyDeg * dt) + (1 - alpha) * accPitch
```

### baselinePitch / baselineRoll

Baseline values represent the user's neutral starting position.

The processor subtracts them from filtered angles:

```text
deltaPitch = pitch - baselinePitch
deltaRoll  = roll - baselineRoll
```

These should remain mutable high-frequency processing state.

### setBaseline

`setBaseline()` copies the current filtered orientation into:

- `baselinePitch`
- `baselineRoll`

It also resets the repetition state and current peak signal.

In React, this should be triggered by a UI control, but the state itself should live inside the processor.

### gyro calibration

Relevant functions:

- `startGyroCalibration`
- `collectGyroCalibrationSample`

State:

- `isGyroCalibrating`
- `gyroCalibrationSamples`
- `gyroOffsetX`
- `gyroOffsetY`
- `gyroOffsetZ`

Calibration samples are collected while the sensor is kept still. Once enough samples are collected, average offsets are calculated and baseline is reset.

### getExerciseSignal

`getExerciseSignal(deltaPitch, deltaRoll, gyroMag, timestampMs)` turns orientation deltas into a movement signal.

For `circular_path`:

- Calculates path radius from pitch/roll deltas.
- Tracks angle with `atan2(deltaRoll, deltaPitch)`.
- Uses both pitch and roll as the movement path.

For linear exercises:

- Resolves primary axis through `resolvePrimaryAxis`.
- Uses `PITCH`, `ROLL`, or `AUTO`.
- Applies `direction` when configured as `1` or `-1`.
- Produces:
  - `rawSignal`
  - `primarySignal`
  - `secondarySignal`
  - `primaryAxis`
  - `radius`
  - `thetaDeg`

### getFilteredSignal

`getFilteredSignal(rawSignal)` applies:

- noise deadband
- smoothing
- low-pass style mutable `smoothedSignal`

This is high-frequency processor state and should not be React state.

### processLinearRep

`processLinearRep(signal, signalInfo, timestampMs)` manages the linear movement state machine.

State flow:

```text
IDLE -> MOVING -> PEAK -> IDLE
```

Important logic:

- Confirms start after `startThreshold` and `getStartConfirmMs`.
- Tracks `currentPeakSignal`.
- Enters `PEAK` after `peakThreshold`.
- Uses dynamic return threshold:
  - `max(returnThreshold, currentPeakSignal * dynamicReturnRatio)`
- Validates amplitude, duration, and plane.
- Increments `repCount` only for valid reps.
- Increments `invalidRepCount` for failed reps.

### processCircularRep

`processCircularRep(signal, signalInfo, timestampMs)` manages circular path repetitions.

Important logic:

- Uses radius from pitch/roll path.
- Starts when radius exceeds `circularRadiusMin`.
- Tracks angular movement through `circularAccumDeg`.
- Tracks peak radius.
- Requires return radius and minimum accumulated rotation.
- Validates:
  - rotation
  - radius range
  - duration
- Increments `repCount` for valid circular reps.

### updateQualityScore

`updateQualityScore(validRep, peakSignal, durationMs, planeResult)` updates:

- `lastRepScore`
- `totalQualityScore`
- `movementQualityScore`

Score inputs:

- amplitude score
- duration score
- completion score
- plane penalty
- invalid repetition penalty

This is a prototype exercise-monitoring score, not a clinical measurement.

### makeFeedback

`makeFeedback(validRep, peakSignal, durationMs, reason = "")` returns short feedback strings for:

- `wrong plane`
- `too much compensation`
- `too small`
- `too fast`
- `too slow`
- `many invalid`
- valid repetition feedback

Future React UI should translate or map these into Indonesian patient-friendly wording before display.

### latestProcessed JSON

`latestProcessed` is the processed browser object.

It includes backend-relevant fields:

- `patient_id`
- `exercise_type`
- `timestamp_ms`
- `ax`, `ay`, `az`
- `gx`, `gy`, `gz`
- `pitch`
- `roll`
- `motion_status`
- `rep_count`

It also includes debug/frontend-only fields:

- `delta_pitch`
- `delta_roll`
- `raw_movement_signal`
- `movement_signal`
- `axis_mode`
- `primary_axis`
- `dominant_axis`
- `rep_state`
- `invalid_rep_count`
- `current_peak_signal`
- `last_peak_signal`
- `average_peak_signal`
- `last_rep_duration_ms`
- `average_rep_duration_ms`
- `movement_quality_score`
- `feedback`
- gyro offsets
- circular state
- processor note

For `/api/imu-data`, send only the backend-compatible subset.

## 3. State Classification

### High-frequency mutable state -> should use useRef

These values update per raw IMU frame and should not trigger React re-render loops:

- `pitch`
- `roll`
- `accPitch`
- `accRoll`
- `baselinePitch`
- `baselineRoll`
- `lastSensorTimestamp`
- `angleInitialized`
- `gyroOffsetX`
- `gyroOffsetY`
- `gyroOffsetZ`
- `repState`
- `repCount`
- `invalidRepCount`
- `currentPeakSignal`
- `movementQualityScore`
- `smoothedSignal`
- `circularActive`
- `circularAccumDeg`
- `latestProcessed`

Additional high-frequency state from the prototype that should also stay mutable:

- `latestRaw`
- `lastPeakSignal`
- `repStartTimeMs`
- `lastRepTimeMs`
- `lastRepDurationMs`
- `startCandidateSinceMs`
- `returnCandidateSinceMs`
- `totalValidPeakSignal`
- `totalValidDurationMs`
- `lastRepScore`
- `totalQualityScore`
- `activeDynamicReturnThreshold`
- `latestReturnRatio`
- `latestPrimarySignal`
- `latestSecondarySignal`
- `circularLastThetaDeg`
- `circularPeakRadius`
- `circularRadiusSamples`
- `circularStartTimeMs`
- `gyroCalibrationSamples`

### UI state -> can use useState

These are low-frequency or user-facing values:

- connection status
- WebSocket URL/IP input
- selected exercise
- whether session IMU processing is enabled
- visible current repetition count
- visible ROM
- visible motion status
- visible feedback
- visible movement quality
- calibration status message
- latest backend post status
- display refresh timestamp
- error message

UI state should be updated on a throttled cadence, not every raw IMU frame.

### Persistent tuning parameters -> localStorage

The prototype uses:

```text
STORAGE_KEY = "remotion_raw_dashboard_params_v2"
```

Persistent values should include:

- exercise configuration overrides
- filter alpha / smoothing parameters if exposed
- deadband/noise settings if exposed
- rep cooldown and confirmation timing if exposed
- selected ESP32 IP if desired

Do not persist high-frequency session state such as `repCount`, `pitch`, or `roll`.

### Backend payload fields -> sent to /api/imu-data

Only send processed backend contract fields:

- `source = "imu"`
- `patient_id`
- `exercise_type`
- `timestamp_ms`
- `ax`
- `ay`
- `az`
- `gx`
- `gy`
- `gz`
- `pitch`
- `roll`
- `motion_status`
- `rep_count`

Do not post raw `imu_raw` directly.

## 4. TypeScript Target Structure

Recommended future files. Do not create these until implementation starts.

```text
src/imu/imuTypes.ts
src/imu/imuExerciseConfig.ts
src/imu/imuProcessor.ts
src/imu/useImuWebSocket.ts
```

### src/imu/imuTypes.ts

Recommended contents:

- raw ESP32 payload types
- system status payload types
- processed IMU state/result types
- processor input/output types
- exercise config type preserving Person A parameter names
- connection status type

### src/imu/imuExerciseConfig.ts

Recommended contents:

- `DEFAULT_EXERCISES` copied exactly from `index.html`
- type-safe lookup by `exerciseType`
- active IMU exercise list:
  - `elbow_flexion`
  - `front_arm_raise`
  - `side_arm_raise`
  - `circular_motion`

### src/imu/imuProcessor.ts

Recommended contents:

- pure processor class or module
- `processRawImu(raw, context)`
- `calculateAccelAngles`
- complementary filter logic
- baseline methods
- gyro calibration methods
- exercise signal methods
- linear and circular rep processors
- quality scoring helpers
- backend payload mapping helper

This file should not directly use React.

### src/imu/useImuWebSocket.ts

Recommended contents:

- WebSocket connect/disconnect lifecycle
- raw `imu_raw` routing into `imuProcessor`
- throttled UI snapshot updates
- optional backend post cadence control
- connection error handling

This hook should not contain the algorithm itself.

## 5. Exercise Config Mapping

Preserve Person A's parameter names exactly.

### elbow_flexion

```text
exerciseType = elbow_flexion
displayName = Elbow Flex
movementType = linear_peak_return
primaryAxis = PITCH
axisMode = PITCH
direction = -1
startThreshold = 25
peakThreshold = 80
returnThreshold = 18
minValidPeak = 90
idealMinPeak = 120
idealMaxPeak = 160
secondaryAxisMax = 360
primaryDominanceRatio = 0
dynamicReturnRatio = 0.00
minDurationMs = 1000
maxDurationMs = 7000
```

### front_arm_raise

```text
exerciseType = front_arm_raise
displayName = Front Raise
movementType = linear_peak_return
primaryAxis = PITCH
axisMode = PITCH
direction = 0
startThreshold = 20
peakThreshold = 55
returnThreshold = 18
minValidPeak = 50
idealMinPeak = 65
idealMaxPeak = 120
secondaryAxisMax = 80
primaryDominanceRatio = 1.15
dynamicReturnRatio = 0.12
minDurationMs = 900
maxDurationMs = 7000
```

### side_arm_raise

```text
exerciseType = side_arm_raise
displayName = Side Raise
movementType = linear_peak_return
primaryAxis = ROLL
axisMode = ROLL
direction = 0
startThreshold = 20
peakThreshold = 55
returnThreshold = 18
minValidPeak = 50
idealMinPeak = 65
idealMaxPeak = 120
secondaryAxisMax = 80
primaryDominanceRatio = 1.15
dynamicReturnRatio = 0.12
minDurationMs = 900
maxDurationMs = 7000
```

### circular_motion

```text
exerciseType = circular_motion
displayName = Circular
movementType = circular_path
primaryAxis = AUTO
axisMode = AUTO
direction = 0
startThreshold = 8
peakThreshold = 18
returnThreshold = 7
minValidPeak = 16
idealMinPeak = 22
idealMaxPeak = 80
secondaryAxisMax = 999
primaryDominanceRatio = 0
dynamicReturnRatio = 0.12
circularRadiusMin = 10
circularRadiusMax = 170
circularMinRotationDeg = 300
circularReturnRadius = 10
minDurationMs = 1200
maxDurationMs = 9000
```

## 6. Raw-to-Processed Payload Mapping

### Raw ESP32 input

```text
source = imu_raw
timestamp_ms
ax
ay
az
gx
gy
gz
temperature
```

### Processing output

```text
pitch = complementary-filtered pitch
roll = complementary-filtered roll
motion_status = output from getMovementStatus
rep_count = processor repCount
```

### Backend processed payload

```text
source = imu
patient_id = active patient profile from Step C
exercise_type = selected exercise
timestamp_ms = raw timestamp_ms
ax = raw ax
ay = raw ay
az = raw az
gx = raw gx
gy = raw gy
gz = raw gz
pitch = processed pitch
roll = processed roll
motion_status = processed motion_status
rep_count = processed rep_count
```

Notes:

- `temperature` is not part of current `/api/imu-data` and should remain frontend/debug-only unless backend contract changes later.
- `movement_quality_score` exists in `latestProcessed`, but current backend `/api/imu-data` does not require it.
- Patient ID must not be hardcoded to `P001`.
- Exercise type must come from the selected active exercise.

## 7. Backend Integration Boundary

Boundary for E2/E3:

```text
Frontend processes raw IMU.
Frontend posts processed IMU to /api/imu-data.
Backend session/result/progress logic remains unchanged.
```

Do not change backend aggregation unless a later test proves the processed payload cannot support session results.

Backend should continue to receive:

- latest live IMU reps
- processed ROM basis through `pitch`/`roll`
- movement status
- session-scoped timestamps

## 8. Elbow First Policy

Integrate in this order:

1. `elbow_flexion`
2. `front_arm_raise`
3. `side_arm_raise`
4. `circular_motion`

Policy:

- `elbow_flexion` should be integrated and validated first.
- `front_arm_raise`, `side_arm_raise`, and `circular_motion` remain config-ready but threshold-tuning pending.
- Do not present unvalidated exercises as final calibrated hardware behavior.
- Keep the configs available so they can be selected when Person A validates thresholds.

## 9. Risks and Guardrails

Guardrails:

- Do not hardcode `P001`.
- Use active patient profile from Step C.
- Do not push 20 Hz raw data into React state.
- Do not post raw `imu_raw` directly to `/api/imu-data`.
- Do not claim unvalidated exercises are final.
- Do not break Finger Extension.
- Do not move raw IMU processing to backend in E2.
- Do not change backend session/result/progress contracts in E2.
- Do not mix IMU session values with demo/baseline values.
- Do not add database/auth/deployment as part of IMU migration.

Risks:

- The provided `arduinoIDE.cpp` is Serial-only, while `index.html` expects WebSocket.
- Browser WebSocket implementation depends on ESP32 firmware that may not be present yet.
- 20 Hz raw processing can cause UI lag if implemented through React state.
- Baseline and gyro calibration controls are important for reliable counts.
- Exercise thresholds beyond `elbow_flexion` may need hardware tuning.
- Backend live session results depend on timestamps after session start.
- Over-posting to `/api/imu-data` may be noisy; a post throttle may be needed.

## 10. E2 Implementation Checklist

Step E2 should be algorithm-only. Do not connect hardware yet.

- [ ] Create TypeScript IMU types.
- [ ] Copy `DEFAULT_EXERCISES` exactly.
- [ ] Preserve parameter names:
  - `startThreshold`
  - `peakThreshold`
  - `returnThreshold`
  - `minValidPeak`
  - `idealMinPeak`
  - `idealMaxPeak`
  - `secondaryAxisMax`
  - `primaryDominanceRatio`
  - `dynamicReturnRatio`
  - `circularRadiusMin`
  - `circularRadiusMax`
  - `circularMinRotationDeg`
  - `circularReturnRadius`
  - `minDurationMs`
  - `maxDurationMs`
- [ ] Implement a pure IMU processor class or module.
- [ ] Port `calculateAccelAngles`.
- [ ] Port complementary filter logic.
- [ ] Port baseline methods.
- [ ] Port gyro calibration methods.
- [ ] Port `getExerciseSignal`.
- [ ] Port `getFilteredSignal`.
- [ ] Port `processLinearRep`.
- [ ] Port `processCircularRep`.
- [ ] Port `updateQualityScore`.
- [ ] Port `makeFeedback`.
- [ ] Add processed-to-backend payload mapper.
- [ ] Add minimal processor smoke test if feasible.
- [ ] Do not connect WebSocket yet.
- [ ] Do not edit Session UI yet.
- [ ] Do not post to backend yet.
- [ ] Do not edit backend.
- [ ] Do not change Finger Extension behavior.
