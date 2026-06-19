import {useEffect, useState} from 'react';
import {Clock, Info, Play, RotateCw} from 'lucide-react';
import {getExercises} from '../services/remotionApi';
import type {ExerciseDefinition, ExerciseType} from '../types/remotion';
import {formatMinutes} from '../utils/formatters';

const indonesianExerciseDescriptions: Partial<Record<ExerciseType, string>> = {
  elbow_flexion:
    'Tekuk dan luruskan siku perlahan sambil menjaga bahu tetap rileks.',
  front_arm_raise:
    'Angkat lengan ke depan secara perlahan dengan postur tetap tegak.',
  side_arm_raise:
    'Angkat lengan ke samping sambil menghindari bahu ikut terangkat.',
  circular_motion:
    'Buat gerakan melingkar kecil dengan tangan untuk melatih koordinasi.',
  finger_extension:
    'Luruskan jari secara perlahan dengan bantuan flex sensor, lalu rilekskan kembali.',
};

function getIndonesianExerciseDescription(exercise: ExerciseDefinition): string {
  return indonesianExerciseDescriptions[exercise.id] ?? exercise.description;
}

export default function Exercises({
  onStartSession,
}: {
  onStartSession: (exerciseId: ExerciseType) => void;
}) {
  const [exercises, setExercises] = useState<ExerciseDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadExercises() {
      try {
        const exerciseCatalog = await getExercises();

        if (isMounted) {
          setExercises(exerciseCatalog);
          setErrorMessage(null);
        }
      } catch {
        if (isMounted) {
          setErrorMessage('Daftar latihan tidak dapat dimuat.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadExercises();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="px-6 py-8 md:px-10 md:py-12 w-full max-w-4xl mx-auto text-on-surface-variant">
        Memuat latihan...
      </div>
    );
  }

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 w-full max-w-4xl mx-auto flex flex-col gap-10">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-on-background">
          Latihan Hari Ini
        </h1>
        <p className="text-lg text-on-surface-variant max-w-2xl leading-relaxed">
          Lakukan gerakan secara perlahan sesuai kemampuan. ReMotion membantu
          memantau postur dan sumber data latihan.
        </p>
        {errorMessage && (
          <p className="text-sm font-medium text-error">{errorMessage}</p>
        )}
      </div>

      <div className="flex flex-col gap-6">
        {exercises.map((exercise) => (
          <article
            key={exercise.id}
            className="group bg-surface-container-lowest rounded-3xl p-6 sm:p-8 shadow-soft border border-surface-variant/50 hover:shadow-soft-lg transition-all duration-300 flex flex-col sm:flex-row gap-8 items-center relative overflow-hidden"
          >
            <div className="w-full sm:w-56 h-56 rounded-2xl bg-surface-container flex-shrink-0 overflow-hidden relative border border-outline-variant/20 transform group-hover:-translate-y-1 transition-transform duration-500">
              <img
                src={exercise.image_src}
                alt={exercise.title}
                className="w-full h-full object-cover mix-blend-multiply opacity-90"
              />
            </div>

            <div className="flex flex-col flex-grow w-full h-full justify-between">
              <div>
                <div className="flex justify-between items-start mb-3">
                  <h2 className="text-2xl font-bold text-on-surface tracking-tight">
                    {exercise.title}
                  </h2>
                  <button className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container hover:bg-[#c1d3e0] transition-colors shrink-0">
                    <Info size={20} />
                  </button>
                </div>
                <p className="text-base text-on-surface-variant mb-6 leading-relaxed">
                  {getIndonesianExerciseDescription(exercise)}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mt-auto">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2 text-primary font-semibold bg-primary-container/20 px-4 py-2 rounded-full text-sm tracking-wide">
                    <RotateCw size={18} />
                    {exercise.target_reps} repetisi
                  </div>
                  <div className="flex items-center gap-2 text-on-surface-variant font-medium bg-surface-container-high px-4 py-2 rounded-full text-sm">
                    <Clock size={18} />
                    {formatMinutes(exercise.estimated_duration_minutes)}
                  </div>
                </div>

                <button
                  onClick={() => onStartSession(exercise.id)}
                  className="w-full sm:w-auto min-w-[140px] h-14 px-8 bg-primary text-on-primary font-bold rounded-full flex items-center justify-center gap-2 hover:bg-surface-tint active:scale-95 transition-all shadow-md shadow-primary/20 text-base"
                >
                  <Play size={18} fill="currentColor" />
                  Mulai
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
