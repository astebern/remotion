import React from 'react';
import { Play, Watch, Video, Database, Activity, Trophy, Calendar, TrendingUp } from 'lucide-react';

interface DashboardProps {
  onNavigate: (route: string) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-10">
      
      {/* Welcome Section */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-on-background">Halo, Budi</h2>
          <p className="text-lg text-on-surface-variant mt-3 max-w-2xl leading-relaxed">
            Selamat pagi. Kondisi Anda terlihat baik hari ini. Mari lanjutkan pemulihan Anda.
          </p>
        </div>
        <div className="hidden md:block">
          <p className="text-base font-semibold text-primary">Kamis, 24 Okt 2023</p>
        </div>
      </section>

      {/* Primary Action & Status Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Main CTA Card */}
        <div className="lg:col-span-8 bg-surface-container-low rounded-3xl p-8 shadow-soft relative overflow-hidden group border border-outline-variant/20">
          {/* Decorative Blob */}
          <div className="absolute -right-20 -top-20 w-80 h-80 bg-primary-container/30 rounded-full blur-3xl group-hover:bg-primary-container/40 transition-colors duration-700 pointer-events-none"></div>
          
          <div className="relative z-10 flex flex-col h-full justify-between items-start gap-8">
            <div className="flex flex-row w-full justify-between items-start">
              <div>
                <div className="flex items-center gap-2 text-primary mb-3">
                  <Calendar size={20} className="stroke-[2.5px]" />
                  <span className="text-sm font-bold uppercase tracking-widest text-[#00685d]">Jadwal Hari Ini</span>
                </div>
                <h3 className="text-3xl font-bold text-on-surface mb-3 tracking-tight">Latihan Motorik Tangan</h3>
                <p className="text-base text-on-surface-variant max-w-md leading-relaxed">
                  Sesi latihan 20 menit fokus pada fleksibilitas pergelangan tangan dan cengkeraman.
                </p>
              </div>
              <div className="w-16 h-16 bg-surface rounded-2xl flex items-center justify-center shadow-sm shrink-0 text-tertiary">
                <Activity size={32} strokeWidth={2} />
              </div>
            </div>
            
            <button 
              onClick={() => onNavigate('session')}
              className="w-full sm:w-auto bg-primary text-on-primary hover:bg-surface-tint h-14 px-8 rounded-full text-lg font-semibold flex items-center justify-center gap-3 transition-all active:scale-95 shadow-md shadow-primary/20"
            >
              <Play size={20} fill="currentColor" />
              Mulai Latihan
            </button>
          </div>
        </div>

        {/* Device Status Card */}
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-3xl p-8 shadow-soft border border-outline-variant/30 flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h4 className="text-xl font-bold text-on-surface tracking-tight">Status Perangkat</h4>
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-outline">
               <Database size={20} />
            </div>
          </div>
          
          <ul className="flex flex-col gap-4">
            <li className="flex items-center justify-between p-4 bg-surface-container-low rounded-2xl">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-tertiary-container/20 rounded-full flex items-center justify-center text-tertiary">
                  <Watch size={24} />
                </div>
                <span className="text-base font-semibold text-on-surface">Wearable</span>
              </div>
              <span className="px-4 py-1.5 bg-tertiary-container text-on-tertiary-container text-sm font-bold rounded-full tracking-wide">Connected</span>
            </li>
            
            <li className="flex items-center justify-between p-4 bg-surface-container-low rounded-2xl">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-tertiary-container/20 rounded-full flex items-center justify-center text-tertiary">
                  <Video size={24} />
                </div>
                <span className="text-base font-semibold text-on-surface">Webcam</span>
              </div>
              <span className="px-4 py-1.5 bg-tertiary-container text-on-tertiary-container text-sm font-bold rounded-full tracking-wide">Ready</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Secondary Stats Row */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Weekly Progress Card */}
        <div className="bg-surface-container-lowest rounded-3xl p-8 shadow-soft border border-outline-variant/30 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-8">
            <h4 className="text-xl font-bold text-on-surface tracking-tight">Progres Mingguan</h4>
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-outline">
               <TrendingUp size={20} />
            </div>
          </div>
          
          <div className="flex flex-col gap-6">
            <div>
              <div className="flex justify-between mb-3 text-sm">
                <span className="font-medium text-on-surface-variant">Penyelesaian Sesi</span>
                <span className="font-bold text-primary">4/5 Sesi</span>
              </div>
              <div className="h-3.5 w-full bg-surface-container-high rounded-full overflow-hidden">
                <div className="h-full bg-tertiary rounded-full w-4/5 shadow-[inset_0_-2px_4px_rgba(0,0,0,0.1)]"></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between mb-3 text-sm">
                <span className="font-medium text-on-surface-variant">Akurasi Gerakan</span>
                <span className="font-bold text-primary">85%</span>
              </div>
              <div className="h-3.5 w-full bg-surface-container-high rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full w-[85%] shadow-[inset_0_-2px_4px_rgba(0,0,0,0.1)]"></div>
              </div>
            </div>
          </div>
        </div>

        {/* Next Milestone Card */}
        <div className="bg-surface-container-lowest rounded-3xl p-8 shadow-soft border border-outline-variant/30 flex flex-col justify-center items-center text-center">
          <div className="w-20 h-20 bg-secondary-container rounded-full flex items-center justify-center text-on-secondary-container mb-6 shadow-sm">
            <Trophy size={36} className="text-[#526069]" strokeWidth={1.5} />
          </div>
          <h4 className="text-2xl font-bold text-on-surface mb-3 tracking-tight">Target Selanjutnya</h4>
          <p className="text-base text-on-surface-variant leading-relaxed max-w-sm">
            Selesaikan 1 sesi lagi minggu ini untuk membuka pencapaian <span className="font-semibold text-on-surface">"Konsistensi Baja"</span>.
          </p>
        </div>

      </section>

    </div>
  );
}
