import {exerciseDefinitions} from '../data/exercises';
import {
  mockBackendModeStatus,
  mockDashboardSummary,
  mockDeviceStatuses,
  mockLatestExerciseResult,
  mockPatientProgress,
} from '../data/mockData';
import type {
  BackendMockModeStatus,
  BackendExerciseSession,
  BackendSessionResult,
  CurrentBackendSessionResponse,
  DashboardSummary,
  DeviceConnectionState,
  DeviceStatus,
  ExerciseDefinition,
  ExerciseResultDataSources,
  ExerciseResultScoreBreakdown,
  ExerciseResult,
  FingerExtensionData,
  FusionSourceState,
  IMUData,
  LiveSensorState,
  LiveSensorStatus,
  Patient,
  PatientProgress,
  PostureData,
  ResultConfidence,
  SensorRecordsCount,
  SensorSource,
  SessionLiveData,
  SessionState,
  StopBackendSessionResponse,
  ExerciseType,
} from '../types/remotion';

const CONFIGURED_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000';
const USE_DEV_PROXY =
  import.meta.env.DEV &&
  /^https?:\/\/(127\.0\.0\.1|localhost):8000$/.test(CONFIGURED_API_BASE_URL);
const API_BASE_URL = USE_DEV_PROXY ? '' : CONFIGURED_API_BASE_URL;

const USE_MOCK_DATA =
  (import.meta.env.VITE_USE_MOCK_DATA ?? 'true').toLowerCase() !== 'false';

function getBackendMockModeStatus(): BackendMockModeStatus {
  return {
    ...mockBackendModeStatus,
    use_mock_data: USE_MOCK_DATA,
    api_base_url: CONFIGURED_API_BASE_URL,
    mode: USE_MOCK_DATA ? 'mock' : 'api',
    message: USE_MOCK_DATA
      ? 'Frontend is using local mock data. No backend calls are required.'
      : 'Frontend is configured to call the ReMotion backend API.',
  };
}

function withRuntimeMockMode(summary: DashboardSummary): DashboardSummary {
  return {
    ...summary,
    backend_mock_mode: getBackendMockModeStatus(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function normalizeFusionSourceState(value: unknown): FusionSourceState | undefined {
  if (
    value === 'live' ||
    value === 'baseline' ||
    value === 'demo' ||
    value === 'pending' ||
    value === 'missing' ||
    value === 'not_relevant'
  ) {
    return value;
  }

  return undefined;
}

function normalizeResultConfidence(value: unknown): ResultConfidence | undefined {
  if (value === 'high' || value === 'medium' || value === 'low') {
    return value;
  }

  return undefined;
}

function normalizeMotionStatus(value: unknown): SessionLiveData['imu']['motion_status'] {
  if (
    value === 'IDLE' ||
    value === 'MOVING' ||
    value === 'HOLDING' ||
    value === 'WAITING' ||
    value === 'UNKNOWN'
  ) {
    return value;
  }

  return 'UNKNOWN';
}

function normalizeScoreValue(value: unknown): number | null | undefined {
  if (typeof value === 'number') {
    return value;
  }

  if (value === null) {
    return null;
  }

  return undefined;
}

function normalizeDataSources(payload: unknown): ExerciseResultDataSources | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }

  return {
    imu: normalizeFusionSourceState(payload.imu),
    finger_extension: normalizeFusionSourceState(payload.finger_extension),
    posture: normalizeFusionSourceState(payload.posture),
  };
}

function normalizeScoreBreakdown(
  payload: unknown,
): ExerciseResultScoreBreakdown | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }

  return {
    repetition_score: normalizeScoreValue(payload.repetition_score),
    rom_score: normalizeScoreValue(payload.rom_score),
    extension_score: normalizeScoreValue(payload.extension_score),
    posture_score: normalizeScoreValue(payload.posture_score),
  };
}

function normalizeDeviceState(value: unknown): DeviceConnectionState {
  if (
    value === 'connected' ||
    value === 'ready' ||
    value === 'calibrating' ||
    value === 'disconnected'
  ) {
    return value;
  }

  if (value === 'online') {
    return 'connected';
  }

  return 'disconnected';
}

function normalizeExerciseType(value: unknown): ExerciseType | null {
  if (
    value === 'elbow_flexion' ||
    value === 'front_arm_raise' ||
    value === 'side_arm_raise' ||
    value === 'circular_motion' ||
    value === 'finger_extension'
  ) {
    return value;
  }

  return null;
}

