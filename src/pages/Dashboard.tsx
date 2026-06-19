import {useEffect, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Calendar,
  Database,
  HandMetal,
  Play,
  Server,
  TrendingUp,
  Video,
  Watch,
} from 'lucide-react';
import StatusBadge from '../components/ui/StatusBadge';
import {remotionApi} from '../services/remotionApi';
import type {
  DashboardSummary,
  DeviceStatus,
  ExerciseDefinition,
  ExerciseResult,
  ExerciseType,
  FusionSourceState,
  LiveSensorState,
  LiveSensorStatus,
  PatientProfile,
  ResultConfidence,
  SensorRecordsCount,
  SensorSource,
} from '../types/remotion';
import {
  formatDateLabel,
  formatDegrees,
  formatMinutes,
  formatReps,
  getPostureSeverity,
} from '../utils/formatters';

interface DashboardProps {
  activePatientProfile: PatientProfile;
  onNavigate: (route: string) => void;
  onStartSession: (exerciseId: ExerciseType) => void;
}

type LiveSensorKey = 'backend' | 'imu' | 'finger_extension' | 'ai_camera';

const liveSensorIcons = {
  backend: Server,
  imu: Watch,
  finger_extension: HandMetal,
  ai_camera: Video,
} satisfies Record<LiveSensorKey, typeof Watch>;

const liveSensorLabels = {
  backend: 'Backend',
  imu: 'Wearable IMU',
  finger_extension: 'Sensor Finger Extension',
  ai_camera: 'AI Kamera',
} satisfies Record<LiveSensorKey, string>;

