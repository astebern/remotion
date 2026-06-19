import {useState} from 'react';
import Layout from './components/layout/Layout';
import {todaysExerciseId} from './data/exercises';
import Dashboard from './pages/Dashboard';
import Exercises from './pages/Exercises';
import Progress from './pages/Progress';
import Results from './pages/Results';
import Session from './pages/Session';
import type {CurrentSessionResult, ExerciseType} from './types/remotion';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState('dashboard');
  const [selectedExerciseId, setSelectedExerciseId] =
    useState<ExerciseType>(todaysExerciseId);
  const [currentSessionResult, setCurrentSessionResult] =
    useState<CurrentSessionResult | null>(null);

  function handleStartSession(exerciseId: ExerciseType) {
    setSelectedExerciseId(exerciseId);
    setCurrentSessionResult(null);
    setCurrentRoute('session');
  }

  return (
    <Layout currentRoute={currentRoute} onNavigate={setCurrentRoute}>
      {currentRoute === 'dashboard' && (
        <Dashboard
          onNavigate={setCurrentRoute}
          onStartSession={handleStartSession}
        />
      )}
      {currentRoute === 'exercises' && (
        <Exercises onStartSession={handleStartSession} />
      )}
      {currentRoute === 'session' && (
        <Session
          selectedExerciseId={selectedExerciseId}
          onClose={() => setCurrentRoute('exercises')}
          onSessionComplete={setCurrentSessionResult}
          onViewResults={() => setCurrentRoute('results')}
        />
      )}
      {currentRoute === 'results' && (
        <Results
          selectedExerciseId={selectedExerciseId}
          currentSessionResult={currentSessionResult}
          onSelectExercise={setSelectedExerciseId}
        />
      )}
      {currentRoute === 'progress' && <Progress />}
    </Layout>
  );
}