function normalizeSensorSource(value: unknown): SensorSource {
  if (value === 'imu' || value === 'finger_extension' || value === 'camera') {
    return value;
  }

  if (typeof value === 'string' && value.includes('camera')) {
    return 'camera';
  }

  return 'imu';
}

function normalizeDurationMinutes(value: unknown, fallback: number): number {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const match = value.match(/\d+/);

    if (match) {
      return Number(match[0]);
    }
  }

  return fallback;
}

function normalizeDeviceStatus(payload: unknown): DeviceStatus[] {
  if (Array.isArray(payload)) {
    return payload as DeviceStatus[];
  }

  if (!isRecord(payload)) {
    return mockDeviceStatuses;
  }

  const entries: Array<{
    key: string;
    label: string;
    type: SensorSource;
    description: string;
  }> = [
    {
      key: 'wearable',
      label: 'Wearable IMU',
      type: 'imu',
      description: 'Wearable movement sensor status from backend.',
    },
    {
      key: 'finger_extension',
      label: 'Finger Extension Sensor',
      type: 'finger_extension',
      description: 'Flex sensor status from backend.',
    },
    {
      key: 'webcam',
      label: 'Webcam',
      type: 'camera',
      description: 'Camera posture stream status from backend.',
    },
  ];

  return entries.map((entry) => ({
    id: entry.key,
    label: entry.label,
    type: entry.type,
    state: normalizeDeviceState(payload[entry.key]),
    description: entry.description,
  }));
}

function normalizeExerciseResult(payload: unknown): ExerciseResult {
  if (!isRecord(payload)) {
    return mockLatestExerciseResult;
  }

  return {
    patient_id: asString(payload.patient_id, mockLatestExerciseResult.patient_id),
    exercise_type:
      normalizeExerciseType(payload.exercise_type) ??
      mockLatestExerciseResult.exercise_type,
    valid_repetition: asNumber(
      payload.valid_repetition,
      mockLatestExerciseResult.valid_repetition,
    ),
    total_repetition: asNumber(
      payload.total_repetition,
      mockLatestExerciseResult.total_repetition,
    ),
    average_rom: asNumber(payload.average_rom, mockLatestExerciseResult.average_rom),
    extension_force_indicator: asNullableNumber(payload.extension_force_indicator ?? payload.grip_strength_indicator),
    grip_strength_indicator: asNullableNumber(payload.grip_strength_indicator),
    movement_quality_score: asNumber(
      payload.movement_quality_score,
      mockLatestExerciseResult.movement_quality_score,
    ),
    posture_warning:
      typeof payload.posture_warning === 'string'
        ? payload.posture_warning
        : null,
    feedback: asString(payload.feedback, mockLatestExerciseResult.feedback),
    data_sources: normalizeDataSources(payload.data_sources),
    score_breakdown: normalizeScoreBreakdown(payload.score_breakdown),
    result_confidence: normalizeResultConfidence(payload.result_confidence),
  };
}

function normalizeExercises(payload: unknown): ExerciseDefinition[] {
  const items = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.items)
      ? payload.items
      : null;

  if (!items || items.length === 0) {
    return exerciseDefinitions;
  }

  return items
    .map((item) => {
      if (!isRecord(item)) {
        return null;
      }

      const id =
        normalizeExerciseType(item.id) ??
        normalizeExerciseType(item.exercise_type);

      if (!id) {
        return null;
      }

      const fallback =
        exerciseDefinitions.find((exercise) => exercise.id === id) ??
        exerciseDefinitions[0];
      const instruction = asString(item.instruction, '');
      const warningNotes = asString(item.warning_notes, '');

      return {
        id,
        title: asString(item.title, fallback.title),
        description: asString(item.description, fallback.description),
        target_reps: asNumber(item.target_reps, fallback.target_reps),
        estimated_duration_minutes: normalizeDurationMinutes(
          item.estimated_duration_minutes ?? item.estimated_duration,
          fallback.estimated_duration_minutes,
        ),
        primary_sensor: normalizeSensorSource(
          item.primary_sensor ?? item.sensor ?? fallback.primary_sensor,
        ),
        instructions: instruction ? [instruction] : fallback.instructions,
        warning_notes: warningNotes ? [warningNotes] : fallback.warning_notes,
        image_src: asString(item.image_src, fallback.image_src),
      };
    })
    .filter((item): item is ExerciseDefinition => item !== null);
}

