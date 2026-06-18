import { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Exercises from './pages/Exercises';
import Progress from './pages/Progress';
import Session from './pages/Session';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState('dashboard');

  // If in a session, maybe we don't want the side nav? The prompt showed it without a nav.
  // But to keep navigation simple, we can show it without layout if route === 'session'
  if (currentRoute === 'session') {
     return <Session onClose={() => setCurrentRoute('exercises')} />;
  }

  return (
    <Layout currentRoute={currentRoute} onNavigate={setCurrentRoute}>
      {currentRoute === 'dashboard' && <Dashboard onNavigate={setCurrentRoute} />}
      {currentRoute === 'exercises' && <Exercises onStartSession={() => setCurrentRoute('session')} />}
      {currentRoute === 'progress' && <Progress />}
      {currentRoute !== 'dashboard' && currentRoute !== 'exercises' && currentRoute !== 'progress' && (
        <div className="flex flex-col items-center justify-center h-full text-on-surface-variant min-h-[60vh]">
          <div className="p-8 bg-surface-container-low rounded-3xl border border-surface-variant/50 max-w-sm text-center shadow-soft">
             <h2 className="text-2xl font-bold text-on-surface mb-3 tracking-tight">Segera Hadir</h2>
             <p className="text-base leading-relaxed">Halaman untuk "{currentRoute}" sedang dalam tahap pengembangan.</p>
          </div>
        </div>
      )}
    </Layout>
  );
}
