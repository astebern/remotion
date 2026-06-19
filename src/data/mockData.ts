import {exerciseDefinitions, todaysExerciseId} from './exercises';
import type {
  BackendMockModeStatus,
  DashboardSummary,
  DeviceStatus,
  ExerciseResult,
  FingerExtensionData,
  IMUData,
  Patient,
  PatientProgress,
  PostureData,
  SessionState,
} from '../types/remotion';

const mockTimestampMs = 123456;

export const mockPatient: Patient = {
  patient_id: 'P001',
  name: 'Budi Santoso',
};

export const mockDeviceStatuses: DeviceStatus[] = [
  {
    id: 'imu-right-arm',
    label: 'Wearable IMU',
    type: 'imu',
    state: 'connected',
    battery_percent: 86,
    last_seen_ms: mockTimestampMs,
    description: 'ESP32 + MPU6050 module is streaming movement data.',
  },
  {
    id: 'finger_extension-sensor',
    label: 'Finger Extension Sensor',
    type: 'finger_extension',
    state: 'calibrating',
    battery_percent: 72,
    last_seen_ms: mockTimestampMs,
    description: 'Flex sensor module is available for finger extension exercises.',
  },
  {
    id: 'webcam-posture',
    label: 'Webcam',
    type: 'camera',
    state: 'ready',
    last_seen_ms: mockTimestampMs,
    description: 'Camera posture stream is ready for live guidance.',
  },
];

export const mockIMUData: IMUData = {
  source: 'imu',
  patient_id: mockPatient.patient_id,
  exercise_type: 'elbow_flexion',
  timestamp_ms: mockTimestampMs,
  ax: 0.12,
  ay: 0.05,
  az: 9.81,
  gx: 0.1,
  gy: 0.32,
  gz: 0.05,
  pitch: 35.2,
  roll: 4.8,
  motion_status: 'MOVING',
  rep_count: 3,
};

export const mockFingerExtensionData: FingerExtensionData = {
  source: 'finger_extension',
  patient_id: mockPatient.patient_id,
  exercise_type: 'finger_extension',
  timestamp_ms: mockTimestampMs,
  flex_raw: 1840,
  flex_normalized: 62.5,
  extension_angle: 38.0,
  extension_percent: 65.0,
  extension_status: 'EXTENDING',
  extension_rep_count: 5,
  peak_extension: 78.2,
  average_extension: 54.7,
  extension_force_indicator: 58.0,
};

export const mockPostureWarning: PostureData = {
  source: 'camera',
  patient_id: mockPatient.patient_id,
  exercise_type: 'elbow_flexion',
  timestamp_ms: mockTimestampMs,
  shoulder_raise_detected: true,
  body_tilt_detected: false,
  valid_camera_frame: true,
  left_shoulder_y: 0.42,
  right_shoulder_y: 0.44,
  trunk_tilt_angle: 4.2,
};

export const mockLatestExerciseResult: ExerciseResult = {
  patient_id: mockPatient.patient_id,
  exercise_type: 'elbow_flexion',
  valid_repetition: 8,
  total_repetition: 10,
  average_rom: 68,
  extension_force_indicator: null,
  movement_quality_score: 74,
  posture_warning: 'Shoulder compensation detected',
  feedback:
    'Movement quality is acceptable, but shoulder compensation is still present.',
  data_sources: {
    imu: 'baseline',
    finger_extension: 'not_relevant',
    posture: 'demo',
  },
  score_breakdown: {
    repetition_score: 80,
    rom_score: 91,
    extension_score: null,
    posture_score: 75,
  },
  result_confidence: 'medium',
};

export const mockPatientProgress: PatientProgress = {
  patient_id: mockPatient.patient_id,
  patient_name: mockPatient.name,
  period_start: '2026-06-15',
  period_end: '2026-06-21',
  sessions_completed: 4,
  sessions_target: 5,
  adherence_percent: 85,
  average_accuracy_percent: 82,
  average_rom: 68,
  average_movement_quality_score: 74,
  extension_force_indicator: 62.5,
  session_trend: [
    {label: 'Mon', completed: 1},
    {label: 'Tue', completed: 1},
    {label: 'Wed', completed: 0},
    {label: 'Thu', completed: 1},
    {label: 'Fri', completed: 1},
    {label: 'Sat', completed: 0},
    {label: 'Sun', completed: 0},
  ],
  range_of_motion_trend: [
    {label: 'Mon', value: 58},
    {label: 'Tue', value: 61},
    {label: 'Wed', value: 63},
    {label: 'Thu', value: 66},
    {label: 'Fri', value: 68},
    {label: 'Sat', value: 70},
    {label: 'Sun', value: 72},
  ],
  extension_force_trend: [
    {label: 'Mon', value: 51.2},
    {label: 'Tue', value: 53.1},
    {label: 'Wed', value: 54.7},
    {label: 'Thu', value: 57.4},
    {label: 'Fri', value: 60.8},
    {label: 'Sat', value: 61.5},
    {label: 'Sun', value: 62.5},
  ],
  movement_quality_trend: [
    {label: 'Mon', value: 66},
    {label: 'Tue', value: 68},
    {label: 'Wed', value: 69},
    {label: 'Thu', value: 71},
    {label: 'Fri', value: 74},
    {label: 'Sat', value: 73},
    {label: 'Sun', value: 75},
  ],
};

export const mockSessionState: SessionState = {
  session_id: 'session-20260618-001',
  patient_id: mockPatient.patient_id,
  exercise_type: todaysExerciseId,
  status: 'active',
  current_rep: 5,
  target_reps: 10,
  elapsed_seconds: 195,
  remaining_seconds: 105,
  started_at_ms: mockTimestampMs,
};

export const mockBackendModeStatus: BackendMockModeStatus = {
  use_mock_data: true,
  api_base_url: 'http://127.0.0.1:8000',
  mode: 'mock',
  message: 'Frontend is using local mock data. No backend calls are required.',
};

export const todaysExercise =
  exerciseDefinitions.find((exercise) => exercise.id === todaysExerciseId) ??
  exerciseDefinitions[0];

export const mockDashboardSummary: DashboardSummary = {
  patient: mockPatient,
  device_status: mockDeviceStatuses,
  latest_exercise_result: mockLatestExerciseResult,
  weekly_progress: mockPatientProgress,
  session_state: mockSessionState,
  posture_warning: mockPostureWarning,
  backend_mock_mode: mockBackendModeStatus,
};