function normalizePatient(payload: unknown): Patient {
  if (!isRecord(payload)) {
    return mockDashboardSummary.patient;
  }

  return {
    patient_id: asString(payload.patient_id, mockDashboardSummary.patient.patient_id),
    name: asString(payload.name, mockDashboardSummary.patient.name),
  };
}

function normalizeSensorRecordsCount(payload: unknown): SensorRecordsCount {
  if (!isRecord(payload)) {
    return {
      imu_records: 1,
      finger_extension_records: 1,
      grip_records: 0,
      posture_records: 1,
      total_records: 3,
    };
  }

  const imuRecords = asNumber(payload.imu_records, 0);
  const fingerExtensionRecords = asNumber(payload.finger_extension_records, 0);
  const gripRecords = asNumber(payload.grip_records, 0);
  const postureRecords = asNumber(payload.posture_records, 0);

  return {
    imu_records: imuRecords,
    finger_extension_records: fingerExtensionRecords,
    grip_records: gripRecords,
    posture_records: postureRecords,
    total_records: asNumber(
      payload.total_records,
      imuRecords + fingerExtensionRecords + gripRecords + postureRecords,
    ),
  };
}

function normalizeLiveSensorState(value: unknown): LiveSensorState {
  if (
    value === 'online' ||
    value === 'live' ||
    value === 'waiting' ||
    value === 'stale' ||
    value === 'offline'
  ) {
    return value;
  }

  return 'waiting';
}

function normalizeLiveSensorStatusItem(
  payload: unknown,
): LiveSensorStatus['imu'] {
  if (!isRecord(payload)) {
    return {
      state: 'waiting',
      last_received_at_ms: null,
      latest_exercise_type: null,
    };
  }

  return {
    state: normalizeLiveSensorState(payload.state),
    last_received_at_ms: asNullableNumber(payload.last_received_at_ms),
    latest_exercise_type: normalizeExerciseType(payload.latest_exercise_type),
  };
}

function getMockLiveSensorStatus(patientId = 'P001'): LiveSensorStatus {
  return {
    patient_id: patientId,
    backend: {
      state: 'offline',
    },
    imu: {
      state: 'waiting',
      last_received_at_ms: null,
      latest_exercise_type: null,
    },
    finger_extension: {
      state: 'waiting',
      last_received_at_ms: null,
      latest_exercise_type: null,
    },
    ai_camera: {
      state: 'waiting',
      last_received_at_ms: null,
      latest_exercise_type: null,
    },
  };
}

function normalizeLiveSensorStatus(
  payload: unknown,
  patientId = 'P001',
): LiveSensorStatus {
  if (!isRecord(payload)) {
    return getMockLiveSensorStatus(patientId);
  }

  const backend = isRecord(payload.backend) ? payload.backend : {};
  const backendState = normalizeLiveSensorState(backend.state);

  return {
    patient_id: asString(payload.patient_id, patientId),
    backend: {
      state: backendState === 'online' ? 'online' : 'offline',
    },
    imu: normalizeLiveSensorStatusItem(payload.imu),
    finger_extension: normalizeLiveSensorStatusItem(payload.finger_extension),
    ai_camera: normalizeLiveSensorStatusItem(payload.ai_camera),
  };
}

function normalizeBackendExerciseSession(
  payload: unknown,
): BackendExerciseSession | null {
  if (!isRecord(payload)) {
    return null;
  }

  const exerciseType = normalizeExerciseType(payload.exercise_type);

  if (!exerciseType) {
    return null;
  }

  return {
    session_id: asString(payload.session_id, ''),
    patient_id: asString(payload.patient_id, 'P001'),
    exercise_type: exerciseType,
    status: payload.status === 'completed' ? 'completed' : 'running',
    started_at_ms: asNumber(payload.started_at_ms, 0),
    ended_at_ms:
      typeof payload.ended_at_ms === 'number' ? payload.ended_at_ms : undefined,
    duration_seconds:
      typeof payload.duration_seconds === 'number'
        ? payload.duration_seconds
        : undefined,
  };
}

function normalizeCurrentBackendSession(
  payload: unknown,
  patientId = 'P001',
): CurrentBackendSessionResponse {
  if (!isRecord(payload)) {
    return {
      patient_id: patientId,
      status: 'empty',
      session: null,
    };
  }

  const session = normalizeBackendExerciseSession(payload.session);

  return {
    patient_id: asString(payload.patient_id, patientId),
    status: session ? 'running' : 'empty',
    session,
  };
}

