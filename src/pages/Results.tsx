import {useEffect, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Gauge,
  HandMetal,
  RotateCw,
  TrendingUp,
} from 'lucide-react';
import MetricCard from '../components/ui/MetricCard';
import {exerciseDefinitions} from '../data/exercises';
import {remotionApi} from '../services/remotionApi';
import type {
  BackendSessionResult,
  CurrentSessionResult,
  ExerciseResult,
  ExerciseType,
  FusionSourceState,
  PatientProfile,
  ResultConfidence,
  SessionPostureSummary,
} from '../types/remotion';
import {formatDegrees, formatPercent} from '../utils/formatters';

interface ResultsProps {
  activePatientProfile: PatientProfile;
  selectedExerciseId: ExerciseType;
  currentSessionResult?: CurrentSessionResult | null;
  onSelectExercise?: (exerciseId: ExerciseType) => void;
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

function formatFusionSourceState(value: FusionSourceState | undefined): string {
  return value ? fusionSourceLabels[value] : 'Menunggu';
}

function formatResultConfidence(value: ResultConfidence | undefined): string {
  return value ? confidenceLabels[value] : 'Menunggu';
}

function formatScore(value: number | null | undefined): string {
  return typeof value === 'number' ? `${value}/100` : 'Tidak tersedia';
}

function formatNullableDegrees(value: number | null): string {
  return typeof value === 'number' ? formatDegrees(value) : 'Tidak tersedia';
}

function getExtensionPercent(
  result: ExerciseResult | CurrentSessionResult,
): number | null {
  if ('extension_percent' in result && typeof result.extension_percent === 'number') {
    return result.extension_percent;
  }

  return null;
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

function buildRecommendation(result: ExerciseResult | CurrentSessionResult): string {
  const warning = result.posture_warning?.toLowerCase() ?? '';

  if (warning.includes('unclear')) {
    return 'Atur posisi kamera atau pencahayaan sebelum memakai umpan balik postur.';
  }

  if (warning.includes('detected')) {
    return 'Ulangi gerakan perlahan dan jaga postur tetap rileks saat latihan.';
  }

  if (
    typeof result.movement_quality_score === 'number' &&
    result.movement_quality_score >= 80
  ) {
    return 'Lanjutkan gerakan perlahan dan terkontrol dengan pengaturan pemantauan saat ini.';
  }

  return 'Gunakan umpan balik AI Kamera sebagai bantuan pemantauan. Repetisi, ROM, dan Finger Extension membutuhkan sensor perangkat keras.';
}

function getMainIssueFromWarning(warning: string | null | undefined): string {
  const warningText = warning?.toLowerCase() ?? '';

  if (warningText.includes('camera') || warningText.includes('unclear')) {
    return 'Tampilan kamera belum jelas.';
  }

  if (warningText.includes('body tilt')) {
    return warningText.includes('shoulder')
      ? 'Badan miring menjadi perhatian utama, disertai bahu ikut terangkat.'
      : 'Badan miring menjadi perhatian utama.';
  }

  if (warningText.includes('shoulder')) {
    return 'Bahu ikut terangkat saat gerakan.';
  }

  if (warningText.includes('acceptable')) {
    return 'Tidak ada masalah postur besar yang terlihat.';
  }

  return 'Menunggu lebih banyak data postur.';
}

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
      return warning || 'Belum ada catatan peringatan';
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
    return 'Jaga badan tetap tegak. Hindari miring ke satu sisi.';
  }

