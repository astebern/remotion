import {
  BrainCircuit,
  Dumbbell,
  Info,
  Pause,
  Play,
  Radio,
  Repeat,
  Square,
  Timer,
  Video,
  X,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import MetricCard from '../components/ui/MetricCard';
import {todaysExercise} from '../data/mockData';
import {
  useImuWebSocket,
  type ImuWebSocketStatus,
} from '../imu/useImuWebSocket';
import type {ImuExerciseType} from '../imu/imuTypes';
import {analyzeBrowserVideoFrame} from '../services/browserPoseService';
import {remotionApi} from '../services/remotionApi';
import type {
  BackendExerciseSession,
  BackendSessionResult,
  CurrentSessionResult,
  DashboardSummary,
  ExerciseDefinition,
  ExerciseResult,
  ExerciseType,
  FusionSourceState,
  PatientProfile,
  PostureData,
  ResultConfidence,
  SensorSource,
  SessionLiveData,
  SessionPostureSummary,
} from '../types/remotion';
import {
  formatDegrees,
  formatDuration,
  formatReps,
  getPostureSeverity,
} from '../utils/formatters';

interface SessionProps {
  activePatientProfile: PatientProfile;
  selectedExerciseId: ExerciseType;
  onClose?: () => void;
  onSessionComplete?: (result: CurrentSessionResult) => void;
  onViewResults?: () => void;
}

type LocalSessionStatus = 'idle' | 'running' | 'paused' | 'stopped';
type CoachingStatus =
  | 'Baik'
  | 'Perlu diperhatikan'
  | 'Atur kamera'
  | 'Menunggu AI Kamera';

interface PostureEventCounts {
  acceptable_count: number;
  shoulder_compensation_count: number;
  body_tilt_count: number;
  unclear_frame_count: number;
  combined_issue_count: number;
  total_ai_frames: number;
}

interface CoachingState {
  status: CoachingStatus;
  message: string;
  className: string;
}

const initialPostureEventCounts: PostureEventCounts = {
  acceptable_count: 0,
  shoulder_compensation_count: 0,
  body_tilt_count: 0,
  unclear_frame_count: 0,
  combined_issue_count: 0,
  total_ai_frames: 0,
};

function translatePostureWarning(warning: string | null | undefined): string {
  switch (warning) {
    case 'Posture acceptable':
      return 'Postur sudah baik';
    case 'No posture data available':
      return 'Data postur belum tersedia';
    case 'Camera frame is unclear':
      return 'Tampilan kamera belum jelas';
    case 'Shoulder compensation detected':
      return 'Bahu ikut terangkat';
    case 'Body tilt detected':
      return 'Badan miring terdeteksi';
    case 'Shoulder compensation and body tilt detected':
      return 'Bahu ikut terangkat dan badan miring';
    default:
      return warning || 'Belum ada catatan peringatan postur';
  }
}

function getPostureState(warning: string | null | undefined) {
  const text = translatePostureWarning(warning);
  const severity = getPostureSeverity(warning);
  const isWarning = severity === 'warning' || severity === 'high';
  let title = 'Status Pemantauan';
  if (isWarning) title = 'Peringatan Postur';
  if (severity === 'positive') title = 'Postur Baik';
  return {title, text, isWarning};
}

function formatRefreshTime(value: Date | null): string {
  if (!value) {
    return 'Belum diperbarui';
  }

  return value.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatImuDebugValue(
  value: number | null | undefined,
  digits = 3,
): string {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toFixed(digits)
    : 'Belum ada';
}

const imuWebSocketStatusLabels: Record<ImuWebSocketStatus, string> = {
  idle: 'Belum terhubung',
  connecting: 'Menghubungkan',
  connected: 'Terhubung',
  disconnected: 'Terputus',
  error: 'Error koneksi',
};

const imuExerciseValidationStatus: Array<{
  exerciseType: ImuExerciseType;
  label: string;
  status: string;
}> = [
  {
    exerciseType: 'elbow_flexion',
    label: 'Elbow Flexion',
    status: 'siap diuji hardware',
  },
  {
    exerciseType: 'front_arm_raise',
    label: 'Front Arm Raise',
    status: 'konfigurasi tersedia, tuning threshold pending',
  },
  {
    exerciseType: 'side_arm_raise',
    label: 'Side Arm Raise',
    status: 'konfigurasi tersedia, tuning threshold pending',
  },
  {
    exerciseType: 'circular_motion',
    label: 'Circular Motion',
    status: 'konfigurasi tersedia, tuning threshold pending',
  },
];

const fusionSourceLabels: Record<FusionSourceState, string> = {
  live: 'Langsung',
  baseline: 'Data dasar',
  demo: 'Demo',
  pending: 'Menunggu',
  missing: 'Tidak ada',
  not_relevant: 'Tidak relevan',
};

function formatFusionSourceState(value: FusionSourceState | undefined): string {
  return value ? fusionSourceLabels[value] : 'Menunggu';
}

const resultConfidenceLabels: Record<ResultConfidence, string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

function formatResultConfidence(value: ResultConfidence | undefined): string {
  return value ? resultConfidenceLabels[value] : 'Menunggu';
}

const sensorModeLabels: Record<SensorSource, string> = {
  imu: 'IMU',
  camera: 'AI Kamera',
  finger_extension: 'Flex sensor',
};

function formatSensorMode(value: SensorSource): string {
  return sensorModeLabels[value];
}

const sessionStatusLabels: Record<LocalSessionStatus, string> = {
  idle: 'Siap',
  running: 'Berjalan',
  paused: 'Dijeda',
  stopped: 'Selesai',
};

function getSensorWaitingMessage(exerciseType: ExerciseType): string {
  if (exerciseType === 'finger_extension') {
    return 'Menunggu data flex sensor untuk repetisi jari dan indikator ekstensi.';
  }

  return 'Menunggu data sensor IMU untuk repetisi dan ROM.';
}

const indonesianExerciseInstructions: Partial<Record<ExerciseType, string[]>> =
  {
    elbow_flexion: [
      'Mulai dengan lengan rileks di sisi tubuh.',
      'Tekuk siku ke arah bahu dengan gerakan halus.',
      'Turunkan lengan bawah perlahan dengan kontrol yang sama.',
    ],
    front_arm_raise: [
      'Duduk atau berdiri tegak dengan lengan di sisi tubuh.',
      'Angkat lengan ke depan secara perlahan.',
      'Kembalikan ke posisi awal tanpa menjatuhkan lengan.',
    ],
    side_arm_raise: [
      'Mulai dengan lengan rileks di sisi tubuh.',
      'Angkat lengan ke samping secara perlahan.',
      'Turunkan lengan dengan lembut dan terkontrol.',
    ],
    circular_motion: [
      'Posisikan lengan ke depan dengan nyaman.',
      'Buat lingkaran kecil dengan tangan.',
      'Balik arah setelah setiap set.',
    ],
    finger_extension: [
      'Letakkan tangan dalam posisi rileks.',
      'Luruskan jari perlahan sampai flex sensor membaca ekstensi maksimal.',
      'Lepaskan perlahan sampai tangan kembali rileks.',
    ],
  };

function getIndonesianInstructions(
  exerciseType: ExerciseType,
  fallbackInstructions: string[],
): string[] {
  return indonesianExerciseInstructions[exerciseType] ?? fallbackInstructions;
}

function isFingerExtensionExercise(exerciseType: ExerciseType): boolean {
  return exerciseType === 'finger_extension';
}

function isImuBasedExercise(exerciseType: ExerciseType): boolean {
  return (
    exerciseType === 'elbow_flexion' ||
    exerciseType === 'front_arm_raise' ||
    exerciseType === 'side_arm_raise' ||
    exerciseType === 'circular_motion'
  );
}

function toImuExerciseType(exerciseType: ExerciseType): ImuExerciseType {
  switch (exerciseType) {
    case 'elbow_flexion':
    case 'front_arm_raise':
    case 'side_arm_raise':
    case 'circular_motion':
      return exerciseType;
    case 'finger_extension':
    default:
      return 'elbow_flexion';
  }
}

function formatMotionStatus(status: SessionLiveData['imu']['motion_status']): string {
  switch (status) {
    case 'IDLE':
      return 'Diam';
    case 'BASELINE':
      return 'Baseline';
    case 'MOVING':
      return 'Bergerak';
    case 'LARGE MOVE':
      return 'Gerakan besar';
    case 'CIRCULAR':
      return 'Melingkar';
    case 'HOLDING':
      return 'Menahan';
    case 'WAITING':
      return 'Menunggu';
    case 'UNKNOWN':
    default:
      return 'Belum diketahui';
  }
}

function formatExtensionStatus(status: string | undefined): string {
  switch (status) {
    case 'IDLE':
      return 'Diam';
    case 'EXTENDING':
      return 'Ekstensi';
    case 'RELEASING':
      return 'Melepas';
    case 'HOLDING':
      return 'Menahan';
    case 'WAITING':
      return 'Menunggu';
    default:
      return status || 'Belum diketahui';
  }
}

function getAiCoachingState(
  warning: string | null | undefined,
  hasCurrentPostureUpdate: boolean,
): CoachingState {
  if (!hasCurrentPostureUpdate) {
    return {
      status: 'Menunggu AI Kamera',
      message:
        'Aktifkan AI Kamera dan mulai sesi untuk menerima arahan postur.',
      className: 'bg-surface-container-lowest text-on-surface',
    };
  }

  const warningText = warning?.toLowerCase() ?? '';

  if (warningText.includes('camera') || warningText.includes('unclear')) {
    return {
      status: 'Atur kamera',
      message:
        'Atur posisi kamera agar bahu dan tubuh bagian atas terlihat jelas.',
      className: 'bg-error-container text-on-error-container',
    };
  }

  if (warningText.includes('body tilt')) {
    return {
      status: 'Perlu diperhatikan',
      message: warningText.includes('shoulder')
        ? 'Jaga badan tetap tegak dulu, lalu rilekskan bahu.'
        : 'Jaga badan tetap tegak. Hindari miring ke satu sisi.',
      className: 'bg-secondary-container text-on-secondary-container',
    };
  }

  if (warningText.includes('shoulder')) {
    return {
      status: 'Perlu diperhatikan',
      message: 'Rilekskan bahu. Coba lakukan gerakan lebih perlahan.',
      className: 'bg-secondary-container text-on-secondary-container',
    };
  }

  if (warningText.includes('acceptable')) {
    return {
      status: 'Baik',
      message:
        'Postur sudah baik. Pertahankan gerakan perlahan dan terkontrol.',
      className: 'bg-tertiary-container text-on-tertiary-container',
    };
  }

  return {
    status: 'Menunggu AI Kamera',
    message: 'Menunggu pembacaan postur berikutnya dari AI Kamera.',
    className: 'bg-surface-container-lowest text-on-surface',
  };
}

function updatePostureEventCounts(
  counts: PostureEventCounts,
  payload: PostureData,
): PostureEventCounts {
  const nextCounts = {
    ...counts,
    total_ai_frames: counts.total_ai_frames + 1,
  };

  if (!payload.valid_camera_frame) {
    return {
      ...nextCounts,
      unclear_frame_count: nextCounts.unclear_frame_count + 1,
    };
  }

  if (!payload.shoulder_raise_detected && !payload.body_tilt_detected) {
    return {
      ...nextCounts,
      acceptable_count: nextCounts.acceptable_count + 1,
    };
  }

  return {
    ...nextCounts,
    combined_issue_count:
      nextCounts.combined_issue_count +
      (payload.shoulder_raise_detected && payload.body_tilt_detected ? 1 : 0),
    shoulder_compensation_count:
      nextCounts.shoulder_compensation_count +
      (payload.shoulder_raise_detected ? 1 : 0),
    body_tilt_count:
      nextCounts.body_tilt_count + (payload.body_tilt_detected ? 1 : 0),
  };
}

function buildPostureSummary(
  counts: PostureEventCounts,
): SessionPostureSummary {
  const postureQualityPercent =
    counts.total_ai_frames > 0
      ? Math.round((counts.acceptable_count / counts.total_ai_frames) * 100)
      : 0;
  const validFrameCount = Math.max(
    counts.total_ai_frames - counts.unclear_frame_count,
    0,
  );
  const cameraReliabilityPercent =
    counts.total_ai_frames > 0
      ? Math.round((validFrameCount / counts.total_ai_frames) * 100)
      : 0;
  const unclearFrameRatio =
    counts.total_ai_frames > 0
      ? counts.unclear_frame_count / counts.total_ai_frames
      : 0;
  const acceptableRatio =
    counts.total_ai_frames > 0
      ? counts.acceptable_count / counts.total_ai_frames
      : 0;
  const bodyTiltRatio =
    counts.total_ai_frames > 0
      ? counts.body_tilt_count / counts.total_ai_frames
      : 0;
  const shoulderRatio =
    counts.total_ai_frames > 0
      ? counts.shoulder_compensation_count / counts.total_ai_frames
      : 0;
  let dominantPostureIssue = 'Menunggu AI Kamera';
  let postureConsistencyLevel = 'Menunggu AI Kamera';
  let mainPatientAdvice =
    'Mulai pemantauan AI Kamera untuk mendapatkan arahan postur.';

  let mainPostureNote = 'Belum ada gambar postur AI yang dianalisis.';

  if (counts.total_ai_frames > 0) {
    if (unclearFrameRatio >= 0.3) {
      dominantPostureIssue = 'Pengaturan kamera perlu diperbaiki';
      postureConsistencyLevel = 'Atur kamera';
      mainPatientAdvice =
        'Kamera beberapa kali belum melihat tubuh dengan jelas. Atur kamera agar bahu dan tubuh bagian atas terlihat.';
      mainPostureNote = 'Tampilan kamera beberapa kali belum jelas.';
    } else if (
      bodyTiltRatio >= 0.2 &&
      counts.body_tilt_count >= counts.shoulder_compensation_count
    ) {
      dominantPostureIssue = 'Posisi badan perlu diperhatikan';
      postureConsistencyLevel = 'Perlu diperhatikan';
      mainPatientAdvice =
        'Badan beberapa kali miring saat latihan. Fokus menjaga badan tetap tegak sebelum menambah jangkauan gerakan.';
      mainPostureNote = 'Badan miring muncul beberapa kali.';
    } else if (shoulderRatio >= 0.2) {
      dominantPostureIssue = 'Bahu ikut terangkat';
      postureConsistencyLevel = 'Perlu diperhatikan';
      mainPatientAdvice =
        'Bahu beberapa kali ikut terangkat saat latihan. Coba rilekskan bahu dan lakukan gerakan lebih perlahan.';
      mainPostureNote = 'Bahu ikut terangkat beberapa kali.';
    } else if (acceptableRatio >= 0.7) {
      dominantPostureIssue = 'Kontrol postur baik';
      postureConsistencyLevel = 'Baik';
      mainPatientAdvice =
        'Postur Anda cukup stabil hari ini. Pertahankan gerakan perlahan dan postur ini.';
      mainPostureNote =
        'Postur tetap baik selama pemantauan AI Kamera.';
    } else if (
      counts.shoulder_compensation_count > 0 &&
      counts.body_tilt_count > 0
    ) {
      dominantPostureIssue = 'Postur campuran perlu diperhatikan';
      postureConsistencyLevel = 'Perlu diperhatikan';
      mainPatientAdvice =
        'Coba satu perbaikan dulu: jaga badan tetap tegak, lalu rilekskan bahu.';
      mainPostureNote =
        'Bahu ikut terangkat dan badan miring muncul selama pemantauan.';
    } else {
      dominantPostureIssue = 'Postur campuran perlu diperhatikan';
      postureConsistencyLevel = 'Perlu diperhatikan';
      mainPatientAdvice =
        'Umpan balik postur hari ini masih campuran. Bergerak perlahan, jaga badan tetap tegak, dan rilekskan bahu.';
      mainPostureNote =
        'Umpan balik postur masih campuran selama pemantauan AI Kamera.';
    }
  }

  return {
    ...counts,
    posture_quality_percent: postureQualityPercent,
    camera_reliability_percent: cameraReliabilityPercent,
    dominant_posture_issue: dominantPostureIssue,
    posture_consistency_level: postureConsistencyLevel,
    main_patient_advice: mainPatientAdvice,
    main_posture_note: mainPostureNote,
  };
}

function waitForVideoData(videoElement: HTMLVideoElement): Promise<void> {
  if (videoElement.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error('Pratinjau kamera belum siap. Coba ulangi lagi.'));
    }, 5000);

    function cleanup() {
      window.clearTimeout(timeoutId);
      videoElement.removeEventListener('loadeddata', handleLoadedData);
      videoElement.removeEventListener('error', handleError);
    }

    function handleLoadedData() {
      cleanup();
      resolve();
    }

    function handleError() {
      cleanup();
      reject(new Error('Pratinjau kamera tidak dapat memuat video.'));
    }

    videoElement.addEventListener('loadeddata', handleLoadedData, {once: true});
    videoElement.addEventListener('error', handleError, {once: true});
  });
}