function normalizeBackendSessionResult(payload: unknown): BackendSessionResult {
  if (!isRecord(payload)) {
    throw new Error('Session result response is invalid.');
  }

  return {
    session_id: asString(payload.session_id, ''),
    patient_id: asString(payload.patient_id, 'P001'),
    exercise_type: normalizeExerciseType(payload.exercise_type) ?? 'elbow_flexion',
    status: 'completed',
    started_at_ms: asNumber(payload.started_at_ms, 0),
    ended_at_ms: asNumber(payload.ended_at_ms, 0),
    duration_seconds: asNumber(payload.duration_seconds, 0),
    valid_repetition: asNumber(payload.valid_repetition, 0),
    total_repetition: asNumber(payload.total_repetition, 0),
    average_rom: asNullableNumber(payload.average_rom),
    grip_strength_indicator: asNullableNumber(payload.grip_strength_indicator),
    extension_force_indicator: asNullableNumber(payload.extension_force_indicator),
    movement_quality_score: asNullableNumber(payload.movement_quality_score),
    posture_warning:
      typeof payload.posture_warning === 'string'
        ? payload.posture_warning
        : null,
    feedback: asString(payload.feedback, ''),
    data_sources: normalizeDataSources(payload.data_sources) ?? {},
    score_breakdown: normalizeScoreBreakdown(payload.score_breakdown),
    result_confidence: normalizeResultConfidence(payload.result_confidence) ?? 'low',
  };
}

function normalizeStopBackendSessionResponse(
  payload: unknown,
): StopBackendSessionResponse {
  if (!isRecord(payload)) {
    throw new Error('Stop session response is invalid.');
  }

  const session =
    normalizeBackendExerciseSession(payload.session) ??
    normalizeBackendExerciseSession(payload);

  if (!session) {
    throw new Error('Stop session response does not include a valid session.');
  }

  return {
    session_id: session.session_id,
    patient_id: session.patient_id,
    exercise_type: session.exercise_type,
    status: 'completed',
    started_at_ms: session.started_at_ms,
    ended_at_ms: session.ended_at_ms,
    duration_seconds: session.duration_seconds,
    session,
    result: isRecord(payload.result)
      ? normalizeBackendSessionResult(payload.result)
      : null,
  };
}

function normalizeSessionLiveData(
  payload: unknown,
  patientId: string,
  exerciseType: ExerciseType,
): SessionLiveData {
  const pendingData: SessionLiveData = {
    patient_id: patientId,
    exercise_type: exerciseType,
    imu: {
      source_state: 'pending',
      current_reps: 0,
      average_rom: null,
      motion_status: 'WAITING',
      last_received_at_ms: null,
    },
    finger_extension: {
      source_state: 'pending',
      current_reps: 0,
      extension_percent: null,
      extension_status: 'WAITING',
      extension_force_indicator: null,
      last_received_at_ms: null,
    },
  };

  if (!isRecord(payload)) {
    return pendingData;
  }

  const imu = isRecord(payload.imu) ? payload.imu : {};
  const sourceState = normalizeFusionSourceState(imu.source_state);
  const fingerExtension = isRecord(payload.finger_extension)
    ? payload.finger_extension
    : {};
  const fingerExtensionSourceState = normalizeFusionSourceState(
    fingerExtension.source_state,
  );

  return {
    patient_id: asString(payload.patient_id, patientId),
    exercise_type: normalizeExerciseType(payload.exercise_type) ?? exerciseType,
    imu: {
      source_state:
        sourceState === 'live' || sourceState === 'missing'
          ? sourceState
          : 'pending',
      current_reps: asNumber(imu.current_reps, 0),
      average_rom: asNullableNumber(imu.average_rom),
      motion_status: normalizeMotionStatus(imu.motion_status),
      last_received_at_ms: asNullableNumber(imu.last_received_at_ms),
    },
    finger_extension: {
      source_state:
        fingerExtensionSourceState === 'live' ||
        fingerExtensionSourceState === 'missing'
          ? fingerExtensionSourceState
          : 'pending',
      current_reps: asNumber(fingerExtension.current_reps, 0),
      extension_percent: asNullableNumber(fingerExtension.extension_percent),
      extension_status: asString(
        fingerExtension.extension_status,
        'WAITING',
      ),
      extension_force_indicator: asNullableNumber(
        fingerExtension.extension_force_indicator,
      ),
      last_received_at_ms: asNullableNumber(
        fingerExtension.last_received_at_ms,
      ),
    },
  };
}

