import type {ReactNode} from 'react';
import {
  Bell,
  Dumbbell,
  LayoutDashboard,
  LineChart,
  Timer,
  TrendingUp,
} from 'lucide-react';
import type {PatientProfile} from '../../types/remotion';

interface LayoutProps {
  children: ReactNode;
  currentRoute: string;
  onNavigate: (route: string) => void;
  patientProfiles: PatientProfile[];
  activePatientProfile: PatientProfile;
  onPatientProfileChange: (patientId: string) => void;
}

const navItems = [
  {id: 'dashboard', label: 'Dasbor', icon: LayoutDashboard},
  {id: 'exercises', label: 'Latihan', icon: Dumbbell},
  {id: 'session', label: 'Sesi', icon: Timer},
  {id: 'results', label: 'Hasil', icon: LineChart},
  {id: 'progress', label: 'Perkembangan', icon: TrendingUp},
];

const bottomNavItems = [
  {id: 'dashboard', label: 'Dasbor', icon: LayoutDashboard},
  {id: 'exercises', label: 'Latihan', icon: Dumbbell},
  {id: 'session', label: 'Sesi', icon: Timer},
  {id: 'results', label: 'Hasil', icon: LineChart},
  {id: 'progress', label: 'Perkembangan', icon: TrendingUp},
];

const avatarUrl =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDGqBpeAP7r_BjA-zQbINQcjGDA_H3cRRV0AG7cuHpfAij6ITeqdLWzKlmKJRDwR_8u40wsKrD_CQma3J46GxtIPxdB7mOTreKEfFWUlikgK5EiQOlzr71RQpjET667Z701QdVhuEnWn2vWOi40WlmcvnVbKkrIPU6kon50L7YQYPFRP5f8Kclg0uMPtNqWSygTphZX10nvDX1t-kwIeiB0yyXQbhx4zR0tCOeU_svYW3lmsMQZuM_rew3wNzAnezxRpOGYZCPc';

export default function Layout({
  children,
  currentRoute,
  onNavigate,
  patientProfiles,
  activePatientProfile,
  onPatientProfileChange,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row font-sans">
      <header className="md:hidden flex justify-between items-center px-6 w-full h-16 bg-surface shadow-sm sticky top-0 z-50">
        <div className="font-semibold text-2xl text-primary tracking-tight">
          ReMotion
        </div>
        <div className="flex items-center gap-3">
          <label className="sr-only" htmlFor="mobile-patient-profile">
            Profil Pasien
          </label>
          <select
            id="mobile-patient-profile"
            value={activePatientProfile.patient_id}
            onChange={(event) => onPatientProfileChange(event.target.value)}
            className="max-w-[9rem] h-9 rounded-full bg-surface-container-low px-3 text-xs font-bold text-on-surface border border-surface-variant"
          >
            {patientProfiles.map((profile) => (
              <option key={profile.patient_id} value={profile.patient_id}>
                {profile.patient_id}
              </option>
            ))}
          </select>
          <div className="text-on-surface-variant p-2 rounded-full">
            <Bell size={24} />
          </div>
          <div className="h-9 w-9 rounded-full overflow-hidden border border-surface-variant">
            <img
              src={avatarUrl}
              alt={activePatientProfile.name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </header>

      <aside className="hidden md:flex flex-col h-screen w-72 fixed left-0 top-0 bg-surface-container-low p-5 gap-2 z-40 border-r border-surface-variant/50">
        <div className="flex items-center gap-4 px-4 py-6 mb-6">
          <div className="w-12 h-12 bg-primary-container rounded-xl flex items-center justify-center text-primary shadow-sm shrink-0">
            <LayoutDashboard size={24} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary leading-none tracking-tight">
              ReMotion
            </h1>
            <p className="text-sm font-medium text-on-surface-variant mt-1">
              Pendamping Latihan AI
            </p>
          </div>
        </div>

        <nav className="flex-1 flex flex-col gap-2">
          {navItems.map((item) => {
            const isActive = currentRoute === item.id;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-4 px-5 h-14 rounded-2xl text-base font-medium transition-all active:scale-95 ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container font-semibold shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-variant'
                }`}
              >
                <Icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 border-t border-outline-variant/30 flex flex-col gap-2">
          <div className="flex items-center gap-3 px-4 py-3 mt-4 bg-surface rounded-2xl border border-surface-variant/50 shadow-sm">
            <img
              src={avatarUrl}
              alt={activePatientProfile.name}
              className="w-11 h-11 rounded-full object-cover"
            />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                Profil Pasien
              </p>
              <p className="font-semibold text-base text-on-surface truncate">
                {activePatientProfile.name}
              </p>
              <p className="text-xs font-medium text-on-surface-variant truncate">
                ID Pasien: {activePatientProfile.patient_id}
              </p>
              {activePatientProfile.is_test_profile && (
                <p className="text-xs font-semibold text-secondary mt-1">
                  Mode testing
                </p>
              )}
            </div>
          </div>
          <label
            className="text-xs font-bold uppercase tracking-widest text-on-surface-variant px-4 mt-2"
            htmlFor="patient-profile"
          >
            Pilih profil
          </label>
          <select
            id="patient-profile"
            value={activePatientProfile.patient_id}
            onChange={(event) => onPatientProfileChange(event.target.value)}
            className="mx-4 h-11 rounded-2xl bg-surface text-on-surface border border-surface-variant px-3 text-sm font-semibold"
          >
            {patientProfiles.map((profile) => (
              <option key={profile.patient_id} value={profile.patient_id}>
                {profile.label}
              </option>
            ))}
          </select>
        </div>
      </aside>

      <main className="flex-1 md:ml-72 w-full pb-24 md:pb-12 h-screen overflow-y-auto">
        <div className="max-w-[1200px] mx-auto">{children}</div>
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 w-full h-20 bg-surface shadow-[0_-4px_20px_rgba(0,0,0,0.05)] flex justify-around items-center px-4 z-50 rounded-t-3xl border-t border-surface-variant/30 pb-safe">
        {bottomNavItems.map((item) => {
          const isActive = currentRoute === item.id;
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center gap-1 transition-colors ${
                isActive
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              <div
                className={`w-12 sm:w-16 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isActive ? 'bg-primary-container' : ''
                }`}
              >
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.5 : 2}
                  className={isActive ? 'text-on-primary-container' : ''}
                />
              </div>
              <span
                className={`text-[10px] sm:text-[11px] ${isActive ? 'font-bold' : 'font-medium'}`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
