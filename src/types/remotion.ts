export type ExerciseType =
  | 'elbow_flexion'
  | 'front_arm_raise'
  | 'side_arm_raise'
  | 'circular_motion'
  | 'finger_extension';

export type SensorSource = 'imu' | 'camera' | 'finger_extension';

export type DeviceConnectionState =
  | 'connected'
  | 'ready'
  | 'calibrating'
  | 'disconnected';

export type MotionStatus =
  | 'IDLE'
  | 'MOVING'
  | 'HOLDING'
  | 'WAITING'
  | 'UNKNOWN'
  | 'BASELINE'
  | 'LARGE MOVE'
  | 'CIRCULAR';

export type GripStatus = 'IDLE' | 'SQUEEZE' | 'RELEASE';

export interface IMUData {
  source: 'imu';
  patient_id: string;
  exercise_type: ExerciseType;
  timestamp_ms: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  pitch: number;
  roll: number;
  motion_status: MotionStatus;
  rep_count: number;
}

export interface GripData {
  source: 'grip';
  patient_id: string;
  exercise_type: 'grip_exercise';
  timestamp_ms: number;
  pressure_raw: number;
  pressure_normalized: number;
  grip_status: GripStatus;
  grip_rep_count: number;
  peak_pressure: number;
  average_pressure: number;
}

export interface FingerExtensionData {
  source: 'finger_extension';
  patient_id: string;
  exercise_type: ExerciseType;
  timestamp_ms: number;
  flex_raw: number;
  flex_normalized: number;
  extension_angle: number;
  extension_percent: number;
  extension_status: string;
  extension_rep_count: number;
  peak_extension: number;
  average_extension: number;
  extension_force_indicator: number;
}

export interface PostureData {
  source: 'camera';
  patient_id: string;
  exercise_type: ExerciseType;
  timestamp_ms: number;
  shoulder_raise_detected: boolean;
  body_tilt_detected: boolean;
  valid_camera_frame: boolean;
  left_shoulder_y: number;
  right_shoulder_y: number;
  trunk_tilt_angle: number;
}

export interface SensorRecordsCount {
  imu_records: number;
  finger_extension_records: number;
  grip_records: number;
  posture_records: number;
  total_records: number;
}

export type LiveSensorState =
  | 'online'
  | 'live'
  | 'waiting'
  | 'stale'
  | 'offline';

export interface LiveSensorStatusItem {
  state: LiveSensorState;
  last_received_at_ms: number | null;
  latest_exercise_type: ExerciseType | null;
}

export interface LiveSensorStatus {
  patient_id: string;
  backend: {
    state: Extract<LiveSensorState, 'online' | 'offline'>;
  };
  imu: LiveSensorStatusItem;
  finger_extension: LiveSensorStatusItem;
  ai_camera: LiveSensorStatusItem;
}

export interface LiveImuSessionData {
  source_state: Extract<FusionSourceState, 'live' | 'pending' | 'missing'>;
  current_reps: number;
  average_rom: number | null;
  motion_status: MotionStatus;
  last_received_at_ms: number | null;
  ax?: number | null;
  ay?: number | null;
  az?: number | null;
  gx?: number | null;
  gy?: number | null;
  gz?: number | null;
  pitch?: number | null;
  roll?: number | null;
}

export interface LiveFingerExtensionSessionData {
  source_state: Extract<FusionSourceState, 'live' | 'pending' | 'missing'>;
  current_reps: number;
  extension_angle: number | null;
  extension_percent: number | null;
  extension_status: string;
  extension_force_indicator: number | null;
  last_received_at_ms: number | null;
}

export interface SessionLiveData {
  patient_id: string;
  exercise_type: ExerciseType;
  imu: LiveImuSessionData;
  finger_extension: LiveFingerExtensionSessionData;
}

export type FusionSourceState =
  | 'live'
  | 'baseline'
  | 'demo'
  | 'pending'
  | 'missing'
  | 'not_relevant';

export type ResultConfidence = 'high' | 'medium' | 'low';

export interface ExerciseResultDataSources {
  imu?: FusionSourceState;
  finger_extension?: FusionSourceState;
  posture?: FusionSourceState;
}

export interface ExerciseResultScoreBreakdown {
  repetition_score?: number | null;
  rom_score?: number | null;
  extension_score?: number | null;
  posture_score?: number | null;
}

export interface ExerciseResult {
  patient_id: string;
  exercise_type: ExerciseType;
  valid_repetition: number;
  total_repetition: number;
  average_rom: number;
  grip_strength_indicator?: number | null;
  extension_force_indicator: number | null;
  movement_quality_score: number;
  posture_warning: string | null;
  feedback: string;
  data_sources?: ExerciseResultDataSources;
  score_breakdown?: ExerciseResultScoreBreakdown;
  result_confidence?: ResultConfidence;
}