function normalizeSessionState(result: ExerciseResult): SessionState {
  return {
    ...mockDashboardSummary.session_state,
    patient_id: result.patient_id,
    exercise_type: result.exercise_type,
    current_rep: result.valid_repetition,
    target_reps: result.total_repetition,
  };
}

function normalizePostureWarning(result: ExerciseResult): PostureData {
  return {
    ...mockDashboardSummary.posture_warning,
    patient_id: result.patient_id,
    exercise_type: result.exercise_type,
    shoulder_raise_detected:
      result.posture_warning?.toLowerCase().includes('shoulder') ?? false,
    body_tilt_detected:
      result.posture_warning?.toLowerCase().includes('tilt') ?? false,
  };
}

function normalizeDashboardSummary(payload: unknown): DashboardSummary {
  if (!isRecord(payload)) {
    return withRuntimeMockMode(mockDashboardSummary);
  }

  const latestResult = normalizeExerciseResult(
    payload.latest_exercise_result ?? payload.latest_result,
  );
  const mode = asString(payload.mode, 'backend');
  const note = asString(
    payload.note,
    'Frontend is configured to call the ReMotion backend API.',
  );

  return {
    patient: normalizePatient(payload.patient),
    device_status: normalizeDeviceStatus(payload.device_status),
    latest_exercise_result: latestResult,
    weekly_progress: mockPatientProgress,
    session_state: normalizeSessionState(latestResult),
    posture_warning: normalizePostureWarning(latestResult),
    backend_mock_mode: {
      use_mock_data: false,
      api_base_url: CONFIGURED_API_BASE_URL,
      mode: mode === 'mock' ? 'mock' : 'api',
      message: note,
    },
  };
}

function makeQuery(params: Record<string, string | undefined>): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      searchParams.set(key, value);
    }
  });

  const query = searchParams.toString();

  return query ? `?${query}` : '';
}

function normalizeTrend(
  weeklyProgress: unknown,
  field: string,
  fallback: Array<{label: string; value: number}>,
): Array<{label: string; value: number}> {
  if (!Array.isArray(weeklyProgress)) {
    return fallback;
  }

  const points = weeklyProgress
    .map((point) => {
      if (!isRecord(point)) {
        return null;
      }

      const label = asString(point.day ?? point.label, '');
      const value = point[field];

      if (!label || typeof value !== 'number') {
        return null;
      }

      return {label, value};
    })
    .filter((point): point is {label: string; value: number} => point !== null);

  return points.length > 0 ? points : fallback;
}

function normalizeSessionTrend(
  weeklyProgress: unknown,
): Array<{label: string; completed: number}> {
  if (!Array.isArray(weeklyProgress)) {
    return mockPatientProgress.session_trend;
  }

  const points = weeklyProgress
    .map((point) => {
      if (!isRecord(point)) {
        return null;
      }

      const label = asString(point.day ?? point.label, '');
      const completed = asNumber(point.adherence ?? point.completed, 0);

      if (!label) {
        return null;
      }

      return {label, completed};
    })
    .filter(
      (point): point is {label: string; completed: number} => point !== null,
    );

  return points.length > 0 ? points : mockPatientProgress.session_trend;
}

