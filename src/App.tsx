import {useState} from 'react';
import Layout from './components/layout/Layout';
import {todaysExerciseId} from './data/exercises';
import {patientProfiles} from './data/patientProfiles';
import Dashboard from './pages/Dashboard';
import Exercises from './pages/Exercises';
import Progress from './pages/Progress';
import Results from './pages/Results';
import Session from './pages/Session';
import type {CurrentSessionResult, ExerciseType} from './types/remotion';
import {
  getStoredActivePatientProfile,
  saveActivePatientId,
} from './utils/patientProfile';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState('dashboard');
  const [selectedExerciseId, setSelectedExerciseId] =
    useState<ExerciseType>(todaysExerciseId);
  const [currentSessionResult, setCurrentSessionResult] =
    useState<CurrentSessionResult | null>(null);
  const [activePatientProfile, setActivePatientProfile] = useState(
    getStoredActivePatientProfile,
  );

  function handleStartSession(exerciseId: ExerciseType) {
    setSelectedExerciseId(exerciseId);
    setCurrentSessionResult(null);
    setCurrentRoute('session');
  }

  function handlePatientProfileChange(patientId: string) {
    const patientProfile = saveActivePatientId(patientId);

    setActivePatientProfile(patientProfile);
    setCurrentSessionResult(null);
  }

  return (
    <Layout
      currentRoute={currentRoute}
      onNavigate={setCurrentRoute}
      patientProfiles={patientProfiles}
      activePatientProfile={activePatientProfile}
      onPatientProfileChange={handlePatientProfileChange}
    >
      {currentRoute === 'dashboard' && (
        <Dashboard
          activePatientProfile={activePatientProfile}
          onNavigate={setCurrentRoute}
          onStartSession={handleStartSession}
        />
      )}
      {currentRoute === 'exercises' && (
        <Exercises onStartSession={handleStartSession} />
      )}
      {currentRoute === 'session' && (
        <Session
          activePatientProfile={activePatientProfile}
          selectedExerciseId={selectedExerciseId}
          onClose={() => setCurrentRoute('exercises')}
          onSessionComplete={setCurrentSessionResult}
          onViewResults={() => setCurrentRoute('results')}
        />
      )}
      {currentRoute === 'results' && (
        <Results
          activePatientProfile={activePatientProfile}
          selectedExerciseId={selectedExerciseId}
          currentSessionResult={currentSessionResult}
          onSelectExercise={setSelectedExerciseId}
        />
      )}
      {currentRoute === 'progress' && (
        <Progress activePatientProfile={activePatientProfile} />
      )}
    </Layout>
  );
}
