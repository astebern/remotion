import {useEffect, useState} from 'react';
import {
  Activity,
  Calendar,
  HandMetal,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {remotionApi} from '../services/remotionApi';
import type {PatientProgress} from '../types/remotion';
import {formatDegrees, formatPercent} from '../utils/formatters';

interface TrendPoint {
  label: string;
  value: number;
}

interface TrendCardProps {
  title: string;
  subtitle: string;
  points: TrendPoint[];
  accentClassName: string;
  summary: string;
}

function buildTrendPath(values: number[], width: number, height: number): string {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const step = width / Math.max(values.length - 1, 1);

  return values
    .map((value, index) => {
      const x = index * step;
      const y = height - ((value - min) / range) * (height - 20) - 10;

      return `${index === 0 ? 'M' : 'L'} ${x},${y}`;
    })
    .join(' ');
}

function formatTrendLabel(label: string): string {
  const labelMap: Record<string, string> = {
    Mon: 'Sen',
    Tue: 'Sel',
    Wed: 'Rab',
    Thu: 'Kam',
    Fri: 'Jum',
    Sat: 'Sab',
    Sun: 'Min',
    Monday: 'Senin',
    Tuesday: 'Selasa',
    Wednesday: 'Rabu',
    Thursday: 'Kamis',
    Friday: 'Jumat',
    Saturday: 'Sabtu',
    Sunday: 'Minggu',
  };

  return labelMap[label] ?? label;
}

function TrendCard({
  title,
  subtitle,
  points,
  accentClassName,
  summary,
}: TrendCardProps) {
  const path = buildTrendPath(
    points.map((point) => point.value),
    400,
    150,
  );

  return (
    <div className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col min-h-[320px]">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h4 className="text-2xl font-bold text-on-surface tracking-tight mb-1">
            {title}
          </h4>
          <p className="text-base text-on-surface-variant">{subtitle}</p>
        </div>
        <div className="bg-secondary-container text-on-secondary-container px-4 py-1.5 rounded-full text-sm font-bold flex items-center gap-1.5">
          <TrendingUp size={16} strokeWidth={3} />
          {summary}
        </div>
      </div>

      <div className="flex-1 relative w-full h-full min-h-[160px] flex items-end">
        <svg
          className="w-full h-full absolute inset-0"
          preserveAspectRatio="none"
          viewBox="0 0 400 150"
        >
          <line
            className="text-on-surface"
            stroke="currentColor"
            strokeDasharray="4 4"
            strokeOpacity="0.1"
            x1="0"
            x2="400"
            y1="20"
            y2="20"
          ></line>
          <line
            className="text-on-surface"
            stroke="currentColor"
            strokeDasharray="4 4"
            strokeOpacity="0.1"
            x1="0"
            x2="400"
            y1="85"
            y2="85"
          ></line>
          <line
            className="text-on-surface"
            stroke="currentColor"
            strokeOpacity="0.1"
            x1="0"
            x2="400"
            y1="150"
            y2="150"
          ></line>
          <path
            className={`${accentClassName} drop-shadow-md`}
            d={path}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="4"
          ></path>
        </svg>
        <div className="absolute bottom-0 left-0 w-full flex justify-between text-xs font-medium text-on-surface-variant translate-y-6">
          {points.map((point) => (
            <span key={point.label}>{formatTrendLabel(point.label)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function getSimpleStatus(
  value: number,
  goodThreshold: number,
): 'Baik' | 'Perlu perhatian' {
  return value >= goodThreshold ? 'Baik' : 'Perlu perhatian';
}

export default function Progress() {
  const [progress, setProgress] = useState<PatientProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);

  async function loadProgress() {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const patientProgress = await remotionApi.getPatientProgress();

      setProgress(patientProgress);
      setLastLoadedAt(new Date());
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Data perkembangan tidak dapat dimuat.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadProgress();
  }, []);

  if (errorMessage) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12">
        <div className="bg-error-container/80 border border-[#ffb4ab] rounded-3xl p-8 shadow-soft">
          <h2 className="text-2xl font-bold text-on-error-container mb-3">
            Data perkembangan tidak tersedia
          </h2>
          <p className="text-base text-on-error-container/90">
            {errorMessage}
          </p>
          <button
            onClick={() => void loadProgress()}
            className="mt-5 h-11 px-5 rounded-full bg-primary text-on-primary text-sm font-bold"
          >
            Perbarui
          </button>
        </div>
      </div>
    );
  }

  if (isLoading || !progress) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12 text-on-surface-variant">
        Memuat perkembangan...
      </div>
    );
  }

  const adherenceOffset = 251.2 - (251.2 * progress.adherence_percent) / 100;
  const romGain = progress.average_rom - progress.range_of_motion_trend[0].value;
  const extensionGain =
    (progress.extension_force_indicator ?? 0) -
    progress.extension_force_trend[0].value;
  const qualityGain =
    progress.average_movement_quality_score -
    progress.movement_quality_trend[0].value;
  const lastLoadedLabel = lastLoadedAt
    ? lastLoadedAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Belum diperbarui';

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-4xl md:text-5xl font-bold text-on-background tracking-tight mb-2">
            Ikhtisar Perkembangan Latihan
          </h2>
          <p className="text-lg text-on-surface-variant">
            Ikhtisar ini menunjukkan konsistensi latihan, kualitas postur,
            kualitas gerakan, dan ketersediaan data sensor dari data
            pemantauan backend/mock.
          </p>
          <p className="text-sm text-on-surface-variant mt-2 leading-relaxed">
            AI Kamera membantu memantau postur. Repetisi dan ROM membutuhkan data sensor IMU. Latihan Finger Extension membutuhkan data flex sensor.
          </p>
          <p className="text-xs text-on-surface-variant mt-2">
            Fitur ini membantu memantau latihan dan tidak menggantikan evaluasi fisioterapis.
          </p>
        </div>
        <button
          onClick={() => void loadProgress()}
          disabled={isLoading}
          className="h-12 px-5 rounded-full bg-primary text-on-primary disabled:bg-surface-container-high disabled:text-on-surface-variant text-sm font-bold flex items-center justify-center gap-2"
        >
          <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
          Perbarui
        </button>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/30 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Konsistensi latihan
          </p>
          <p className="text-2xl font-bold text-primary mt-2">
            {getSimpleStatus(progress.adherence_percent, 80)}
          </p>
          <p className="text-sm text-on-surface-variant mt-2">
            Berdasarkan sesi latihan yang sudah selesai.
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/30 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Tren kualitas postur
          </p>
          <p className="text-2xl font-bold text-primary mt-2">
            Menunggu data sensor
          </p>
          <p className="text-sm text-on-surface-variant mt-2">
            Ringkasan AI Kamera muncul setelah sesi langsung.
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/30 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Tren kualitas gerakan
          </p>
          <p className="text-2xl font-bold text-primary mt-2">
            {getSimpleStatus(progress.average_movement_quality_score, 75)}
          </p>
          <p className="text-sm text-on-surface-variant mt-2">
            Berdasarkan skor pemantauan prototipe.
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-3xl p-5 border border-outline-variant/30 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
            Ketersediaan data sensor
          </p>
          <p className="text-2xl font-bold text-primary mt-2">
            Data demo/baseline
          </p>
          <p className="text-sm text-on-surface-variant mt-2">
            Data perangkat keras ditampilkan saat sensor terhubung.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 bg-gradient-to-br from-tertiary-container to-primary-container rounded-3xl p-8 flex flex-col justify-center relative overflow-hidden shadow-soft text-white min-h-[220px]">
          <div className="relative z-10 flex flex-col sm:flex-row items-start gap-6">
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-sm border border-white/20">
              <Activity size={32} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-white mb-3 leading-tight tracking-tight">
                Ringkasan pemantauan mingguan prototipe
              </h3>
              <p className="text-white/90 text-lg leading-relaxed max-w-2xl">
                Nilai ini merangkum tren mingguan backend/mock untuk
                pemantauan latihan. Pembaruan terakhir: {lastLoadedLabel}.
              </p>
            </div>
          </div>
        </div>

        <div className="md:col-span-4 bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col justify-between min-h-[220px]">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-on-surface-variant uppercase tracking-wider">
              Kepatuhan
            </h4>
            <Calendar size={20} className="text-primary" />
          </div>

          <div className="flex-1 flex flex-col justify-center items-center relative">
            <div className="relative flex items-center justify-center w-36 h-36">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  className="stroke-surface-container-high"
                  cx="50"
                  cy="50"
                  fill="none"
                  r="40"
                  strokeWidth="8"
                ></circle>
                <circle
                  className="stroke-primary drop-shadow-sm transition-all duration-1000 ease-in-out"
                  cx="50"
                  cy="50"
                  fill="none"
                  r="40"
                  strokeDasharray="251.2"
                  strokeDashoffset={adherenceOffset}
                  strokeLinecap="round"
                  strokeWidth="8"
                ></circle>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className="text-4xl font-bold text-on-surface leading-none tracking-tight">
                  {formatPercent(progress.adherence_percent)}
                </span>
              </div>
            </div>
          </div>
          <p className="text-sm font-medium text-center text-on-surface-variant mt-4">
            {progress.sessions_completed}/{progress.sessions_target} sesi
            selesai
          </p>
        </div>

        <div className="md:col-span-6">
          <TrendCard
            title="Tren ROM"
            subtitle="Membutuhkan data sensor IMU"
            points={progress.range_of_motion_trend}
            accentClassName="stroke-primary"
            summary={`+${formatDegrees(romGain)}`}
          />
        </div>

        <div className="md:col-span-6">
          <TrendCard
            title="Tren Ekstensi"
            subtitle="Membutuhkan data flex sensor"
            points={progress.extension_force_trend}
            accentClassName="stroke-inverse-primary"
            summary={`+${extensionGain.toFixed(1)}`}
          />
        </div>

        <div className="md:col-span-12">
          <TrendCard
            title="Tren Kualitas Gerakan"
            subtitle="Skor pemantauan latihan prototipe"
            points={progress.movement_quality_trend}
            accentClassName="stroke-primary"
            summary={`+${qualityGain.toFixed(0)}`}
          />
        </div>
      </div>
    </div>
  );
}