export interface SessionPostureSummary {
  acceptable_count: number;
  shoulder_compensation_count: number;
  body_tilt_count: number;
  unclear_frame_count: number;
  combined_issue_count: number;
  total_ai_frames: number;
  posture_quality_percent: number;
  camera_reliability_percent: number;
  dominant_posture_issue: string;
  posture_consistency_level: string;
  main_patient_advice: string;
  main_posture_note: string;
}

export interface CurrentSessionResult {
  session_id?: string;
  patient_id: string;
  exercise_type: ExerciseType;
  status?: 'completed';
  started_at_ms?: number;
  ended_at_ms?: number;
  duration_seconds?: number;
  valid_repetition: number;
  total_repetition: number;
  average_rom: number | null;
  grip_strength_indicator?: number | null;
  extension_percent?: number | null;
  extension_force_indicator: number | null;
  movement_quality_score: number | null;
  posture_warning: string | null;
  feedback: string;
  data_sources: ExerciseResultDataSources;
  score_breakdown?: ExerciseResultScoreBreakdown;
  result_confidence: ResultConfidence;
  posture_summary?: SessionPostureSummary;
  completed_at_ms: number;
  is_backend_session_result?: boolean;
  is_temporary_fallback?: boolean;
  backend_warning?: string;
}

export interface ExerciseDefinition {
  id: ExerciseType;
  title: string;
  description: string;
  target_reps: number;
  estimated_duration_minutes: number;
  primary_sensor: SensorSource;
  instructions: string[];
  warning_notes: string[];
  image_src: string;
}

export interface Patient {
  patient_id: string;
  name: string;
}

export interface PatientProfile extends Patient {
  label: string;
  is_test_profile?: boolean;
}

export interface DeviceStatus {
  id: string;
  label: string;
  type: SensorSource;
  state: DeviceConnectionState;
  battery_percent?: number;
  last_seen_ms?: number;
  description: string;
}

export interface PatientProgress {
  completed_session_count: number;
  total_valid_repetitions: number;
  total_duration_seconds: number;
  average_movement_quality: number;
  average_rom: number;
  average_extension_indicator: number;
  most_common_posture_warning: string;
  latest_session_at_ms: number;
  data_basis: 'session_history' | 'demo_baseline' | 'no_session_data';
  progress_message: string;
}

export interface SessionHistoryResponse {
  patient_id: string;
  sessions: CurrentSessionResult[];
}

export interface SessionState {
  session_id: string;
  patient_id: string;
  exercise_type: ExerciseType;
  status: 'idle' | 'active' | 'paused' | 'completed';
  current_rep: number;
  target_reps: number;
  elapsed_seconds: number;
  remaining_seconds: number;
  started_at_ms: number;
}

export interface BackendExerciseSession {
  session_id: string;
  patient_id: string;
  exercise_type: ExerciseType;
  status: 'running' | 'completed';
  started_at_ms: number;
  ended_at_ms?: number;
  duration_seconds?: number;
}

export interface CurrentBackendSessionResponse {
  patient_id: string;
  status: 'running' | 'empty';
  session: BackendExerciseSession | null;
}

export interface BackendSessionResult {
  session_id: string;
  patient_id: string;
  exercise_type: ExerciseType;
  status: 'completed';
  started_at_ms: number;
  ended_at_ms: number;
  duration_seconds: number;
  valid_repetition: number;
  total_repetition: number;
  average_rom: number | null;
  grip_strength_indicator?: number | null;
  extension_force_indicator: number | null;
  movement_quality_score: number | null;
  posture_warning: string | null;
  feedback: string;
  data_sources: ExerciseResultDataSources;
  score_breakdown?: ExerciseResultScoreBreakdown;
  result_confidence: ResultConfidence;
}

export interface StopBackendSessionResponse {
  session_id: string;
  patient_id: string;
  exercise_type: ExerciseType;
  status: 'completed';
  started_at_ms: number;
  ended_at_ms?: number;
  duration_seconds?: number;
  session: BackendExerciseSession;
  result: BackendSessionResult | null;
}

export interface BackendMockModeStatus {
  use_mock_data: boolean;
  api_base_url: string;
  mode: 'mock' | 'api';
  message: string;
}

export interface DashboardSummary {
  patient: Patient;
  device_status: DeviceStatus[];
  latest_exercise_result: ExerciseResult;
  weekly_progress: PatientProgress;
  session_state: SessionState;
  posture_warning: PostureData;
  backend_mock_mode: BackendMockModeStatus;
}