function normalizePatientProgress(payload: unknown): PatientProgress {
  if (!isRecord(payload)) {
    return mockPatientProgress;
  }

  if (
    Array.isArray(payload.range_of_motion_trend) &&
    Array.isArray(payload.extension_force_trend) &&
    Array.isArray(payload.movement_quality_trend)
  ) {
    return payload as unknown as PatientProgress;
  }

  const summary = isRecord(payload.summary) ? payload.summary : {};
  const weeklyProgress = payload.weekly_progress;
  const latestResult = normalizeExerciseResult(payload.latest_result);
  const sessionTrend = normalizeSessionTrend(weeklyProgress);
  const sessionsCompleted = sessionTrend.reduce(
    (total, point) => total + point.completed,
    0,
  );
  const sessionsTarget = sessionTrend.length || mockPatientProgress.sessions_target;

  return {
    patient_id: asString(payload.patient_id, mockPatientProgress.patient_id),
    patient_name: mockPatientProgress.patient_name,
    period_start: mockPatientProgress.period_start,
    period_end: mockPatientProgress.period_end,
    sessions_completed: sessionsCompleted,
    sessions_target: sessionsTarget,
    adherence_percent: asNumber(
      summary.adherence_percent,
      Math.round((sessionsCompleted / Math.max(sessionsTarget, 1)) * 100),
    ),
    average_accuracy_percent: asNumber(
      latestResult.movement_quality_score,
      mockPatientProgress.average_accuracy_percent,
    ),
    average_rom: asNumber(summary.average_rom, latestResult.average_rom),
    average_movement_quality_score: asNumber(
      summary.average_movement_quality,
      latestResult.movement_quality_score,
    ),
    extension_force_indicator: asNullableNumber(
      summary.average_extension_force ?? latestResult.extension_force_indicator ?? latestResult.grip_strength_indicator,
    ),
    grip_strength_indicator: asNullableNumber(
      summary.average_grip_strength ?? latestResult.grip_strength_indicator,
    ),
    session_trend: sessionTrend,
    range_of_motion_trend: normalizeTrend(
      weeklyProgress,
      'rom',
      mockPatientProgress.range_of_motion_trend,
    ),
    extension_force_trend: normalizeTrend(
      weeklyProgress,
      'extension_force_indicator',
      mockPatientProgress.extension_force_trend,
    ),
    grip_strength_trend: normalizeTrend(
      weeklyProgress,
      'grip_strength',
      mockPatientProgress.grip_strength_trend ?? [],
    ),
    movement_quality_trend: normalizeTrend(
      weeklyProgress,
      'movement_quality',
      mockPatientProgress.movement_quality_trend,
    ),
  };
}