function backendSessionResultToCurrentSessionResult(
  result: BackendSessionResult,
  postureSummary?: SessionPostureSummary,
): CurrentSessionResult {
  return {
    session_id: result.session_id,
    patient_id: result.patient_id,
    exercise_type: result.exercise_type,
    status: result.status,
    started_at_ms: result.started_at_ms,
    ended_at_ms: result.ended_at_ms,
    duration_seconds: result.duration_seconds,
    valid_repetition: result.valid_repetition,
    total_repetition: result.total_repetition,
    average_rom: result.average_rom,
    grip_strength_indicator: result.grip_strength_indicator,
    extension_percent: null,
    extension_force_indicator: result.extension_force_indicator,
    movement_quality_score: result.movement_quality_score,
    posture_warning: result.posture_warning,
    feedback: result.feedback,
    data_sources: result.data_sources,
    score_breakdown: result.score_breakdown,
    result_confidence: result.result_confidence,
    posture_summary: postureSummary,
    completed_at_ms: result.ended_at_ms,
    is_backend_session_result: true,
  };
}

export default function Session({
  activePatientProfile,
  selectedExerciseId,
  onClose,
  onSessionComplete,
  onViewResults,
}: SessionProps) {
  const [exercise, setExercise] = useState<ExerciseDefinition | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [liveResult, setLiveResult] = useState<ExerciseResult | null>(null);
  const [liveSessionData, setLiveSessionData] =
    useState<SessionLiveData | null>(null);
  const [sessionStatus, setSessionStatus] =
    useState<LocalSessionStatus>('idle');
  const [localElapsedSeconds, setLocalElapsedSeconds] = useState(0);
  const [sessionStartedAtMs, setSessionStartedAtMs] = useState<number | null>(
    null,
  );
  const [backendSession, setBackendSession] =
    useState<BackendExerciseSession | null>(null);
  const [sessionLifecycleMessage, setSessionLifecycleMessage] =
    useState<string | null>(null);
  const [isSessionRequestPending, setIsSessionRequestPending] = useState(false);
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [browserAiMessage, setBrowserAiMessage] = useState<string | null>(null);
  const [isPreparingAiWebcam, setIsPreparingAiWebcam] = useState(false);
  const [postureEventCounts, setPostureEventCounts] =
    useState<PostureEventCounts>(initialPostureEventCounts);
  const [lastBrowserPayloadAt, setLastBrowserPayloadAt] =
    useState<Date | null>(null);
  const [lastPostureRefreshAt, setLastPostureRefreshAt] =
    useState<Date | null>(null);
  const [livePostureMessage, setLivePostureMessage] =
    useState<string | null>(null);
  const [imuSimulationMessage, setImuSimulationMessage] =
    useState<string | null>(null);
  const [isSendingImuSimulation, setIsSendingImuSimulation] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [esp32Ip, setEsp32Ip] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isPostingPostureRef = useRef(false);
  const isSelectedExerciseImuBased = isImuBasedExercise(selectedExerciseId);
  const activeSessionPatientId =
    summary?.patient.patient_id ?? activePatientProfile.patient_id;
  const imuWebSocket = useImuWebSocket({
    esp32Ip,
    patientId: activeSessionPatientId,
    exerciseType: toImuExerciseType(selectedExerciseId),
    shouldPostToBackend:
      isSelectedExerciseImuBased &&
      sessionStatus === 'running' &&
      backendSession?.status === 'running',
    onBackendPayload: remotionApi.postImuData,
  });

  useEffect(() => {
    let isMounted = true;

    async function loadSessionData() {
      try {
        if (isMounted) {
          setIsLoading(true);
          setErrorMessage(null);
        }

        const [exerciseCatalog, dashboardSummary] = await Promise.all([
          remotionApi.getExercises(),
          remotionApi.getDashboardSummary(
            activePatientProfile.patient_id,
            activePatientProfile.name,
          ),
        ]);
        const selectedExercise =
          exerciseCatalog.find((item) => item.id === selectedExerciseId) ??
          exerciseCatalog[0] ??
          todaysExercise;
        let selectedResult = dashboardSummary.latest_exercise_result;
        let resultRefreshAt: Date | null = null;

        try {
          selectedResult = await remotionApi.getExerciseResult(
            dashboardSummary.patient.patient_id,
            selectedExerciseId,
          );
          resultRefreshAt = new Date();
        } catch {
          if (isMounted) {
            setLivePostureMessage(
              'Umpan balik postur menunggu data backend. Aktifkan AI Kamera dan mulai sesi untuk mengirim data postur dari peramban.',
            );
          }
        }

        if (isMounted) {
          setExercise(selectedExercise);
          setSummary(dashboardSummary);
          setLiveResult(selectedResult);
          setLiveSessionData(null);
          setSessionStatus('idle');
          setSessionStartedAtMs(null);
          setBackendSession(null);
          setSessionLifecycleMessage(null);
          setPostureEventCounts(initialPostureEventCounts);
          setLocalElapsedSeconds(0);
          setLastPostureRefreshAt(resultRefreshAt);
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Data sesi tidak dapat dimuat.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadSessionData();

    return () => {
      isMounted = false;
    };
  }, [activePatientProfile.name, activePatientProfile.patient_id, selectedExerciseId]);

  useEffect(() => {
    if (!summary || summary.backend_mock_mode.mode !== 'api') {
      return undefined;
    }

    let isMounted = true;

    async function pollLivePostureResult() {
      try {
        const result = await remotionApi.getExerciseResult(
          summary.patient.patient_id,
          selectedExerciseId,
        );

        if (isMounted) {
          setLiveResult(result);
          setLastPostureRefreshAt(new Date());
          setLivePostureMessage(null);
        }
      } catch {
        if (isMounted) {
          setLivePostureMessage(
            'Umpan balik postur belum tersedia. Pastikan backend berjalan sebelum memulai analisis AI Kamera.',
          );
        }
      }
    }

    void pollLivePostureResult();
    const intervalId = window.setInterval(pollLivePostureResult, 2000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [selectedExerciseId, summary]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = previewStream;
    }
  }, [previewStream]);

  useEffect(() => {
    return () => {
      previewStream?.getTracks().forEach((track) => track.stop());
    };
  }, [previewStream]);

  useEffect(() => {
    if (sessionStatus !== 'running') {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setLocalElapsedSeconds((seconds) => seconds + 1);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [sessionStatus]);

  useEffect(() => {
    if (
      sessionStatus !== 'running' ||
      !summary ||
      !sessionStartedAtMs ||
      (!isImuBasedExercise(selectedExerciseId) &&
        !isFingerExtensionExercise(selectedExerciseId))
    ) {
      return undefined;
    }

    let isCancelled = false;

    async function pollLiveSessionData() {
      if (!summary || !sessionStartedAtMs) {
        return;
      }

      try {
        const liveData = await remotionApi.getSessionLiveData(
          summary.patient.patient_id,
          selectedExerciseId,
          sessionStartedAtMs,
        );

        if (!isCancelled) {
          setLiveSessionData(liveData);
        }
      } catch {
        if (!isCancelled) {
          setLiveSessionData(null);
        }
      }
    }

    void pollLiveSessionData();
    const intervalId = window.setInterval(pollLiveSessionData, 750);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [selectedExerciseId, sessionStartedAtMs, sessionStatus, summary]);

  useEffect(() => {
    if (
      sessionStatus !== 'running' ||
      !previewStream ||
      !summary ||
      !videoRef.current
    ) {
      return undefined;
    }

    let isCancelled = false;

    async function analyzeAndSendPosture() {
      if (isPostingPostureRef.current || !videoRef.current || !summary) {
        return;
      }

      isPostingPostureRef.current = true;

      try {
        const payload = await analyzeBrowserVideoFrame(
          videoRef.current,
          summary.patient.patient_id,
          selectedExerciseId,
        );

        if (isCancelled) {
          return;
        }

        await remotionApi.postPostureData(payload);

        if (isCancelled) {
          return;
        }

        const result = await remotionApi.getExerciseResult(
          summary.patient.patient_id,
          selectedExerciseId,
        );

        if (isCancelled) {
          return;
        }

        const now = new Date();
        setPostureEventCounts((counts) =>
          updatePostureEventCounts(counts, payload),
        );
        setLiveResult(result);
        setLastPostureRefreshAt(now);
        setLastBrowserPayloadAt(now);
        setBrowserAiMessage(
          payload.valid_camera_frame
            ? 'Data postur AI Kamera berhasil dikirim ke backend.'
            : 'Tampilan kamera belum jelas. Atur posisi agar bahu dan pinggul terlihat.',
        );
        setLivePostureMessage(null);
      } catch (error) {
        if (!isCancelled) {
          setBrowserAiMessage(
            error instanceof Error
              ? error.message
              : 'Analisis postur AI Kamera belum tersedia saat ini.',
          );
        }
      } finally {
        isPostingPostureRef.current = false;
      }
    }

    void analyzeAndSendPosture();
    const intervalId = window.setInterval(analyzeAndSendPosture, 750);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [previewStream, selectedExerciseId, sessionStatus, summary]);

  if (errorMessage) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12">
        <div className="bg-error-container/80 border border-[#ffb4ab] rounded-3xl p-8 shadow-soft">
          <h2 className="text-2xl font-bold text-on-error-container mb-3">
            Data sesi tidak tersedia
          </h2>
          <p className="text-base text-on-error-container/90">
            {errorMessage}
          </p>
        </div>
      </div>
    );
  }

  if (isLoading || !exercise) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12 text-on-surface-variant">
        Memuat sesi...
      </div>
    );
  }

  const latestBackendResult =
    liveResult ?? summary?.latest_exercise_result ?? null;
  const isCurrentExerciseImuBased = isImuBasedExercise(selectedExerciseId);
  const isCurrentExerciseFingerExtension =
    isFingerExtensionExercise(selectedExerciseId);
  const liveImu =
    liveSessionData?.exercise_type === selectedExerciseId
      ? liveSessionData.imu
      : null;
  const liveFingerExtension =
    liveSessionData?.exercise_type === selectedExerciseId
      ? liveSessionData.finger_extension
      : null;
  const hasLiveImuData = liveImu?.source_state === 'live';
  const hasLiveFingerExtensionData =
    liveFingerExtension?.source_state === 'live';
  const currentSessionReps =
    isCurrentExerciseImuBased && liveImu
      ? liveImu.current_reps
      : isCurrentExerciseFingerExtension && liveFingerExtension
        ? liveFingerExtension.current_reps
        : 0;
  const currentSessionRom =
    isCurrentExerciseImuBased && liveImu ? liveImu.average_rom : null;
  const currentExtensionPercent =
    isCurrentExerciseFingerExtension && liveFingerExtension
      ? liveFingerExtension.extension_percent
      : null;
  const currentExtensionIndicator =
    isCurrentExerciseFingerExtension && liveFingerExtension
      ? liveFingerExtension.extension_force_indicator
      : null;
  const motionStatusLabel = formatMotionStatus(
    liveImu?.motion_status ?? 'WAITING',
  );
  const extensionStatusLabel = formatExtensionStatus(
    liveFingerExtension?.extension_status,
  );
  const targetReps = exercise.target_reps;
  const hasCurrentPostureUpdate = Boolean(lastBrowserPayloadAt);
  const postureState = hasCurrentPostureUpdate
    ? getPostureState(latestBackendResult?.posture_warning)
    : {
        title: 'Menunggu AI Kamera',
        text: 'Umpan balik postur akan muncul setelah AI Kamera mengirim data.',
        isWarning: false,
      };
  const movementQualityLabel =
    hasCurrentPostureUpdate && latestBackendResult
      ? `${latestBackendResult.movement_quality_score}/100`
      : 'Menunggu data';
  const movementQualityDetail =
    hasCurrentPostureUpdate && latestBackendResult
      ? 'Umpan balik postur diperbarui'
      : 'Menunggu data sesi langsung';
  const coachingState = getAiCoachingState(
    latestBackendResult?.posture_warning,
    hasCurrentPostureUpdate,
  );
  const postureFeedback = hasCurrentPostureUpdate
    ? coachingState.message
    : 'AI Kamera membantu memantau postur. Repetisi dan ROM membutuhkan data sensor IMU. Latihan Finger Extension membutuhkan data flex sensor.';
  const postureSummary = buildPostureSummary(postureEventCounts);
  const refreshLabel = formatRefreshTime(lastPostureRefreshAt);
  const browserPayloadLabel = formatRefreshTime(lastBrowserPayloadAt);
  const currentDataSources = {
    imu: isCurrentExerciseImuBased
      ? hasLiveImuData
        ? 'live'
        : 'pending'
      : 'not_relevant',
    finger_extension: isCurrentExerciseFingerExtension
      ? hasLiveFingerExtensionData
        ? 'live'
        : 'pending'
      : 'not_relevant',
    posture: hasCurrentPostureUpdate ? 'live' : 'pending',
  } satisfies Record<'imu' | 'finger_extension' | 'posture', FusionSourceState | undefined>;
  const sensorWaitingMessage = getSensorWaitingMessage(exercise.id);
  const exerciseInstructions = getIndonesianInstructions(
    exercise.id,
    exercise.instructions,
  );
  const postureQualityLabel = hasCurrentPostureUpdate
    ? `${postureSummary.posture_quality_percent}%`
    : 'Menunggu AI Kamera';
  const cameraReliabilityLabel = hasCurrentPostureUpdate
    ? `${postureSummary.camera_reliability_percent}%`
    : 'Menunggu AI Kamera';
  const aiFrameCountLabel = hasCurrentPostureUpdate
    ? String(postureSummary.total_ai_frames)
    : '0';
  const imuLastMessageLabel = formatRefreshTime(imuWebSocket.lastMessageAt);
  const imuCanConnect =
    isCurrentExerciseImuBased &&
    esp32Ip.trim().length > 0 &&
    imuWebSocket.status !== 'connected' &&
    imuWebSocket.status !== 'connecting';
  const imuCanDisconnect =
    imuWebSocket.status === 'connected' ||
    imuWebSocket.status === 'connecting';
  const imuLatestProcessed = imuWebSocket.latestProcessed;
  const hasBackendImuDebugData =
    hasLiveImuData &&
    typeof liveImu?.ax === 'number' &&
    typeof liveImu?.gx === 'number';
  const hasFrontendImuDebugData = Boolean(imuLatestProcessed);
  const imuDebugSource = hasBackendImuDebugData
    ? 'Backend sesi'
    : hasFrontendImuDebugData
      ? 'WebSocket/prosesor frontend'
      : 'Belum ada data IMU';
  const imuDebugData = {
    ax: hasBackendImuDebugData ? liveImu?.ax : imuLatestProcessed?.ax,
    ay: hasBackendImuDebugData ? liveImu?.ay : imuLatestProcessed?.ay,
    az: hasBackendImuDebugData ? liveImu?.az : imuLatestProcessed?.az,
    gx: hasBackendImuDebugData ? liveImu?.gx : imuLatestProcessed?.gx,
    gy: hasBackendImuDebugData ? liveImu?.gy : imuLatestProcessed?.gy,
    gz: hasBackendImuDebugData ? liveImu?.gz : imuLatestProcessed?.gz,
    pitch: hasBackendImuDebugData ? liveImu?.pitch : imuLatestProcessed?.pitch,
    roll: hasBackendImuDebugData ? liveImu?.roll : imuLatestProcessed?.roll,
    reps: hasBackendImuDebugData
      ? liveImu?.current_reps
      : imuLatestProcessed?.rep_count,
    status: hasBackendImuDebugData
      ? liveImu?.motion_status
      : imuLatestProcessed?.motion_status,
  };
  const imuDebugReceivedAt = hasBackendImuDebugData
    ? liveImu?.last_received_at_ms
      ? formatRefreshTime(new Date(liveImu.last_received_at_ms))
      : 'Belum diperbarui'
    : formatRefreshTime(imuWebSocket.lastMessageAt);
  const imuStatusLabel = isCurrentExerciseImuBased
    ? imuWebSocket.processedCount > 0
      ? 'Data IMU diterima'
      : imuWebSocketStatusLabels[imuWebSocket.status]
    : 'Tidak relevan untuk latihan ini';
  const primaryControlLabel =
    sessionStatus === 'running'
      ? 'Jeda'
      : sessionStatus === 'paused'
        ? 'Lanjutkan'
        : sessionStatus === 'stopped'
          ? 'Mulai'
          : 'Mulai';

  async function ensureAiWebcamEnabled(): Promise<boolean> {
    if (previewStream) {
      return true;
    }

    try {
      setPreviewError(null);
      setBrowserAiMessage('Menyiapkan AI Kamera...');

      if (!navigator.mediaDevices?.getUserMedia) {
        setPreviewError('Pratinjau kamera tidak tersedia di browser ini.');
        setBrowserAiMessage(null);
        return false;
      }

      setIsPreparingAiWebcam(true);
      const stream = await navigator.mediaDevices.getUserMedia({video: true});

      try {
        const probeVideo = document.createElement('video');
        probeVideo.muted = true;
        probeVideo.playsInline = true;
        probeVideo.srcObject = stream;
        await probeVideo.play();
        await waitForVideoData(probeVideo);
        await analyzeBrowserVideoFrame(
          probeVideo,
          summary?.patient.patient_id ?? activePatientProfile.patient_id,
          selectedExerciseId,
        );
        probeVideo.pause();
        probeVideo.srcObject = null;
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        setPreviewError(
          'AI Kamera belum bisa dijalankan. Periksa koneksi internet untuk memuat model MediaPipe, lalu coba lagi.',
        );
        setBrowserAiMessage(null);
        return false;
      }

      setPreviewStream(stream);
      setBrowserAiMessage(
        'AI Kamera aktif. Data postur akan dikirim saat sesi berjalan.',
      );

      return true;
    } catch {
      setPreviewError(
        'Kamera belum bisa dinyalakan. Periksa izin kamera dan ketersediaan perangkat.',
      );
      setBrowserAiMessage(null);
      return false;
    } finally {
      setIsPreparingAiWebcam(false);
    }
  }

  function createCurrentSessionResult(
    options: {temporaryFallback?: boolean} = {},
  ): CurrentSessionResult {
    const hasPostureResult = Boolean(lastBrowserPayloadAt && latestBackendResult);
    const hasMovementSensorData = hasLiveImuData || hasLiveFingerExtensionData;
    const postureScore =
      latestBackendResult?.score_breakdown?.posture_score ??
      latestBackendResult?.movement_quality_score ??
      null;
    const repetitionScore =
      targetReps > 0 ? Math.round((currentSessionReps / targetReps) * 100) : null;
    const romScore =
      currentSessionRom === null
        ? null
        : Math.min(100, Math.round((currentSessionRom / 75) * 100));
    const extensionScore =
      currentExtensionIndicator === null
        ? null
        : Math.min(100, Math.round(currentExtensionIndicator));

    return {
      session_id: backendSession?.session_id,
      patient_id: summary?.patient.patient_id ?? activePatientProfile.patient_id,
      exercise_type: selectedExerciseId,
      status: 'completed',
      started_at_ms: backendSession?.started_at_ms ?? sessionStartedAtMs ?? undefined,
      ended_at_ms: Date.now(),
      duration_seconds:
        sessionStartedAtMs === null
          ? undefined
          : Math.max(0, Math.round((Date.now() - sessionStartedAtMs) / 1000)),
      valid_repetition: currentSessionReps,
      total_repetition: targetReps,
      average_rom: currentSessionRom,
      grip_strength_indicator: null,
      extension_percent: currentExtensionPercent,
      extension_force_indicator: currentExtensionIndicator,
      movement_quality_score: hasPostureResult ? postureScore : null,
      posture_warning: hasPostureResult
        ? latestBackendResult?.posture_warning ?? null
        : null,
      feedback: hasPostureResult
        ? latestBackendResult?.feedback ??
          'Umpan balik postur peramban tercatat untuk sesi ini.'
        : 'Belum ada data postur peramban untuk sesi ini. Repetisi, ROM, dan metrik Finger Extension membutuhkan sensor perangkat keras.',
      data_sources: {
        imu: isFingerExtensionExercise(selectedExerciseId)
          ? 'not_relevant'
          : hasLiveImuData
            ? 'live'
            : 'pending',
        finger_extension: isFingerExtensionExercise(selectedExerciseId)
          ? hasLiveFingerExtensionData
            ? 'live'
            : 'pending'
          : 'not_relevant',
        posture: hasPostureResult ? 'live' : 'missing',
      },
      score_breakdown: {
        repetition_score: hasMovementSensorData ? repetitionScore : null,
        rom_score: hasLiveImuData ? romScore : null,
        extension_score: hasLiveFingerExtensionData ? extensionScore : null,
        posture_score: hasPostureResult ? postureScore : null,
      },
      result_confidence: hasMovementSensorData || hasPostureResult ? 'medium' : 'low',
      posture_summary: postureSummary,
      completed_at_ms: Date.now(),
      is_temporary_fallback: options.temporaryFallback,
      backend_warning: options.temporaryFallback
        ? 'Sesi belum tersimpan ke backend. Data sementara tetap ditampilkan untuk pratinjau.'
        : undefined,
    };
  }

  async function handlePrimaryControl() {
    if (sessionStatus === 'running') {
      setSessionStatus('paused');
      return;
    }

    if (sessionStatus === 'paused') {
      setSessionStatus('running');
      return;
    }

    const aiWebcamReady = await ensureAiWebcamEnabled();

    if (!aiWebcamReady) {
      return;
    }

    if (sessionStatus === 'idle' || sessionStatus === 'stopped') {
      if (!summary) {
        setSessionLifecycleMessage(
          'Data pasien belum siap. Coba muat ulang halaman sesi.',
        );
        return;
      }

      setIsSessionRequestPending(true);

      try {
        const session = await remotionApi.startBackendSession(
          summary.patient.patient_id,
          selectedExerciseId,
        );

        setBackendSession(session);
        setSessionStartedAtMs(session.started_at_ms);
        setSessionLifecycleMessage(`ID Sesi: ${session.session_id}`);
        imuWebSocket.resetSession();
      } catch {
        setSessionLifecycleMessage(
          'Sesi belum bisa dimulai di backend. Pastikan backend berjalan lalu coba lagi.',
        );
        setIsSessionRequestPending(false);
        return;
      }

      setLiveSessionData(null);
      setLiveResult(null);
      setLocalElapsedSeconds(0);
      setPostureEventCounts(initialPostureEventCounts);
      setLastBrowserPayloadAt(null);
      setBrowserAiMessage(
        'AI Kamera aktif. Data postur akan dikirim saat sesi berjalan.',
      );
      setIsSessionRequestPending(false);
    }

    if (sessionStatus === 'paused' && sessionStartedAtMs === null) {
      setSessionStartedAtMs(Date.now());
    }

    setSessionStatus('running');
  }

  async function handleStop() {
    if (!summary) {
      return;
    }

    setIsSessionRequestPending(true);

    try {
      if (!backendSession) {
        throw new Error('Session backend belum dimulai.');
      }

      const stopResponse = await remotionApi.stopBackendSession(
        summary.patient.patient_id,
        backendSession.session_id,
      );
      const result = stopResponse.result
        ? backendSessionResultToCurrentSessionResult(
            stopResponse.result,
            postureSummary,
          )
        : createCurrentSessionResult({temporaryFallback: true});

      setBackendSession(stopResponse.session);
      setSessionLifecycleMessage(`ID Sesi: ${stopResponse.session_id}`);
      onSessionComplete?.(result);
    } catch {
      setSessionLifecycleMessage(
        'Sesi belum tersimpan ke backend. Data sementara tetap ditampilkan untuk pratinjau.',
      );
      onSessionComplete?.(
        createCurrentSessionResult({temporaryFallback: true}),
      );
    } finally {
      setIsSessionRequestPending(false);
      setSessionStatus('stopped');
    }
  }

  async function handleImuSimulation() {
    if (!isCurrentExerciseImuBased) {
      setImuSimulationMessage(
        'Simulasi IMU tidak tersedia untuk Finger Extension.',
      );
      return;
    }

    if (sessionStatus !== 'running' || backendSession?.status !== 'running') {
      setImuSimulationMessage(
        'Mulai sesi terlebih dahulu sebelum mengirim simulasi IMU.',
      );
      return;
    }

    const patientId = summary?.patient.patient_id ?? activePatientProfile.patient_id;
    const exerciseType = selectedExerciseId;
    const timestampBase = Date.now();

    setIsSendingImuSimulation(true);
    setImuSimulationMessage('Mengirim simulasi IMU 3 repetisi...');

    try {
      for (let repCount = 1; repCount <= 3; repCount += 1) {
        await remotionApi.postImuData({
          source: 'imu',
          patient_id: patientId,
          exercise_type: exerciseType,
          timestamp_ms: timestampBase + repCount * 50,
          ax: 0.04 * repCount,
          ay: 0.02,
          az: 9.81,
          gx: 0.01,
          gy: 0.12 * repCount,
          gz: 0.02,
          pitch: 35 + repCount * 10,
          roll: 3 + repCount,
          motion_status: 'MOVING',
          rep_count: repCount,
        });
      }

      if (sessionStartedAtMs) {
        const liveData = await remotionApi.getSessionLiveData(
          patientId,
          exerciseType,
          sessionStartedAtMs,
        );
        setLiveSessionData(liveData);
      }

      setImuSimulationMessage(
        'Simulasi IMU terkirim. Ini hanya data demo, bukan data hardware asli.',
      );
    } catch {
      setImuSimulationMessage(
        'Simulasi IMU belum bisa dikirim. Pastikan backend berjalan.',
      );
    } finally {
      setIsSendingImuSimulation(false);
    }
  }

  async function handleEnablePreview() {
    await ensureAiWebcamEnabled();
  }

  function handleDisablePreview() {
    previewStream?.getTracks().forEach((track) => track.stop());
    setPreviewStream(null);
    setPreviewError(null);
    setBrowserAiMessage('AI Kamera dimatikan. Pengiriman data postur dihentikan.');
  }

  return (
    <div className="flex flex-col h-full bg-background relative overflow-hidden p-6 md:p-8">
      <div className="w-full flex items-center justify-between shrink-0 mb-6 z-10 relative">
        <div>
          <h1 className="text-4xl font-bold text-on-surface tracking-tight mb-2">
            {exercise.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-lg text-on-surface-variant">
              Pemantauan latihan dengan mode sensor{' '}
              {formatSensorMode(exercise.primary_sensor)}.
            </p>
            <span className="px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-sm font-bold">
              Sesi {sessionStatusLabels[sessionStatus]}
            </span>
            {backendSession && (
              <span className="px-4 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant text-xs font-bold">
                ID Sesi: {backendSession.session_id}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={onClose || (() => window.location.reload())}
          className="w-14 h-14 rounded-full bg-surface-container-low hover:bg-surface-variant flex items-center justify-center text-on-surface-variant transition-colors"
        >
          <X size={28} />
        </button>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 z-10 relative">
        <section className="lg:col-span-8 bg-surface-container-lowest rounded-3xl border border-surface-container shadow-soft overflow-hidden flex flex-col relative group h-full max-h-[70vh] lg:max-h-none">
          <div className="absolute top-6 left-6 z-20 bg-background/90 backdrop-blur-md px-5 py-2.5 rounded-full flex items-center gap-3 shadow-md border border-surface-container">
            <div className="w-3 h-3 rounded-full bg-error animate-pulse"></div>
            <span className="text-sm font-bold text-on-surface tracking-wide">
              {previewStream ? 'Pratinjau Kamera' : 'Area Kamera'}
            </span>
          </div>
          <div className="absolute top-6 right-6 z-20 flex flex-col items-end gap-2">
            {previewStream ? (
              <button
                onClick={handleDisablePreview}
                disabled={isPreparingAiWebcam}
                className="h-10 px-4 rounded-full bg-surface text-on-surface text-sm font-bold shadow-md border border-outline-variant/30"
              >
                Matikan AI Kamera
              </button>
            ) : (
              <button
                onClick={() => void handleEnablePreview()}
                disabled={isPreparingAiWebcam}
                className="h-10 px-4 rounded-full bg-primary disabled:bg-surface-container-high disabled:text-on-surface-variant text-on-primary text-sm font-bold shadow-md shadow-primary/20"
              >
                {isPreparingAiWebcam ? 'Menyiapkan...' : 'Aktifkan AI Kamera'}
              </button>
            )}
            {previewError && (
              <p className="max-w-xs rounded-2xl bg-error-container text-on-error-container text-xs font-semibold p-3 shadow-soft">
                {previewError}
              </p>
            )}
          </div>

          <div className="w-full flex-1 min-h-[360px] relative bg-surface-container flex items-center justify-center overflow-hidden">
            {previewStream ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <img
                className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-700 ease-in-out"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBSdxzF9ez8TkbEZ8hzK66BqCD0FMXZWub1Awwf2LfnDe1KSk7Q_2xx42X_O6K7x829xpE2rTXWDkEDdia99eGaJkAYc9O4aDcxK8qJam6Jb9s4jUXOGENnTu38XQbT4sc6GIvFda6MTIU7YikZQPFLfiMBcYBKUYGj4nVod6kwVGf1NzI4npqT25cRMyi3WL5aaL6IQ6NE8DnuDFA5FhqUJ3bUO8a1nX_d3V4NE9wwZmc0NpojUTJIqQbmK8Q9x6seJtLWXOq-"
                alt="Area pemantauan latihan"
              />
            )}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-72 h-72 border-2 border-dashed border-tertiary rounded-full opacity-30 animate-[spin_20s_linear_infinite]"></div>
              <div className="absolute w-2 h-2 bg-tertiary rounded-full animate-ping"></div>
            </div>
            <div className="absolute bottom-8 left-8 right-8 bg-surface/90 backdrop-blur-md p-4 rounded-xl border border-outline-variant/30 text-center shadow-lg">
              <p className="text-sm text-on-surface font-medium leading-relaxed">
                Analisis postur AI Kamera berjalan lokal dari pratinjau kamera
                ini.
              </p>
              <p className="text-xs text-on-surface-variant font-semibold mt-2">
                Video tidak dikirim ke backend. Hanya pengukuran postur yang
                dikirim.
              </p>
            </div>
          </div>
          <div className="shrink-0 border-t border-surface-container bg-surface-container-lowest p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Debug Data IMU
                </p>
                <p className="text-sm font-semibold text-on-surface mt-1">
                  Sumber: {imuDebugSource}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-on-surface-variant">
                  Diterima
                </p>
                <p className="text-sm font-bold text-on-surface">
                  {imuDebugReceivedAt}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              <div>
                <p className="text-xs text-on-surface-variant">ax</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.ax, 4)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">ay</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.ay, 4)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">az</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.az, 4)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">gyro x</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.gx, 6)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">gyro y</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.gy, 6)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">gyro z</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.gz, 6)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">pitch / roll</p>
                <p className="text-base font-bold text-on-surface">
                  {formatImuDebugValue(imuDebugData.pitch, 1)} /{' '}
                  {formatImuDebugValue(imuDebugData.roll, 1)}
                </p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">rep / status</p>
                <p className="text-base font-bold text-on-surface">
                  {imuDebugData.reps ?? 0} /{' '}
                  {imuDebugData.status
                    ? formatMotionStatus(imuDebugData.status)
                    : 'Menunggu'}
                </p>
              </div>
            </div>
            <p className="text-xs font-semibold text-on-surface-variant mt-3 leading-relaxed">
              Jika angka akselerasi/gyro berubah tetapi repetisi tetap 0,
              kemungkinan threshold atau baseline IMU belum sesuai untuk gerakan
              saat ini.
            </p>
          </div>
        </section>

        <section className="lg:col-span-4 flex flex-col gap-6 h-full overflow-y-auto">
          <div className="shrink-0">
            <div className="mb-3">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Sesi Saat Ini
              </p>
              <p className="text-sm text-on-surface-variant mt-1">
                Hitungan sesi dimulai dari nol dan hanya berubah dari sensor
                yang sedang aktif.
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2 leading-relaxed">
                Latihan ini tidak dibatasi waktu. Lakukan gerakan secara
                perlahan sesuai kemampuan, lalu tekan Selesai ketika latihan
                sudah cukup.
              </p>
              {sessionLifecycleMessage && (
                <p className="text-xs font-semibold text-on-surface-variant mt-2 leading-relaxed">
                  {sessionLifecycleMessage}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-6">
              <MetricCard
                label="Repetisi Saat Ini"
                value={formatReps(currentSessionReps, targetReps)}
                detail={
                  hasLiveImuData
                    ? 'Diperbarui dari IMU langsung'
                    : hasLiveFingerExtensionData
                      ? 'Diperbarui dari flex sensor langsung'
                      : isCurrentExerciseFingerExtension
                        ? 'Belum ada data repetisi dari flex sensor langsung'
                        : 'Belum ada data repetisi dari IMU langsung'
                }
                progressPercent={
                  targetReps > 0 ? (currentSessionReps / targetReps) * 100 : 0
                }
              />
              <MetricCard
                label="Waktu Berjalan"
                value={formatDuration(localElapsedSeconds)}
                icon={<Timer size={20} />}
              />
              <MetricCard
                label="Target Repetisi"
                value={String(exercise.target_reps)}
                icon={<Repeat size={20} />}
              />
              <MetricCard
                label="Mode Sensor"
                value={formatSensorMode(exercise.primary_sensor)}
                icon={<Radio size={20} />}
              />
              {isCurrentExerciseFingerExtension ? (
                <>
                  <MetricCard
                    label="Ekstensi Saat Ini"
                    value={
                      currentExtensionPercent === null
                        ? 'Belum tersedia'
                        : `${currentExtensionPercent.toFixed(1)}%`
                    }
                    detail={
                      hasLiveFingerExtensionData
                        ? 'Diperbarui dari flex sensor'
                        : 'Menunggu data ekstensi dari flex sensor'
                    }
                  />
                  <MetricCard
                    label="Indikator Ekstensi"
                    value={
                      currentExtensionIndicator === null
                        ? 'Belum tersedia'
                        : currentExtensionIndicator.toFixed(1)
                    }
                    detail={
                      hasLiveFingerExtensionData
                        ? 'Diperbarui dari flex sensor'
                        : 'Menunggu indikator ekstensi'
                    }
                  />
                  <MetricCard
                    label="Status Ekstensi"
                    value={extensionStatusLabel}
                    detail={
                      hasLiveFingerExtensionData
                        ? 'Data flex sensor langsung diterima'
                        : 'Menunggu data flex sensor'
                    }
                  />
                </>
              ) : (
                <>
                  <MetricCard
                    label="ROM Saat Ini"
                    value={
                      currentSessionRom === null
                        ? 'Belum tersedia'
                        : formatDegrees(currentSessionRom)
                    }
                    detail={
                      hasLiveImuData
                        ? 'Diperbarui dari pitch/roll IMU'
                        : 'Menunggu data ROM dari IMU'
                    }
                  />
                  <MetricCard
                    label="Status Gerakan"
                    value={motionStatusLabel}
                    detail={
                      hasLiveImuData
                        ? 'Data IMU langsung diterima'
                        : 'Menunggu data sensor IMU'
                    }
                  />
                </>
              )}
            </div>
            <p className="text-xs font-semibold text-on-surface-variant mt-3 leading-relaxed">
              {hasLiveImuData
                ? 'Data IMU langsung diterima setelah sesi dimulai. Repetisi dan ROM berasal dari payload IMU terbaru.'
                : hasLiveFingerExtensionData
                  ? 'Data flex sensor langsung diterima setelah sesi dimulai. Repetisi dan ekstensi berasal dari payload Finger Extension terbaru.'
                  : sensorWaitingMessage}
            </p>
          </div>

          <div className="bg-surface-container-low rounded-3xl p-6 border border-surface-variant shadow-soft flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                IMU Hardware
              </p>
              <h2 className="text-2xl font-bold text-on-surface tracking-tight mt-1">
                Koneksi ESP32
              </h2>
              <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
                Hubungkan ESP32 melalui WebSocket untuk memproses payload
                imu_raw di peramban. Data mentah tidak dikirim langsung ke
                backend.
              </p>
              <div className="mt-3 rounded-2xl bg-surface-container-lowest p-4 text-xs font-semibold text-on-surface-variant leading-relaxed space-y-1">
                <p>Gunakan IP ESP32 yang tampil pada OLED atau Serial Monitor.</p>
                <p>Pastikan laptop dan ESP32 berada pada WiFi yang sama.</p>
                <p>
                  Klik Set Baseline IMU saat tangan berada di posisi awal.
                </p>
              </div>
            </div>
            <label className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  IP ESP32
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    imuWebSocket.status === 'connected'
                      ? 'bg-green-500/15 text-green-600'
                      : imuWebSocket.status === 'connecting'
                        ? 'bg-amber-500/15 text-amber-600'
                        : imuWebSocket.status === 'error'
                          ? 'bg-red-500/15 text-red-600'
                          : 'bg-on-surface-variant/10 text-on-surface-variant'
                  }`}
                >
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      imuWebSocket.status === 'connected'
                        ? 'bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.5)]'
                        : imuWebSocket.status === 'connecting'
                          ? 'bg-amber-500 animate-pulse'
                          : imuWebSocket.status === 'error'
                            ? 'bg-red-500'
                            : 'bg-on-surface-variant/40'
                    }`}
                  />
                  {imuWebSocketStatusLabels[imuWebSocket.status]}
                </span>
              </div>
              <input
                value={esp32Ip}
                onChange={(event) => setEsp32Ip(event.target.value)}
                placeholder="contoh: 192.168.1.25"
                disabled={!isCurrentExerciseImuBased}
                className="h-11 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface outline-none focus:border-primary disabled:text-on-surface-variant"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={imuWebSocket.connect}
                disabled={!imuCanConnect}
                className="h-11 rounded-full bg-primary disabled:bg-surface-container-high disabled:text-on-surface-variant text-on-primary text-sm font-bold shadow-md shadow-primary/20"
              >
                Connect IMU
              </button>
              <button
                onClick={imuWebSocket.disconnect}
                disabled={!imuCanDisconnect}
                className="h-11 rounded-full bg-surface-container-high disabled:text-on-surface-variant text-on-surface text-sm font-bold border border-outline-variant/30"
              >
                Disconnect IMU
              </button>
              <button
                onClick={imuWebSocket.setBaseline}
                disabled={
                  !isCurrentExerciseImuBased ||
                  imuWebSocket.status !== 'connected'
                }
                className="h-11 rounded-full bg-tertiary-container disabled:bg-surface-container-high disabled:text-on-surface-variant text-on-tertiary-container text-sm font-bold"
              >
                Set Baseline IMU
              </button>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Status IMU
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2">
                {imuStatusLabel}
              </p>
              <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                {isCurrentExerciseImuBased
                  ? imuWebSocket.message
                  : 'Latihan Finger Extension menggunakan flex sensor, bukan IMU.'}
              </p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Payload diproses
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {imuWebSocket.processedCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Payload terkirim
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {imuWebSocket.postedCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Pesan diabaikan
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {imuWebSocket.ignoredCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Data terakhir
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {imuLastMessageLabel}
                  </p>
                </div>
              </div>
              {imuLatestProcessed && (
                <p className="text-xs font-semibold text-on-surface-variant mt-4 leading-relaxed">
                  Repetisi prosesor: {imuLatestProcessed.rep_count}. ROM
                  perkiraan dari delta pitch/roll:{' '}
                  {Math.max(
                    Math.abs(imuLatestProcessed.delta_pitch),
                    Math.abs(imuLatestProcessed.delta_roll),
                  ).toFixed(1)}
                  deg. Status: {formatMotionStatus(imuLatestProcessed.motion_status)}.
                </p>
              )}
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Fallback Demo IMU
              </p>
              <p className="text-xs font-semibold text-on-surface-variant mt-2 leading-relaxed">
                Mode ini hanya simulasi untuk demo jika ESP32 belum terhubung.
                Data hardware asli tetap berasal dari WebSocket ESP32.
              </p>
              <button
                onClick={() => void handleImuSimulation()}
                disabled={!isCurrentExerciseImuBased || isSendingImuSimulation}
                className="mt-4 h-11 w-full rounded-full bg-tertiary-container disabled:bg-surface-container-high disabled:text-on-surface-variant text-on-tertiary-container text-sm font-bold"
              >
                {isSendingImuSimulation
                  ? 'Mengirim Simulasi...'
                  : 'Simulasi IMU 3 Repetisi'}
              </button>
              {!isCurrentExerciseImuBased && (
                <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">
                  Simulasi IMU tidak aktif untuk Finger Extension.
                </p>
              )}
              {imuSimulationMessage && (
                <p className="text-xs font-semibold text-on-surface-variant mt-3 leading-relaxed">
                  {imuSimulationMessage}
                </p>
              )}
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Status Validasi Latihan IMU
              </p>
              <div className="mt-3 space-y-2">
                {imuExerciseValidationStatus.map((item) => (
                  <p
                    key={item.exerciseType}
                    className="text-xs font-semibold text-on-surface-variant leading-relaxed"
                  >
                    <span className="text-on-surface">{item.label}:</span>{' '}
                    {item.status}
                  </p>
                ))}
              </div>
              <p className="text-xs text-on-surface-variant mt-3 leading-relaxed">
                Front Arm Raise, Side Arm Raise, dan Circular Motion belum
                diklaim tervalidasi penuh sampai pengujian hardware selesai.
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low rounded-3xl p-6 border border-surface-variant shadow-soft flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Video className="text-primary" size={26} />
                <h2 className="text-2xl font-bold text-on-surface tracking-tight">
                  AI Kamera di Peramban
                </h2>
              </div>
              <BrainCircuit className="text-outline" size={24} />
            </div>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Saat sesi berjalan, peramban menganalisis titik bahu dan pinggul
              secara lokal lalu mengirim pengukuran postur ke backend.
            </p>
            <p className="text-xs font-semibold text-on-surface-variant leading-relaxed">
              Video tetap berada di peramban. Aliran video tidak diunggah.
            </p>
            <p className="text-xs font-semibold text-on-surface-variant leading-relaxed">
              AI Kamera membantu memantau postur. Repetisi dan ROM membutuhkan data sensor IMU. Latihan Finger Extension membutuhkan data flex sensor.
            </p>
            <div className="bg-surface-container-lowest rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Data AI Kamera
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2">
                {previewStream
                  ? sessionStatus === 'running'
                    ? 'Mengirim saat sesi berjalan'
                    : 'Aktif, menunggu Mulai'
                  : 'Tidak aktif'}
              </p>
              <p className="text-xs text-on-surface-variant mt-2">
                Data terakhir: {browserPayloadLabel}
              </p>
              {browserAiMessage && (
                <p className="text-xs font-semibold text-on-surface-variant mt-2 leading-relaxed">
                  {browserAiMessage}
                </p>
              )}
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Insight AI
                </p>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${coachingState.className}`}
                >
                  {coachingState.status}
                </span>
              </div>
              <p className="text-sm font-semibold text-on-surface mt-3 leading-relaxed">
                {coachingState.message}
              </p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Masalah utama
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {postureSummary.dominant_posture_issue}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Kualitas postur
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {postureQualityLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Keandalan kamera
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {cameraReliabilityLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-on-surface-variant">
                    Gambar AI
                  </p>
                  <p className="text-base font-bold text-on-surface">
                    {aiFrameCountLabel}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="bg-surface-container-lowest rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Status sumber data backend terakhir
                </p>
                <p className="text-sm font-semibold text-on-surface mt-2">
                  Kepercayaan hasil:{' '}
                  {formatResultConfidence(latestBackendResult?.result_confidence)}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    IMU
                  </p>
                  <p className="text-sm font-semibold text-on-surface mt-2">
                    {formatFusionSourceState(currentDataSources.imu)}
                  </p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    Finger Extension
                  </p>
                  <p className="text-sm font-semibold text-on-surface mt-2">
                    {formatFusionSourceState(currentDataSources.finger_extension)}
                  </p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-4 sm:col-span-2">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    AI Kamera
                  </p>
                  <p className="text-sm font-semibold text-on-surface mt-2">
                    {formatFusionSourceState(currentDataSources.posture)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-surface-container-lowest rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Kualitas Gerakan
                </p>
                <p className="text-3xl font-bold text-primary mt-2">
                  {movementQualityLabel}
                </p>
                <p className="text-xs font-semibold text-on-surface-variant mt-2">
                  {movementQualityDetail}
                </p>
              </div>
              <div className="bg-surface-container-lowest rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Pembaruan Terakhir
                </p>
                <p className="text-base font-semibold text-on-surface mt-3">
                  {refreshLabel}
                </p>
              </div>
            </div>

            <div className={`rounded-2xl p-4 border ${postureState.isWarning ? 'bg-error-container/80 border-[#ffb4ab]' : 'bg-surface-container-lowest border-outline-variant/30'}`}>
              <h3 className={`text-lg font-bold ${postureState.isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
                {postureState.title}
              </h3>
              <p className={`text-base font-semibold mt-1 ${postureState.isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
                {postureState.text}
              </p>
              <p className={`text-sm mt-2 leading-relaxed ${postureState.isWarning ? 'text-on-error-container/90' : 'text-on-surface-variant'}`}>
                {postureFeedback}
              </p>
            </div>

            {livePostureMessage && (
              <p className="text-sm font-semibold text-on-surface-variant">
                {livePostureMessage}
              </p>
            )}
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Fitur ini membantu memantau latihan dan tidak menggantikan evaluasi fisioterapis.
            </p>
          </div>

          <div className="bg-surface-container-low rounded-3xl p-6 border border-surface-variant shadow-soft flex flex-col gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Hasil Backend Terakhir
              </p>
              <h2 className="text-2xl font-bold text-on-surface tracking-tight mt-1">
                Sebagai Referensi
              </h2>
              <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
                Hasil baseline/demo atau rekaman sebelumnya. Nilai ini tidak
                mengisi hitungan Sesi Saat Ini.
              </p>
            </div>
            {latestBackendResult ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    Repetisi
                  </p>
                  <p className="text-lg font-bold text-on-surface mt-2">
                    {formatReps(
                      latestBackendResult.valid_repetition,
                      latestBackendResult.total_repetition,
                    )}
                  </p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    ROM
                  </p>
                  <p className="text-lg font-bold text-on-surface mt-2">
                    {formatDegrees(latestBackendResult.average_rom)}
                  </p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    Ekstensi
                  </p>
                  <p className="text-lg font-bold text-on-surface mt-2">
                    {latestBackendResult.extension_force_indicator == null
                      ? 'Tidak tersedia'
                      : latestBackendResult.extension_force_indicator.toFixed(1)}
                  </p>
                </div>
                <div className="bg-surface-container-lowest rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                    Kualitas
                  </p>
                  <p className="text-lg font-bold text-on-surface mt-2">
                    {latestBackendResult.movement_quality_score}/100
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-on-surface-variant">
                Belum ada hasil backend terbaru.
              </p>
            )}
          </div>

          <div className="bg-surface-container-low rounded-3xl p-8 border border-surface-variant shadow-soft flex-1 flex flex-col min-h-[280px]">
            <div className="flex items-center gap-3 mb-6">
              <Info className="text-primary" size={28} />
              <h2 className="text-2xl font-bold text-on-surface tracking-tight">
                Instruksi Gerakan
              </h2>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
              <div className="w-24 h-24 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-sm">
                <Dumbbell size={48} />
              </div>
              <ul className="text-left text-base text-on-surface-variant max-w-[90%] leading-relaxed list-disc pl-5 space-y-2">
                {exerciseInstructions.map((instruction) => (
                  <li key={instruction}>{instruction}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-auto shrink-0 pt-2">
            <button
              onClick={() => void handlePrimaryControl()}
              disabled={isPreparingAiWebcam || isSessionRequestPending}
              className="h-[80px] bg-surface-container-high hover:bg-surface-variant disabled:text-on-surface-variant disabled:cursor-wait text-on-surface rounded-2xl flex items-center justify-center gap-3 transition-all cursor-pointer shadow-sm active:scale-95 group border border-outline-variant/30"
            >
              {sessionStatus === 'running' ? (
                <Pause
                  className="text-secondary group-hover:text-on-surface transition-colors"
                  size={32}
                />
              ) : (
                <Play
                  className="text-secondary group-hover:text-on-surface transition-colors"
                  size={32}
                  fill="currentColor"
                />
              )}
              <span className="text-xl font-bold tracking-wide">
                {isPreparingAiWebcam || isSessionRequestPending
                  ? 'Menyiapkan'
                  : primaryControlLabel}
              </span>
            </button>
            <button
              onClick={() => void handleStop()}
              disabled={
                sessionStatus === 'idle' ||
                sessionStatus === 'stopped' ||
                isSessionRequestPending
              }
              className="h-[80px] bg-error hover:bg-on-error-container disabled:bg-surface-container-high disabled:text-on-surface-variant disabled:cursor-not-allowed text-on-error rounded-2xl flex items-center justify-center gap-3 transition-all cursor-pointer shadow-sm active:scale-95 group"
            >
              <Square
                className="group-hover:scale-110 transition-transform"
                size={28}
                fill="currentColor"
              />
              <span className="text-xl font-bold tracking-wide">Selesai</span>
            </button>
          </div>

          {sessionStatus === 'stopped' && onViewResults && (
            <button
              onClick={onViewResults}
              className="h-12 rounded-full bg-primary text-on-primary font-bold shadow-md shadow-primary/20"
            >
              Lihat Hasil
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
