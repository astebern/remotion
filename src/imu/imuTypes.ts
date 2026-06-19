export type ImuExerciseType =
  | 'elbow_flexion'
  | 'front_arm_raise'
  | 'side_arm_raise'
  | 'circular_motion';

export type ImuMovementType = 'linear_peak_return' | 'circular_path';

export type ImuAxisMode = 'PITCH' | 'ROLL' | 'AUTO';

export type ImuPrimaryAxis = ImuAxisMode | 'PITCH_ROLL_PATH';

export type ImuRepState = 'IDLE' | 'MOVING' | 'PEAK' | 'CIRCULAR';

export type ImuMotionStatus = 'BASELINE' | 'MOVING' | 'LARGE MOVE' | 'CIRCULAR';

export interface ImuRawPayload {
  source: 'imu_raw';
  timestamp_ms: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  temperature?: number;
}

export interface ImuSystemStatusPayload {
  source: 'system';
  status: 'raw_stream_ready' | 'oled_failed' | 'mpu_failed' | string;
}

export interface ImuExerciseConfig {
  exerciseType: ImuExerciseType;
  displayName: string;
  movementType: ImuMovementType;
  primaryAxis: ImuAxisMode;
  axisMode: ImuAxisMode;
  direction: -1 | 0 | 1;
  startThreshold: number;
  peakThreshold: number;
  returnThreshold: number;
  minValidPeak: number;
  idealMinPeak: number;
  idealMaxPeak: number;
  secondaryAxisMax: number;
  primaryDominanceRatio: number;
  dynamicReturnRatio: number;
  circularRadiusMin?: number;
  circularRadiusMax?: number;
  circularMinRotationDeg?: number;
  circularReturnRadius?: number;
  minDurationMs: number;
  maxDurationMs: number;
}

export interface ImuProcessorTuning {
  repCooldownMs: number;
  filterAlpha: number;
  noiseDeadband: number;
  signalSmoothing: number;
  startConfirmMs: number;
  returnConfirmMs: number;
}

export interface ImuGyroOffsets {
  gyroOffsetX: number;
  gyroOffsetY: number;
  gyroOffsetZ: number;
}

export interface ImuProcessedData {
  source: 'imu_processed_web_v2';
  patient_id: string | null;
  exercise_type: ImuExerciseType;
  movement_type: ImuMovementType;
  timestamp_ms: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  pitch: number;
  roll: number;
  delta_pitch: number;
  delta_roll: number;
  raw_movement_signal: number;
  movement_signal: number;
  axis_mode: ImuAxisMode;
  primary_axis: ImuPrimaryAxis;
  direction: -1 | 0 | 1;
  dominant_axis: 'PITCH' | 'ROLL';
  motion_status: ImuMotionStatus;
  rep_state: ImuRepState;
  rep_count: number;
  invalid_rep_count: number;
  current_peak_signal: number;
  last_peak_signal: number;
  average_peak_signal: number;
  last_rep_duration_ms: number;
  average_rep_duration_ms: number;
  movement_quality_score: number;
  feedback: string;
  gyro_offset_x: number;
  gyro_offset_y: number;
  gyro_offset_z: number;
  gyro_mag: number;
  abs_delta_pitch: number;
  abs_delta_roll: number;
  primary_signal: number;
  secondary_signal: number;
  dynamic_return_threshold: number;
  return_ratio: number;
  circular_accum_deg: number;
  circular_peak_radius: number;
  circular_active: boolean;
  processor_note: string;
}

export interface ImuBackendPayload {
  source: 'imu';
  patient_id: string;
  exercise_type: ImuExerciseType;
  timestamp_ms: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  pitch: number;
  roll: number;
  motion_status: ImuMotionStatus;
  rep_count: number;
}

export interface ImuSignalInfo {
  rawSignal: number;
  primarySignal: number;
  secondarySignal: number;
  primaryAxis: ImuPrimaryAxis;
  primaryRaw?: number;
  secondaryRaw?: number;
  radius: number;
  thetaDeg: number;
  gyroMag: number;
  timestampMs: number;
}