async function requestJson<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`ReMotion API request failed: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();

  return (text ? JSON.parse(text) : undefined) as T;
}

export const remotionApi = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    if (USE_MOCK_DATA) {
      return withRuntimeMockMode(mockDashboardSummary);
    }

    const response = await requestJson<unknown>(
      '/api/dashboard-summary?patient_id=P001',
    );

    return normalizeDashboardSummary(response);
  },

  async getExercises(): Promise<ExerciseDefinition[]> {
    if (USE_MOCK_DATA) {
      return exerciseDefinitions;
    }

    const response = await requestJson<unknown>('/api/exercises');

    return normalizeExercises(response);
  },

  async getExerciseResult(
    patientId = 'P001',
    exerciseType?: ExerciseType,
  ): Promise<ExerciseResult> {
    if (USE_MOCK_DATA) {
      return {
        ...mockLatestExerciseResult,
        patient_id: patientId,
        exercise_type: exerciseType ?? mockLatestExerciseResult.exercise_type,
      };
    }

    const response = await requestJson<unknown>(
      `/api/exercise-result${makeQuery({
        patient_id: patientId,
        exercise_type: exerciseType,
      })}`,
    );

    return normalizeExerciseResult(response);
  },

  async getPatientProgress(): Promise<PatientProgress> {
    if (USE_MOCK_DATA) {
      return mockPatientProgress;
    }

    const response = await requestJson<unknown>(
      '/api/patient-progress?patient_id=P001',
    );

    return normalizePatientProgress(response);
  },

  async getDeviceStatus(): Promise<DeviceStatus[]> {
    if (USE_MOCK_DATA) {
      return mockDeviceStatuses;
    }

    const response = await requestJson<unknown>('/api/device-status');

    return normalizeDeviceStatus(response);
  },

  async getSensorRecordsCount(): Promise<SensorRecordsCount> {
    if (USE_MOCK_DATA) {
      return normalizeSensorRecordsCount(null);
    }

    const response = await requestJson<unknown>('/api/sensor-records-count');

    return normalizeSensorRecordsCount(response);
  },

  async getLiveSensorStatus(patientId = 'P001'): Promise<LiveSensorStatus> {
    if (USE_MOCK_DATA) {
      return getMockLiveSensorStatus(patientId);
    }

    const response = await requestJson<unknown>(
      `/api/live-sensor-status${makeQuery({patient_id: patientId})}`,
    );

    return normalizeLiveSensorStatus(response, patientId);
  },

  async startBackendSession(
    patientId: string,
    exerciseType: ExerciseType,
  ): Promise<BackendExerciseSession> {
    if (USE_MOCK_DATA) {
      return {
        session_id: `mock-session-${Date.now()}`,
        patient_id: patientId,
        exercise_type: exerciseType,
        status: 'running',
        started_at_ms: Date.now(),
      };
    }

    const response = await requestJson<unknown>('/api/session/start', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        exercise_type: exerciseType,
      }),
    });
    const session = normalizeBackendExerciseSession(response);

    if (!session) {
      throw new Error('Start session response is invalid.');
    }

    return session;
  },

  async getCurrentBackendSession(
    patientId = 'P001',
  ): Promise<CurrentBackendSessionResponse> {
    if (USE_MOCK_DATA) {
      return {
        patient_id: patientId,
        status: 'empty',
        session: null,
      };
    }

    const response = await requestJson<unknown>(
      `/api/session/current${makeQuery({patient_id: patientId})}`,
    );

    return normalizeCurrentBackendSession(response, patientId);
  },

  async stopBackendSession(
    patientId: string,
    sessionId: string,
  ): Promise<StopBackendSessionResponse> {
    if (USE_MOCK_DATA) {
      const now = Date.now();

      return {
        session_id: sessionId,
        patient_id: patientId,
        exercise_type: mockLatestExerciseResult.exercise_type,
        status: 'completed',
        started_at_ms: now,
        ended_at_ms: now,
        duration_seconds: 0,
        session: {
          session_id: sessionId,
          patient_id: patientId,
          exercise_type: mockLatestExerciseResult.exercise_type,
          status: 'completed',
          started_at_ms: now,
          ended_at_ms: now,
          duration_seconds: 0,
        },
        result: null,
      };
    }

    const response = await requestJson<unknown>('/api/session/stop', {
      method: 'POST',
      body: JSON.stringify({
        patient_id: patientId,
        session_id: sessionId,
      }),
    });

    return normalizeStopBackendSessionResponse(response);
  },

  async getBackendSessionResult(
    patientId = 'P001',
    sessionId?: string,
  ): Promise<BackendSessionResult> {
    if (USE_MOCK_DATA) {
      return {
        session_id: sessionId ?? 'mock-session-result',
        patient_id: patientId,
        exercise_type: mockLatestExerciseResult.exercise_type,
        status: 'completed',
        started_at_ms: Date.now(),
        ended_at_ms: Date.now(),
        duration_seconds: 0,
        valid_repetition: mockLatestExerciseResult.valid_repetition,
        total_repetition: mockLatestExerciseResult.total_repetition,
        average_rom: mockLatestExerciseResult.average_rom,
        grip_strength_indicator: mockLatestExerciseResult.grip_strength_indicator,
        extension_force_indicator:
          mockLatestExerciseResult.extension_force_indicator,
        movement_quality_score: mockLatestExerciseResult.movement_quality_score,
        posture_warning: mockLatestExerciseResult.posture_warning,
        feedback: mockLatestExerciseResult.feedback,
        data_sources: mockLatestExerciseResult.data_sources ?? {},
        score_breakdown: mockLatestExerciseResult.score_breakdown,
        result_confidence: mockLatestExerciseResult.result_confidence ?? 'medium',
      };
    }

    const response = await requestJson<unknown>(
      `/api/session-result${makeQuery({
        patient_id: patientId,
        session_id: sessionId,
      })}`,
    );

    return normalizeBackendSessionResult(response);
  },

  async getSessionLiveData(
    patientId = 'P001',
    exerciseType: ExerciseType,
    sessionStartedAtMs: number,
  ): Promise<SessionLiveData> {
    if (USE_MOCK_DATA) {
      return normalizeSessionLiveData(null, patientId, exerciseType);
    }

    const response = await requestJson<unknown>(
      `/api/session-live-data${makeQuery({
        patient_id: patientId,
        exercise_type: exerciseType,
        session_started_at_ms: String(sessionStartedAtMs),
      })}`,
    );

    return normalizeSessionLiveData(response, patientId, exerciseType);
  },

  async postImuData(payload: IMUData): Promise<void> {
    if (USE_MOCK_DATA) {
      return;
    }

    await requestJson('/api/imu-data', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async postFingerExtensionData(payload: FingerExtensionData): Promise<void> {
    if (USE_MOCK_DATA) {
      return;
    }

    await requestJson('/api/finger-extension-data', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async postPostureData(payload: PostureData): Promise<void> {
    if (USE_MOCK_DATA) {
      return;
    }

    await requestJson('/api/posture-data', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export function getExercises(): Promise<ExerciseDefinition[]> {
  return remotionApi.getExercises();
}