  if (warning === 'Shoulder compensation detected') {
    return 'Rilekskan bahu. Coba lakukan gerakan lebih perlahan.';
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

function buildPatientSummary(
  result: ExerciseResult | CurrentSessionResult,
  postureSummary: SessionPostureSummary | undefined,
  isCurrentSessionResult: boolean,
) {
  const qualityText = postureSummary
    ? `${postureSummary.posture_quality_percent}%`
    : formatScore(result.movement_quality_score);
  const mainIssue = postureSummary?.main_posture_note ?? getMainIssueFromWarning(result.posture_warning);
  const didWell =
    postureSummary && postureSummary.acceptable_count > 0
      ? `Postur baik terbaca pada ${postureSummary.acceptable_count} pemeriksaan kamera.`
      : result.posture_warning === 'Posture acceptable'
        ? 'Postur tetap stabil selama pemantauan.'
        : 'Alur pemantauan latihan sudah selesai.';

  let improveNext = 'Pertahankan gerakan perlahan dan terkontrol.';

  if (postureSummary) {
    if (postureSummary.unclear_frame_count > 0) {
      improveNext = 'Posisikan kamera agar bahu dan tubuh bagian atas terlihat jelas.';
    } else if (postureSummary.body_tilt_count > 0) {
      improveNext = 'Coba jaga badan tetap tegak selama gerakan.';
    } else if (postureSummary.shoulder_compensation_count > 0) {
      improveNext = 'Rilekskan bahu sebelum setiap repetisi.';
    }
  } else {
    const issue = getMainIssueFromWarning(result.posture_warning).toLowerCase();

    if (issue.includes('kamera')) {
      improveNext = 'Posisikan kamera agar bahu dan tubuh bagian atas terlihat jelas.';
    } else if (issue.includes('miring')) {
      improveNext = 'Coba jaga badan tetap tegak selama gerakan.';
    } else if (issue.includes('bahu')) {
      improveNext = 'Rilekskan bahu sebelum setiap repetisi.';
    }
  }

  const plainSummary = isCurrentSessionResult
    ? result.exercise_type === 'finger_extension'
      ? `Kualitas postur hari ini ${qualityText}. ${improveNext} Repetisi Finger Extension dan indikator ekstensi mengikuti flex sensor jika tersedia. ROM lengan membutuhkan sensor IMU.`
      : `Kualitas postur hari ini ${qualityText}. ${improveNext} Repetisi dan ROM mengikuti sensor IMU jika tersedia dalam sesi ini. Finger Extension membutuhkan flex sensor.`
    : `Ini adalah hasil demo atau data dasar backend terbaru. ${improveNext} Periksa label sumber data sebelum menganggap angka sebagai data sensor langsung.`;

  return {
    qualityText,
    mainIssue,
    didWell,
    improveNext,
    plainSummary,
  };
}

function isMissingResultError(error: unknown): boolean {
  return error instanceof Error && error.message.includes('404');
}

export default function Results({
  activePatientProfile,
  selectedExerciseId,
  currentSessionResult,
  onSelectExercise,
}: ResultsProps) {
  const [activeExerciseId, setActiveExerciseId] =
    useState<ExerciseType>(selectedExerciseId);
  const [latestResult, setLatestResult] = useState<ExerciseResult | null>(null);
  const [officialSessionResult, setOfficialSessionResult] =
    useState<CurrentSessionResult | null>(null);
  const [sessionResultMessage, setSessionResultMessage] =
    useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);

  useEffect(() => {
    setActiveExerciseId(selectedExerciseId);
  }, [selectedExerciseId]);

  useEffect(() => {
    let isMounted = true;

    async function loadOfficialSessionResult() {
      if (currentSessionResult?.is_temporary_fallback) {
        setOfficialSessionResult(null);
        setSessionResultMessage(
          'Hasil resmi sesi belum bisa diambil dari backend. Data sementara tidak ditampilkan sebagai hasil resmi.',
        );
        return;
      }

      if (currentSessionResult?.patient_id !== activePatientProfile.patient_id) {
        setOfficialSessionResult(null);
        setSessionResultMessage(null);
        return;
      }

      if (!currentSessionResult?.session_id) {
        setOfficialSessionResult(null);
        setSessionResultMessage(null);
        return;
      }

      try {
        const result = await remotionApi.getBackendSessionResult(
          currentSessionResult.patient_id,
          currentSessionResult.session_id,
        );

        if (isMounted) {
          setOfficialSessionResult(
            backendSessionResultToCurrentSessionResult(
              result,
              currentSessionResult.posture_summary,
            ),
          );
          setSessionResultMessage(null);
        }
      } catch {
        if (isMounted) {
          setOfficialSessionResult(null);
          setSessionResultMessage(
            'Hasil resmi sesi belum bisa diambil dari backend. Data sementara ditampilkan sebagai pratinjau.',
          );
        }
      }
    }

    void loadOfficialSessionResult();

    return () => {
      isMounted = false;
    };
  }, [activePatientProfile.patient_id, currentSessionResult]);

  useEffect(() => {
    let isMounted = true;

    async function loadResult() {
      try {
        if (isMounted) {
          setIsLoading(true);
          setErrorMessage(null);
          setEmptyMessage(null);
        }

        const result = await remotionApi.getExerciseResult(
          activePatientProfile.patient_id,
          activeExerciseId,
        );

        if (isMounted) {
          setLatestResult(result);
        }
      } catch (error) {
        if (isMounted) {
          setLatestResult(null);
          if (isMissingResultError(error)) {
            setEmptyMessage('Belum ada hasil untuk latihan ini.');
          } else {
            setErrorMessage(
              error instanceof Error
                ? error.message
                : 'Hasil latihan tidak dapat dimuat.',
            );
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadResult();

    return () => {
      isMounted = false;
    };
  }, [activeExerciseId, activePatientProfile.patient_id]);

  function handleSelectExercise(exerciseId: ExerciseType) {
    setActiveExerciseId(exerciseId);
    onSelectExercise?.(exerciseId);
  }

  const activeExercise =
    exerciseDefinitions.find((definition) => definition.id === activeExerciseId) ??
    exerciseDefinitions[0];
  const preferredSessionResult =
    officialSessionResult ??
    (currentSessionResult?.is_backend_session_result &&
    currentSessionResult.patient_id === activePatientProfile.patient_id &&
    !currentSessionResult.is_temporary_fallback
      ? currentSessionResult
      : null);
  const currentSessionForExercise =
    preferredSessionResult?.exercise_type === activeExerciseId
      ? preferredSessionResult
      : null;
  const displayResult = currentSessionForExercise;
  const isCurrentSessionResult = Boolean(currentSessionForExercise);

  const exerciseSelector = (
    <section className="bg-surface-container-lowest rounded-3xl p-4 border border-outline-variant/30 shadow-soft">
      <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-3">
        Pilih hasil latihan
      </p>
      <div className="flex flex-wrap gap-2">
        {exerciseDefinitions.map((exercise) => {
          const isActive = exercise.id === activeExerciseId;

          return (
            <button
              key={exercise.id}
              onClick={() => handleSelectExercise(exercise.id)}
              aria-pressed={isActive}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                isActive
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-variant'
              }`}
            >
              {exercise.title}
            </button>
          );
        })}
      </div>
    </section>
  );

  if (!currentSessionForExercise) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-6 w-full max-w-6xl mx-auto">
        <div>
          <h1 className="text-4xl md:text-5xl font-bold text-on-background tracking-tight mb-2">
            Hasil Sesi Saat Ini
          </h1>
          <p className="text-lg text-on-surface-variant">
            Belum ada hasil sesi resmi untuk latihan ini.
          </p>
          <span className="inline-flex mt-4 px-4 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant text-sm font-bold">
            Sumber hasil: Menunggu sesi backend resmi
          </span>
          {sessionResultMessage && (
            <p className="text-sm font-semibold text-on-surface-variant mt-2">
              {sessionResultMessage}
            </p>
          )}
        </div>
        {exerciseSelector}
        <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-4">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Hasil Demo/Backend Terakhir
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Data ini hanya referensi demo atau baseline backend. Nilai ini
              tidak dicampur ke hasil sesi resmi yang sedang ditunggu.
            </p>
            <span className="inline-flex mt-3 px-4 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant text-sm font-bold">
              Sumber hasil: Data demo/baseline
            </span>
          </div>
          {isLoading ? (
            <p className="text-sm text-on-surface-variant">Memuat hasil referensi...</p>
          ) : errorMessage ? (
            <p className="text-sm font-semibold text-on-surface-variant">
              {errorMessage}
            </p>
          ) : latestResult ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
              <div className="bg-surface-container-low rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Repetisi Valid
                </p>
                <p className="text-xl font-bold text-on-surface mt-2">
                  {latestResult.valid_repetition}/{latestResult.total_repetition}
                </p>
              </div>
              <div className="bg-surface-container-low rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  ROM
                </p>
                <p className="text-xl font-bold text-on-surface mt-2">
                  {formatDegrees(latestResult.average_rom)}
                </p>
              </div>
              <div className="bg-surface-container-low rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Ekstensi
                </p>
                <p className="text-xl font-bold text-on-surface mt-2">
                  {latestResult.extension_force_indicator == null
                    ? 'Tidak tersedia'
                    : latestResult.extension_force_indicator.toFixed(1)}
                </p>
              </div>
              <div className="bg-surface-container-low rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Kualitas
                </p>
                <p className="text-xl font-bold text-on-surface mt-2">
                  {latestResult.movement_quality_score}/100
                </p>
              </div>
              <div className="bg-surface-container-low rounded-2xl p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Postur
                </p>
                <p className="text-sm font-semibold text-on-surface mt-2">
                  {translatePostureWarning(latestResult.posture_warning)}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">
              {emptyMessage ?? 'Belum ada hasil referensi untuk latihan ini.'}
            </p>
          )}
        </section>
      </div>
    );
  }

  const exercise = activeExercise;
  const extensionPercent = getExtensionPercent(displayResult);
  const extensionPercentLabel =
    extensionPercent === null
      ? 'Tidak tersedia'
      : `${extensionPercent.toFixed(1)}%`;
  const extensionForceLabel =
    displayResult.extension_force_indicator === null
      ? 'Tidak tersedia'
      : displayResult.extension_force_indicator.toFixed(1);
  const scoreBreakdown = displayResult.score_breakdown ?? {};
  const dataSources = displayResult.data_sources ?? {};
  const postureSummary =
    translatePostureWarning(displayResult.posture_warning);
  const recommendation = buildRecommendation(displayResult);
  const currentPostureSummary = currentSessionForExercise?.posture_summary;
  const patientSummary = buildPatientSummary(
    displayResult,
    currentPostureSummary,
    isCurrentSessionResult,
  );
  const isTemporaryDisplayed = Boolean(
    currentSessionForExercise?.is_temporary_fallback,
  );
  const currentSessionLabel = isTemporaryDisplayed
    ? 'Hasil resmi sesi belum bisa diambil dari backend. Data sementara ditampilkan sebagai pratinjau.'
    : currentSessionForExercise?.is_backend_session_result
    ? 'Hasil ini tersimpan sebagai hasil sesi backend resmi.'
      : 'Hasil ini berasal dari sesi saat ini. AI Kamera hanya membantu umpan balik postur. Repetisi, ROM, dan Finger Extension membutuhkan sensor perangkat keras.';
  const resultSourceLabel = isCurrentSessionResult
    ? !isTemporaryDisplayed && currentSessionForExercise?.is_backend_session_result
      ? 'Sumber hasil: Sesi backend resmi'
      : 'Sumber hasil: Pratinjau sementara'
    : 'Sumber hasil: Data demo/baseline';

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div>
        <h1 className="text-4xl md:text-5xl font-bold text-on-background tracking-tight mb-2">
          {isCurrentSessionResult
            ? 'Hasil Sesi Saat Ini'
            : 'Hasil Demo/Backend Terakhir'}
        </h1>
        <p className="text-lg text-on-surface-variant">
          {isCurrentSessionResult
            ? currentSessionLabel
            : `Menampilkan hasil backend terbaru untuk ${exercise.title}. Label sumber data menunjukkan apakah nilai berasal dari data langsung, data dasar/demo, menunggu, atau tidak relevan.`}
        </p>
        <span
          className={`inline-flex mt-4 px-4 py-1.5 rounded-full text-sm font-bold ${
            currentSessionForExercise?.is_temporary_fallback
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-primary-container/25 text-primary'
          }`}
        >
          {resultSourceLabel}
        </span>
        {isCurrentSessionResult && currentSessionForExercise?.session_id && (
          <p className="text-sm font-semibold text-on-surface-variant mt-2">
            ID Sesi: {currentSessionForExercise.session_id}
          </p>
        )}
        {isCurrentSessionResult && currentSessionForExercise?.duration_seconds !== undefined && (
          <p className="text-sm text-on-surface-variant mt-1">
            Durasi sesi: {currentSessionForExercise.duration_seconds} detik
          </p>
        )}
        {(sessionResultMessage || currentSessionForExercise?.backend_warning) && (
          <p className="text-sm font-semibold text-on-surface-variant mt-2">
            {sessionResultMessage ?? currentSessionForExercise?.backend_warning}
          </p>
        )}
      </div>

      {exerciseSelector}

      {isCurrentSessionResult && currentSessionForExercise && (
        <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Metadata Sesi
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Ringkasan identitas hasil sesi yang sedang ditampilkan.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                ID Sesi
              </p>
              <p className="text-sm font-bold text-on-surface mt-2 break-all">
                {currentSessionForExercise.session_id ?? 'Tidak tersedia'}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Durasi latihan
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {currentSessionForExercise.duration_seconds ?? 0} detik
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Jenis latihan
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {exercise.title}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Tingkat keyakinan
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatResultConfidence(currentSessionForExercise.result_confidence)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                IMU
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(currentSessionForExercise.data_sources.imu)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Finger Extension
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(
                  currentSessionForExercise.data_sources.finger_extension,
                )}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                AI Kamera
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(currentSessionForExercise.data_sources.posture)}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            Ringkasan Latihan Hari Ini
          </h2>
          <p className="text-base text-on-surface-variant mt-2 leading-relaxed">
            {patientSummary.plainSummary}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Kualitas postur keseluruhan
            </p>
            <p className="text-2xl font-bold text-primary mt-2">
              {patientSummary.qualityText}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Hal yang perlu diperhatikan
            </p>
            <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
              {patientSummary.mainIssue}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Hal yang sudah baik
            </p>
            <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
              {patientSummary.didWell}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Perbaikan berikutnya
            </p>
            <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
              {patientSummary.improveNext}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-sm font-bold text-on-surface">AI Kamera</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Membantu memantau postur.
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-sm font-bold text-on-surface">IMU</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Dibutuhkan untuk repetisi dan ROM.
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-sm font-bold text-on-surface">Flex sensor</p>
            <p className="text-xs text-on-surface-variant mt-1">
              Dibutuhkan untuk Finger Extension.
            </p>
          </div>
        </div>
        <p className="text-xs font-semibold text-on-surface-variant leading-relaxed">
          AI Kamera membantu memantau postur. Repetisi dan ROM membutuhkan data sensor IMU. Latihan Finger Extension membutuhkan data flex sensor.
        </p>
      </section>

      <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
        <div>
          <h2 className="text-2xl font-bold text-on-surface tracking-tight">
            Ringkasan pemantauan latihan
          </h2>
          <p className="text-sm text-on-surface-variant mt-1">
            {isCurrentSessionResult
              ? 'Ringkasan prototipe untuk sesi saat ini.'
              : 'Ringkasan prototipe untuk hasil backend terbaru, bukan hitungan sesi langsung.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Rata-rata kualitas gerakan
            </p>
            <p className="text-2xl font-bold text-primary mt-2">
              {formatScore(displayResult.movement_quality_score)}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Total repetisi valid
            </p>
            <p className="text-2xl font-bold text-primary mt-2">
              {displayResult.valid_repetition}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Target/rekaman repetisi
            </p>
            <p className="text-2xl font-bold text-primary mt-2">
              {displayResult.valid_repetition}/{displayResult.total_repetition}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Ringkasan postur
            </p>
            <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
              {postureSummary}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
              Saran sederhana
            </p>
            <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
              {recommendation}
            </p>
          </div>
        </div>
      </section>

      {isCurrentSessionResult && currentPostureSummary && (
        <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Insight Postur AI
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Insight postur AI untuk sesi ini. Fitur ini membantu memantau latihan dan tidak menggantikan evaluasi fisioterapis.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Kualitas postur
              </p>
              <p className="text-2xl font-bold text-primary mt-2">
                {formatPercent(currentPostureSummary.posture_quality_percent)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Masalah utama
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
                {currentPostureSummary.dominant_posture_issue}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Keandalan kamera
              </p>
              <p className="text-2xl font-bold text-primary mt-2">
                {formatPercent(currentPostureSummary.camera_reliability_percent)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Konsistensi
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
                {currentPostureSummary.posture_consistency_level}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Gambar dianalisis
              </p>
              <p className="text-2xl font-bold text-primary mt-2">
                {currentPostureSummary.total_ai_frames}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4 md:col-span-2 xl:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Saran utama
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2 leading-snug">
                {currentPostureSummary.main_patient_advice}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs text-on-surface-variant">Postur baik</p>
              <p className="text-lg font-bold text-on-surface">
                {currentPostureSummary.acceptable_count}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs text-on-surface-variant">Bahu</p>
              <p className="text-lg font-bold text-on-surface">
                {currentPostureSummary.shoulder_compensation_count}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs text-on-surface-variant">Badan miring</p>
              <p className="text-lg font-bold text-on-surface">
                {currentPostureSummary.body_tilt_count}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs text-on-surface-variant">Kamera belum jelas</p>
              <p className="text-lg font-bold text-on-surface">
                {currentPostureSummary.unclear_frame_count}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs text-on-surface-variant">Gabungan</p>
              <p className="text-lg font-bold text-on-surface">
                {currentPostureSummary.combined_issue_count}
              </p>
            </div>
          </div>
          <p className="text-xs font-semibold text-on-surface-variant leading-relaxed">
            AI Kamera membantu memantau postur. Repetisi dan ROM membutuhkan data sensor IMU. Latihan Finger Extension membutuhkan data flex sensor.
          </p>
        </section>
      )}

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-6">
        <MetricCard
          label="Repetisi Valid"
          value={String(displayResult.valid_repetition)}
          icon={<RotateCw size={20} />}
          progressPercent={
            displayResult.total_repetition > 0
              ? (displayResult.valid_repetition / displayResult.total_repetition) *
                100
              : 0
          }
        />
        <MetricCard
          label="Total Repetisi"
          value={String(displayResult.total_repetition)}
          icon={<RotateCw size={20} />}
        />
        <MetricCard
          label="Rata-rata ROM"
          value={formatNullableDegrees(displayResult.average_rom)}
          icon={<Gauge size={20} />}
        />
        <MetricCard
          label="Persentase Ekstensi"
          value={extensionPercentLabel}
          detail={
            extensionPercent === null
              ? 'Tersedia saat flex sensor sesi ini mengirim data'
              : 'Dari flex sensor sesi saat ini'
          }
          icon={<HandMetal size={20} />}
        />
        <MetricCard
          label="Indikator Ekstensi"
          value={extensionForceLabel}
          detail={
            displayResult.extension_force_indicator === null
              ? 'Tidak diukur untuk latihan ini'
              : 'Indikator prototipe'
          }
          icon={<HandMetal size={20} />}
        />
        <MetricCard
          label="Kualitas"
          value={formatScore(displayResult.movement_quality_score)}
          icon={<TrendingUp size={20} />}
          progressPercent={
            typeof displayResult.movement_quality_score === 'number'
              ? displayResult.movement_quality_score
              : undefined
          }
        />
      </section>

      {isCurrentSessionResult && latestResult && (
        <section className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-4">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Hasil Demo/Backend Terakhir
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Data referensi saja. Nilai ini tidak disalin ke hasil sesi saat
              ini.
            </p>
            <span className="inline-flex mt-3 px-4 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant text-sm font-bold">
              Sumber hasil: Data demo/baseline
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Repetisi Valid
              </p>
              <p className="text-xl font-bold text-on-surface mt-2">
                {latestResult.valid_repetition}/{latestResult.total_repetition}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                ROM
              </p>
              <p className="text-xl font-bold text-on-surface mt-2">
                {formatDegrees(latestResult.average_rom)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Ekstensi
              </p>
              <p className="text-xl font-bold text-on-surface mt-2">
                {latestResult.extension_force_indicator == null
                  ? 'Tidak tersedia'
                  : latestResult.extension_force_indicator.toFixed(1)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Kualitas
              </p>
              <p className="text-xl font-bold text-on-surface mt-2">
                {latestResult.movement_quality_score}/100
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Postur
              </p>
              <p className="text-sm font-semibold text-on-surface mt-2">
                {translatePostureWarning(latestResult.posture_warning)}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Rincian Skor
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Skor hanya ditampilkan saat backend menandai komponen tersebut tersedia.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <MetricCard
              label="Skor Repetisi"
              value={formatScore(scoreBreakdown.repetition_score)}
              progressPercent={
                typeof scoreBreakdown.repetition_score === 'number'
                  ? scoreBreakdown.repetition_score
                  : undefined
              }
            />
            <MetricCard
              label="Skor ROM"
              value={formatScore(scoreBreakdown.rom_score)}
              progressPercent={
                typeof scoreBreakdown.rom_score === 'number'
                  ? scoreBreakdown.rom_score
                  : undefined
              }
            />
            <MetricCard
              label="Skor Ekstensi"
              value={formatScore(scoreBreakdown.extension_score)}
              detail={
                scoreBreakdown.extension_score == null
                  ? 'Tidak relevan atau belum tersedia'
                  : 'Kontribusi Finger Extension'
              }
              progressPercent={
                typeof scoreBreakdown.extension_score === 'number'
                  ? scoreBreakdown.extension_score
                  : undefined
              }
            />
            <MetricCard
              label="Skor Postur"
              value={formatScore(scoreBreakdown.posture_score)}
              progressPercent={
                typeof scoreBreakdown.posture_score === 'number'
                  ? scoreBreakdown.posture_score
                  : undefined
              }
            />
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft flex flex-col gap-5">
          <div>
            <h2 className="text-2xl font-bold text-on-surface tracking-tight">
              Sumber Data
            </h2>
            <p className="text-sm text-on-surface-variant mt-1">
              Atribusi backend untuk hasil latihan terbaru.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                IMU
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(dataSources.imu)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Finger Extension
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(dataSources.finger_extension)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                AI Kamera/Postur
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatFusionSourceState(dataSources.posture)}
              </p>
            </div>
            <div className="bg-surface-container-low rounded-2xl p-5">
              <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                Kepercayaan Hasil
              </p>
              <p className="text-lg font-bold text-on-surface mt-2">
                {formatResultConfidence(displayResult.result_confidence)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-primary uppercase tracking-widest mb-2">
              Pasien {displayResult.patient_id}
            </p>
            <h2 className="text-3xl font-bold text-on-surface tracking-tight">
              {exercise?.title ?? displayResult.exercise_type}
            </h2>
            <p className="text-base text-on-surface-variant mt-3 max-w-2xl leading-relaxed">
              {translateFeedback(displayResult.feedback, displayResult.posture_warning)}
            </p>
          </div>
          <div className="bg-secondary-container text-on-secondary-container px-5 py-2 rounded-full text-sm font-bold">
            ROM {formatNullableDegrees(displayResult.average_rom)}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-surface-container-low rounded-2xl p-5">
            <h3 className="text-base font-bold text-on-surface mb-2">
              Status Postur
            </h3>
            <p className={`text-sm flex items-center gap-2 ${
              (displayResult.posture_warning?.toLowerCase().includes('detected') || displayResult.posture_warning?.toLowerCase().includes('unclear'))
                ? 'text-error'
                : 'text-on-surface-variant'
            }`}>
              {(displayResult.posture_warning?.toLowerCase().includes('detected') || displayResult.posture_warning?.toLowerCase().includes('unclear')) ? (
                <AlertTriangle size={16} className="text-error" />
              ) : (
                <CheckCircle size={16} className="text-primary" />
              )}
              {translatePostureWarning(displayResult.posture_warning)}
            </p>
          </div>
          <div className="bg-surface-container-low rounded-2xl p-5">
            <h3 className="text-base font-bold text-on-surface mb-2">
              Umpan Balik
            </h3>
            <p className="text-sm text-on-surface-variant">
              {translateFeedback(displayResult.feedback, displayResult.posture_warning)}
            </p>
          </div>
        </div>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          Fitur ini membantu memantau latihan dan tidak menggantikan evaluasi fisioterapis.
        </p>
      </section>
    </div>
  );
}