const liveSensorStateLabels: Record<LiveSensorState, string> = {
  online: 'Online',
  live: 'Aktif',
  waiting: 'Menunggu data',
  stale: 'Data lama',
  offline: 'Tidak aktif',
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

function translateFeedback(
  feedback: string | null | undefined,
  warning: string | null | undefined,
): string {
  if (warning === 'Posture acceptable') {
    return 'Postur sudah baik. Pertahankan gerakan perlahan dan terkontrol.';
  }

  if (warning === 'Camera frame is unclear') {
    return 'Atur posisi kamera agar bahu dan tubuh bagian atas terlihat jelas.';
  }

  if (warning === 'Body tilt detected') {
    return 'Jaga badan tetap tegak dan hindari miring ke satu sisi.';
  }

  if (warning === 'Shoulder compensation detected') {
    return 'Rilekskan bahu dan lakukan gerakan lebih perlahan.';
  }

  if (warning === 'Shoulder compensation and body tilt detected') {
    return 'Jaga badan tetap tegak dulu, lalu rilekskan bahu.';
  }

  if (!feedback) {
    return 'Umpan balik latihan akan muncul setelah data pemantauan tersedia.';
  }

  return feedback
    .replace('Movement quality is acceptable, but shoulder compensation is still present.', 'Kualitas gerakan cukup baik, tetapi bahu masih ikut terangkat.')
    .replace('Movement baseline data is available. AI webcam posture data is not available yet.', 'Data dasar gerakan tersedia. Data postur AI Kamera belum tersedia.');
}

function getPostureState(warning: string | null | undefined) {
  const text = translatePostureWarning(warning);
  const severity = getPostureSeverity(warning);
  const isWarning = severity === 'warning' || severity === 'high';
  return {text, isWarning};
}

function getDeviceByType(
  devices: DeviceStatus[],
  type: SensorSource,
): DeviceStatus | undefined {
  return devices.find((device) => device.type === type);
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

const fusionSourceLabels: Record<FusionSourceState, string> = {
  live: 'Langsung',
  baseline: 'Data dasar',
  demo: 'Demo',
  pending: 'Menunggu',
  missing: 'Tidak ada',
  not_relevant: 'Tidak relevan',
};

const confidenceLabels: Record<ResultConfidence, string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

const activeExerciseIds: ExerciseType[] = [
  'elbow_flexion',
  'front_arm_raise',
  'side_arm_raise',
  'circular_motion',
  'finger_extension',
];

function formatFusionSourceState(value: FusionSourceState | undefined): string {
  return value ? fusionSourceLabels[value] : 'Menunggu';
}

function formatResultConfidence(value: ResultConfidence | undefined): string {
  return value ? confidenceLabels[value] : 'Menunggu';
}

function formatSensorMode(value: SensorSource): string {
  if (value === 'finger_extension') {
    return 'Finger Extension';
  }

  if (value === 'camera') {
    return 'AI Kamera';
  }

  return 'IMU';
}

function formatLiveSensorState(value: LiveSensorState | undefined): string {
  return value ? liveSensorStateLabels[value] : 'Menunggu data';
}

function getLiveSensorBadgeState(
  value: LiveSensorState | undefined,
): DeviceStatus['state'] {
  if (value === 'online' || value === 'live') {
    return 'connected';
  }

  if (value === 'waiting') {
    return 'calibrating';
  }

  if (value === 'stale') {
    return 'ready';
  }

  return 'disconnected';
}

function formatLiveSensorTime(value: number | null | undefined): string {
  if (!value) {
    return 'Belum ada data';
  }

  return new Date(value).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getLiveSensorDetail(
  state: LiveSensorState | undefined,
  latestExerciseTitle?: string,
): string {
  if (state === 'online') {
    return 'Backend lokal dapat dijangkau.';
  }

  if (state === 'live') {
    return latestExerciseTitle
      ? `Data langsung terakhir untuk ${latestExerciseTitle}.`
      : 'Data langsung baru diterima.';
  }

  if (state === 'stale') {
    return 'Data pernah diterima, tetapi sudah lebih lama dari jendela aktif.';
  }

  if (state === 'offline') {
    return 'Tidak aktif pada mode ini atau backend tidak terhubung.';
  }

  return 'Belum ada data langsung diterima.';
}

function getExerciseShortNote(exercise: ExerciseDefinition): string {
  switch (exercise.id) {
    case 'elbow_flexion':
      return 'Jaga bahu tetap rileks saat menekuk siku.';
    case 'front_arm_raise':
      return 'Angkat lengan perlahan sambil menjaga badan tetap tegak.';
    case 'side_arm_raise':
      return 'Angkat lengan ke samping tanpa memiringkan badan.';
    case 'circular_motion':
      return 'Buat lingkaran kecil dan terkontrol.';
    case 'finger_extension':
      return 'Luruskan jari perlahan sesuai kemampuan.';
    default:
      return exercise.description;
  }
}

function formatBackendModeLabel(mode: string): string {
  return mode === 'api' ? 'Backend' : 'Mock';
}

function formatBackendModeMessage(mode: string): string {
  return mode === 'api'
    ? 'Aplikasi membaca data dari backend lokal.'
    : 'Aplikasi memakai data contoh untuk demo frontend.';
}

export default function Dashboard({
  activePatientProfile,
  onNavigate,
  onStartSession,
}: DashboardProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [exercises, setExercises] = useState<ExerciseDefinition[]>([]);
  const [liveExerciseResult, setLiveExerciseResult] =
    useState<ExerciseResult | null>(null);
  const [sensorRecordsCount, setSensorRecordsCount] =
    useState<SensorRecordsCount | null>(null);
  const [liveSensorStatus, setLiveSensorStatus] =
    useState<LiveSensorStatus | null>(null);
  const [lastPostureRefreshAt, setLastPostureRefreshAt] =
    useState<Date | null>(null);
  const [lastSensorStatusRefreshAt, setLastSensorStatusRefreshAt] =
    useState<Date | null>(null);
  const [posturePollMessage, setPosturePollMessage] =
    useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      try {
        if (isMounted) {
          setIsLoading(true);
          setErrorMessage(null);
        }
        const [dashboardSummary, exerciseCatalog] = await Promise.all([
          remotionApi.getDashboardSummary(
            activePatientProfile.patient_id,
            activePatientProfile.name,
          ),
          remotionApi.getExercises(),
        ]);
        let recordsCount: SensorRecordsCount | null = null;
        let liveStatus: LiveSensorStatus | null = null;

        try {
          recordsCount = await remotionApi.getSensorRecordsCount();
        } catch {
          if (isMounted) {
            setPosturePollMessage(
              'Umpan balik postur tersedia, tetapi jumlah data sensor belum dapat diperbarui.',
            );
          }
        }

        try {
          liveStatus = await remotionApi.getLiveSensorStatus(
            dashboardSummary.patient.patient_id,
          );
        } catch {
          liveStatus = null;
        }

        if (isMounted) {
          setSummary(dashboardSummary);
          setExercises(exerciseCatalog);
          setLiveExerciseResult(dashboardSummary.latest_exercise_result);
          setSensorRecordsCount(recordsCount);
          setLiveSensorStatus(liveStatus);
          setLastPostureRefreshAt(new Date());
          if (liveStatus) {
            setLastSensorStatusRefreshAt(new Date());
          }
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Data dasbor tidak dapat dimuat.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboardData();

    return () => {
      isMounted = false;
    };
  }, [activePatientProfile.name, activePatientProfile.patient_id]);

  useEffect(() => {
    if (!summary) {
      return undefined;
    }

    let isMounted = true;

    async function pollLiveSensorStatus() {
      try {
        const status = await remotionApi.getLiveSensorStatus(
          summary.patient.patient_id,
        );

        if (isMounted) {
          setLiveSensorStatus(status);
          setLastSensorStatusRefreshAt(new Date());
        }
      } catch {
        if (isMounted) {
          setLiveSensorStatus((currentStatus) =>
            currentStatus
              ? {
                  ...currentStatus,
                  backend: {
                    state: 'offline',
                  },
                }
              : currentStatus,
          );
        }
      }
    }

    void pollLiveSensorStatus();
    const intervalId = window.setInterval(pollLiveSensorStatus, 4000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [summary]);

  useEffect(() => {
    if (!summary || summary.backend_mock_mode.mode !== 'api') {
      return undefined;
    }

    let isMounted = true;
    const patientId = summary.patient.patient_id;
    const exerciseType =
      liveExerciseResult?.exercise_type ??
      summary.latest_exercise_result.exercise_type;

    async function pollPostureResult() {
      try {
        const result = await remotionApi.getExerciseResult(patientId, exerciseType);
        let recordsCount: SensorRecordsCount | null = null;

        try {
          recordsCount = await remotionApi.getSensorRecordsCount();
        } catch {
          recordsCount = null;
        }

        if (isMounted) {
          setLiveExerciseResult(result);
          if (recordsCount) {
            setSensorRecordsCount(recordsCount);
          }
          setLastPostureRefreshAt(new Date());
          setPosturePollMessage(null);
        }
      } catch {
        if (isMounted) {
          setPosturePollMessage(
            'Menunggu pembaruan postur dari backend. Pastikan backend dan AI Kamera berjalan.',
          );
        }
      }
    }

    void pollPostureResult();
    const intervalId = window.setInterval(pollPostureResult, 2000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, [
    liveExerciseResult?.exercise_type,
    summary,
  ]);

  if (errorMessage) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12">
        <div className="bg-error-container/80 border border-[#ffb4ab] rounded-3xl p-8 shadow-soft">
          <h2 className="text-2xl font-bold text-on-error-container mb-3">
            Data dasbor tidak tersedia
          </h2>
          <p className="text-base text-on-error-container/90">
            {errorMessage}
          </p>
        </div>
      </div>
    );
  }

  if (isLoading || !summary) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12 text-on-surface-variant">
        Memuat dasbor...
      </div>
    );
  }

  const firstName = summary.patient.name.split(' ')[0];
  const todayLabel = formatDateLabel(new Date().toISOString());
  const todaysExercise =
    exercises.find(
      (exercise) => exercise.id === summary.session_state.exercise_type,
    ) ?? exercises[0];
  const latestResult = liveExerciseResult ?? summary.latest_exercise_result;
  const postureState = getPostureState(latestResult.posture_warning);
  const movementQuality = latestResult.movement_quality_score;
  const cameraDevice = getDeviceByType(summary.device_status, 'camera');
  const dataSources = latestResult.data_sources ?? {};
  const postureRecordLabel =
    sensorRecordsCount === null
      ? 'Jumlah data postur belum dimuat'
      : `${sensorRecordsCount.posture_records} data postur diterima`;
  const hasAiPostureFeedback =
    dataSources.posture === 'live' ||
    (summary.backend_mock_mode.mode === 'mock' && dataSources.posture === 'demo');
  const aiRefreshLabel = formatRefreshTime(lastPostureRefreshAt);
  const activeExercises = exercises.filter((exercise) =>
    activeExerciseIds.includes(exercise.id),
  );
  const latestExerciseTitle =
    exercises.find((exercise) => exercise.id === latestResult.exercise_type)
      ?.title ?? latestResult.exercise_type;
  const getExerciseTitle = (exerciseType: ExerciseType | null | undefined) =>
    exerciseType
      ? exercises.find((exercise) => exercise.id === exerciseType)?.title ??
        exerciseType
      : undefined;
  const backendLiveState: LiveSensorState =
    liveSensorStatus?.backend.state ??
    (summary.backend_mock_mode.mode === 'api' ? 'waiting' : 'offline');
  const liveSensorItems: Array<{
    key: LiveSensorKey;
    state: LiveSensorState;
    detail: string;
    meta: string;
  }> = [
    {
      key: 'backend',
      state: backendLiveState,
      detail: getLiveSensorDetail(backendLiveState),
      meta:
        backendLiveState === 'online'
          ? `Cek terakhir ${formatRefreshTime(lastSensorStatusRefreshAt)}`
          : 'Backend tidak dipakai untuk mode mock atau belum terhubung.',
    },
    {
      key: 'imu',
      state: liveSensorStatus?.imu.state ?? 'waiting',
      detail: getLiveSensorDetail(
        liveSensorStatus?.imu.state,
        getExerciseTitle(liveSensorStatus?.imu.latest_exercise_type),
      ),
      meta: `Terakhir diterima: ${formatLiveSensorTime(
        liveSensorStatus?.imu.last_received_at_ms,
      )}`,
    },
    {
      key: 'finger_extension',
      state: liveSensorStatus?.finger_extension.state ?? 'waiting',
      detail: getLiveSensorDetail(
        liveSensorStatus?.finger_extension.state,
        getExerciseTitle(liveSensorStatus?.finger_extension.latest_exercise_type),
      ),
      meta: `Terakhir diterima: ${formatLiveSensorTime(
        liveSensorStatus?.finger_extension.last_received_at_ms,
      )}`,
    },
    {
      key: 'ai_camera',
      state: liveSensorStatus?.ai_camera.state ?? 'waiting',
      detail: getLiveSensorDetail(
        liveSensorStatus?.ai_camera.state,
        getExerciseTitle(liveSensorStatus?.ai_camera.latest_exercise_type),
      ),
      meta: `Terakhir diterima: ${formatLiveSensorTime(
        liveSensorStatus?.ai_camera.last_received_at_ms,
      )}`,
    },
  ];

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-10">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-on-background">
            Halo, {firstName}
          </h2>
          <p className="text-lg text-on-surface-variant mt-3 max-w-2xl leading-relaxed">
            Pemantauan latihan siap membantu sesi hari ini.
          </p>
        </div>
        <div className="hidden md:block">
          <p className="text-base font-semibold text-primary">{todayLabel}</p>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-surface-container-low rounded-3xl p-6 shadow-soft relative overflow-hidden group border border-outline-variant/20">
          <div className="relative z-10 flex flex-col h-full justify-between items-start gap-5">
            <div className="flex flex-row w-full justify-between items-start gap-4">
              <div>
                <div className="flex items-center gap-2 text-primary mb-3">
                  <Calendar size={20} className="stroke-[2.5px]" />
                  <span className="text-sm font-bold uppercase tracking-widest text-[#00685d]">
                    Latihan Hari Ini
                  </span>
                </div>
                <h3 className="text-3xl font-bold text-on-surface mb-3 tracking-tight">
                  Rencana latihan aktif
                </h3>
                <p className="text-base text-on-surface-variant max-w-md leading-relaxed">
                  {todaysExercise
                    ? `Rekomendasi berikutnya: ${todaysExercise.title}, ${formatMinutes(todaysExercise.estimated_duration_minutes)}.`
                    : 'Data katalog latihan sedang dimuat.'}
                </p>
              </div>
              <div className="w-16 h-16 bg-surface rounded-2xl flex items-center justify-center shadow-sm shrink-0 text-tertiary">
                <Activity size={32} strokeWidth={2} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
              {activeExercises.map((exercise) => (
                <button
                  key={exercise.id}
                  onClick={() => onStartSession(exercise.id)}
                  className="text-left bg-surface rounded-2xl p-4 border border-outline-variant/20 hover:bg-surface-container-lowest transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold text-on-surface">
                        {exercise.title}
                      </p>
                      <p className="text-xs text-on-surface-variant mt-1 leading-snug">
                        {getExerciseShortNote(exercise)}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-primary bg-primary-container/25 rounded-full px-3 py-1 whitespace-nowrap">
                      {exercise.target_reps} repetisi
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-[11px] font-bold text-on-surface-variant">
                      {formatSensorMode(exercise.primary_sensor)}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-[11px] font-bold text-on-surface-variant">
                      {formatMinutes(exercise.estimated_duration_minutes)}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {todaysExercise && (
              <button
                onClick={() => onStartSession(todaysExercise.id)}
                className="w-full sm:w-auto bg-primary text-on-primary hover:bg-surface-tint h-14 px-8 rounded-full text-lg font-semibold flex items-center justify-center gap-3 transition-all active:scale-95 shadow-md shadow-primary/20"
              >
                <Play size={20} fill="currentColor" />
                Mulai Latihan
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface-container-lowest rounded-3xl p-8 shadow-soft border border-outline-variant/30 flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h4 className="text-xl font-bold text-on-surface tracking-tight">
              Status Perangkat
            </h4>
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-outline">
              <Database size={20} />
            </div>
          </div>

          <ul className="flex flex-col gap-4">
            {liveSensorItems.map((item) => {
              const Icon = liveSensorIcons[item.key];

              return (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-3 p-4 bg-surface-container-low rounded-2xl"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-tertiary-container/20 rounded-full flex items-center justify-center text-tertiary">
                      <Icon size={24} />
                    </div>
                    <div>
                      <span className="text-base font-semibold text-on-surface">
                        {liveSensorLabels[item.key]}
                      </span>
                      <p className="text-xs text-on-surface-variant mt-1 max-w-[13rem] leading-snug">
                        {item.detail}
                      </p>
                      <p className="text-[11px] text-on-surface-variant/80 mt-1 max-w-[13rem] leading-snug">
                        {item.meta}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    state={getLiveSensorBadgeState(item.state)}
                    label={formatLiveSensorState(item.state)}
                  />
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-on-surface-variant mt-4 leading-relaxed">
            Status aktif dihitung dari data sensor yang diterima dalam 30 detik
            terakhir. Data dasar/demo tidak dihitung sebagai sensor langsung.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-soft border border-outline-variant/30">
          <div className="flex items-center justify-between mb-5">
            <h4 className="text-lg font-bold text-on-surface">
              Mode Data
            </h4>
            <Server size={22} className="text-primary" />
          </div>
          <span className="inline-flex px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-sm font-bold uppercase tracking-wide">
            {formatBackendModeLabel(summary.backend_mock_mode.mode)}
          </span>
          <p className="text-sm text-on-surface-variant leading-relaxed mt-4">
            {formatBackendModeMessage(summary.backend_mock_mode.mode)}
          </p>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-soft border border-outline-variant/30">
          <div className="flex items-center justify-between mb-5">
            <h4 className="text-lg font-bold text-on-surface">
              Hasil Terbaru
            </h4>
            <TrendingUp size={22} className="text-primary" />
          </div>
          <p className="text-3xl font-bold text-primary">
            {formatReps(
              latestResult.valid_repetition,
              latestResult.total_repetition,
            )}
          </p>
          <p className="text-sm text-on-surface-variant mt-2">
            Repetisi valid, rata-rata ROM {formatDegrees(latestResult.average_rom)}
          </p>
          <button
            onClick={() => onNavigate('results')}
            className="mt-5 h-10 px-5 rounded-full bg-primary text-on-primary text-sm font-bold"
          >
            Lihat Hasil
          </button>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-6 shadow-soft border border-outline-variant/30">
          <div className="flex items-center justify-between mb-5">
            <h4 className="text-lg font-bold text-on-surface">
              Kualitas Gerakan
            </h4>
            <BrainCircuit size={22} className="text-primary" />
          </div>
          <p className="text-4xl font-bold text-primary">
            {movementQuality}
            <span className="text-xl text-on-surface-variant">/100</span>
          </p>
          <div className="w-full bg-surface-container-high h-3 rounded-full mt-5 overflow-hidden">
            <div
              className="bg-primary h-full rounded-full"
              style={{width: `${movementQuality}%`}}
            ></div>
          </div>
        </div>

        <div className={`rounded-3xl p-6 shadow-soft border ${postureState.isWarning ? 'bg-error-container/80 border-[#ffb4ab]' : 'bg-surface-container-lowest border-outline-variant/30'}`}>
          <div className="flex items-center justify-between mb-5">
            <h4 className={`text-lg font-bold ${postureState.isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
              Status Postur
            </h4>
            {postureState.isWarning ? (
              <AlertTriangle size={22} className="text-on-error-container" />
            ) : (
              <Activity size={22} className="text-primary" />
            )}
          </div>
          <p className={`text-base font-bold ${postureState.isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
            {postureState.text}
          </p>
          <p className={`text-sm mt-2 ${postureState.isWarning ? 'text-on-error-container/90' : 'text-on-surface-variant'}`}>
            Tampilan kamera:{' '}
            {summary.posture_warning.valid_camera_frame ? 'jelas' : 'belum jelas'}
          </p>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-3xl p-6 shadow-soft border border-outline-variant/30 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="text-2xl font-bold text-on-surface tracking-tight">
              Ringkasan Sumber Data
            </h3>
            <p className="text-sm text-on-surface-variant mt-1">
              Sumber data yang dipakai backend untuk hasil latihan terakhir.
            </p>
          </div>
          <span className="px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-sm font-bold">
            Kepercayaan {formatResultConfidence(latestResult.result_confidence)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              IMU
            </p>
            <p className="text-lg font-bold text-on-surface mt-2">
              {formatFusionSourceState(dataSources.imu)}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Finger Extension
            </p>
            <p className="text-lg font-bold text-on-surface mt-2">
              {formatFusionSourceState(dataSources.finger_extension)}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              AI Kamera/Postur
            </p>
            <p className="text-lg font-bold text-on-surface mt-2">
              {formatFusionSourceState(dataSources.posture)}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Kepercayaan Hasil
            </p>
            <p className="text-lg font-bold text-on-surface mt-2">
              {formatResultConfidence(latestResult.result_confidence)}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-3xl p-8 shadow-soft border border-outline-variant/30 flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-primary mb-3">
              <Video size={22} />
              <span className="text-sm font-bold uppercase tracking-widest text-[#00685d]">
                Analisis Postur AI Kamera
              </span>
            </div>
            <h3 className="text-3xl font-bold text-on-surface tracking-tight">
              Pemantauan postur AI Kamera
            </h3>
            <p className="text-base text-on-surface-variant mt-3 max-w-3xl leading-relaxed">
              Dasbor membaca hasil postur dari backend. AI Kamera membantu
              memantau postur, sementara IMU dan sensor Finger Extension masih
              dapat tampil sebagai data dasar/demo saat perangkat belum aktif.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge state={cameraDevice?.state ?? 'disconnected'} />
            <span className="px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-sm font-bold">
              {formatBackendModeLabel(summary.backend_mock_mode.mode)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface-container-low rounded-2xl p-5">
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              Latihan Saat Ini
            </p>
            <p className="text-xl font-bold text-on-surface mt-2">
              {latestExerciseTitle}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-5">
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              Kualitas Gerakan
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {movementQuality}
              <span className="text-base text-on-surface-variant">/100</span>
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-5">
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              Status Kamera/Postur
            </p>
            <p className="text-base font-semibold text-on-surface mt-2">
              {hasAiPostureFeedback
                ? `Aktif: ${postureRecordLabel}`
                : 'Menunggu umpan balik postur AI Kamera'}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-5">
            <p className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
              Pembaruan Tampilan Terakhir
            </p>
            <p className="text-base font-semibold text-on-surface mt-2">
              {aiRefreshLabel}
            </p>
          </div>
        </div>

        <div className={`rounded-2xl p-5 border ${postureState.isWarning ? 'bg-error-container/80 border-[#ffb4ab]' : 'bg-surface-container-low border-outline-variant/30'}`}>
          <p className={`text-lg font-bold ${postureState.isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
            {postureState.text}
          </p>
          <p className={`text-sm mt-2 leading-relaxed ${postureState.isWarning ? 'text-on-error-container/90' : 'text-on-surface-variant'}`}>
            {translateFeedback(latestResult.feedback, latestResult.posture_warning)}
          </p>
          {posturePollMessage && (
            <p className="text-sm font-semibold text-on-surface-variant mt-3">
              {posturePollMessage}
            </p>
          )}
          <p className="text-xs text-on-surface-variant mt-4">
            Fitur ini membantu memantau latihan dan tidak menggantikan evaluasi fisioterapis.
          </p>
        </div>
      </section>
    </div>
  );
}
