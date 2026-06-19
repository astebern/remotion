import {useEffect, useState} from 'react';
import {
  Activity,
  Calendar,
  HandMetal,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {remotionApi} from '../services/remotionApi';
import type {
  PatientProfile,
  PatientProgress,
  SessionHistoryResponse,
} from '../types/remotion';
import {formatDegrees, formatPercent} from '../utils/formatters';

interface ProgressProps {
  activePatientProfile: PatientProfile;
}

export default function Progress({activePatientProfile}: ProgressProps) {
  const [progress, setProgress] = useState<PatientProgress | null>(null);
  const [sessionHistory, setSessionHistory] =
    useState<SessionHistoryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null);

  async function loadProgress() {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const [patientProgress, history] = await Promise.all([
        remotionApi.getPatientProgress(activePatientProfile.patient_id),
        remotionApi.getSessionHistory(activePatientProfile.patient_id),
      ]);

      setProgress(patientProgress);
      setSessionHistory(history);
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
  }, [activePatientProfile.patient_id]);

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

  const isNoData = progress.data_basis === 'no_session_data';

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-4xl md:text-5xl font-bold text-on-background tracking-tight mb-2">
            Ikhtisar Perkembangan Latihan
          </h2>
          <p className="text-lg text-on-surface-variant">
            {progress.progress_message}
          </p>
          <p className="text-sm font-semibold text-on-surface-variant mt-2">
            Profil Pasien: {activePatientProfile.name} · ID Pasien:{' '}
            {activePatientProfile.patient_id}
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

      {isNoData ? (
        <div className="bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft text-center py-16">
          <p className="text-lg text-on-surface-variant">
            Belum ada histori sesi latihan resmi. Mulai dan selesaikan sesi latihan terlebih dahulu agar perkembangan dapat dihitung.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Jumlah sesi selesai
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.completed_session_count}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Total repetisi valid
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.total_valid_repetitions}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Total durasi latihan
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.total_duration_seconds} dtk
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Rata-rata kualitas gerakan
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.average_movement_quality}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Rata-rata ROM
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.average_rom}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Rata-rata indikator Finger Extension
            </p>
            <p className="text-3xl font-bold text-primary mt-2">
              {progress.average_extension_indicator}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft md:col-span-2">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Catatan postur yang paling sering muncul
            </p>
            <p className="text-xl font-bold text-primary mt-2 leading-tight">
              {progress.most_common_posture_warning}
            </p>
          </div>
          
          <div className="bg-surface-container-lowest rounded-3xl p-6 border border-outline-variant/30 shadow-soft md:col-span-4">
            <p className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">
              Sumber data perkembangan
            </p>
            <p className="text-xl font-bold text-primary mt-2">
              {progress.data_basis === 'session_history' ? 'session_history' : progress.data_basis}
            </p>
          </div>
        </div>
      )}

      {/* Ringkasan Monitoring Fisioterapis Section */}
      <div className="bg-tertiary-container text-on-tertiary-container rounded-3xl p-8 shadow-soft">
        <h3 className="text-2xl font-bold mb-2">Ringkasan Monitoring Fisioterapis</h3>
        <p className="text-sm opacity-80 mb-8">
          Ringkasan ini membantu pemantauan latihan dan tidak menggantikan evaluasi fisioterapis.
        </p>

        {isNoData ? (
          <p className="text-base font-medium opacity-90">Belum ada sesi resmi yang dapat diringkas.</p>
        ) : (() => {
          const sessions = sessionHistory?.sessions || [];
          
          let monitoringNote = '';
          const hasPendingSources = sessions.some(s => Object.values(s.data_sources || {}).includes('pending'));
          const hasPostureWarning = progress.most_common_posture_warning && 
                                    progress.most_common_posture_warning !== 'Tidak ada' && 
                                    progress.most_common_posture_warning !== 'Posture acceptable' && 
                                    progress.most_common_posture_warning !== 'No posture data available';
          
          if (hasPostureWarning) {
            monitoringNote = 'Perhatikan catatan postur yang sering muncul saat sesi berikutnya.';
          } else if (hasPendingSources) {
            monitoringNote = 'Beberapa sumber data belum selalu aktif. Pastikan sensor dan AI Kamera siap sebelum sesi.';
          } else if (progress.average_movement_quality >= 70) {
            monitoringNote = 'Latihan sudah tercatat dengan kualitas gerakan yang cukup baik. Tetap pantau konsistensi sesi.';
          } else {
            monitoringNote = 'Pantau terus perkembangan pasien pada sesi berikutnya.';
          }

          const lastExercise = sessions.length > 0 ? sessions[sessions.length - 1].exercise_type : '-';
          const recordedExercises = Array.from(new Set(sessions.map(s => s.exercise_type))).join(', ') || '-';
          const activeDataSources = Array.from(new Set(
            sessions.flatMap(s => Object.entries(s.data_sources || {}).filter(([_, v]) => v === 'live').map(([k]) => k))
          )).join(', ') || '-';

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Jumlah sesi selesai</p>
                <p className="text-xl font-bold mt-1">{progress.completed_session_count}</p>
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Latihan terakhir</p>
                <p className="text-xl font-bold mt-1">{lastExercise}</p>
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Latihan yang tercatat</p>
                <p className="text-xl font-bold mt-1">{recordedExercises}</p>
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Rata-rata kualitas gerakan</p>
                <p className="text-xl font-bold mt-1">{progress.average_movement_quality}</p>
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Catatan postur dominan</p>
                <p className="text-xl font-bold mt-1">{progress.most_common_posture_warning}</p>
              </div>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest opacity-80">Sumber data yang aktif</p>
                <p className="text-xl font-bold mt-1">{activeDataSources}</p>
              </div>
              
              <div className="md:col-span-2 mt-4 p-5 bg-on-tertiary-container/10 rounded-2xl">
                <p className="text-sm font-bold uppercase tracking-widest opacity-80 mb-2">Catatan monitoring</p>
                <p className="text-lg font-medium">{monitoringNote}</p>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
