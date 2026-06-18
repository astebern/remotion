import React from 'react';
import { Play, Pause, Square, Info, AlertTriangle, X } from 'lucide-react';

interface SessionProps {
  onClose?: () => void;
}

export default function Session({ onClose }: SessionProps) {
  return (
    <div className="flex flex-col h-full bg-background relative overflow-hidden p-6 md:p-8">
      {/* Session Title & Close */}
      <div className="w-full flex items-center justify-between shrink-0 mb-6 z-10 relative">
        <div>
          <h1 className="text-4xl font-bold text-on-surface tracking-tight mb-2">Elbow Flexion</h1>
          <p className="text-lg text-on-surface-variant">Fokus pada gerakan lambat dan terkontrol.</p>
        </div>
        <button 
          onClick={onClose || (() => window.location.reload())}
          className="w-14 h-14 rounded-full bg-surface-container-low hover:bg-surface-variant flex items-center justify-center text-on-surface-variant transition-colors"
        >
          <X size={28} />
        </button>
      </div>

      {/* Bento Grid Layout - Takes remaining height */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 z-10 relative">
        
        {/* Left Panel: Webcam Frame (High Focus) */}
        <section className="lg:col-span-8 bg-surface-container-lowest rounded-3xl border border-surface-container shadow-soft overflow-hidden flex flex-col relative group h-full max-h-[70vh] lg:max-h-none">
          <div className="absolute top-6 left-6 z-20 bg-background/90 backdrop-blur-md px-5 py-2.5 rounded-full flex items-center gap-3 shadow-md border border-surface-container">
            <div className="w-3 h-3 rounded-full bg-error animate-pulse"></div>
            <span className="text-sm font-bold text-on-surface tracking-wide">Live Tracking</span>
          </div>

          {/* Simulated AI Pose Overlay */}
          <div className="w-full h-full relative bg-surface-container flex items-center justify-center overflow-hidden">
            <img 
              className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] transition-transform duration-700 ease-in-out" 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBSdxzF9ez8TkbEZ8hzK66BqCD0FMXZWub1Awwf2LfnDe1KSk7Q_2xx42X_O6K7x829xpE2rTXWDkEDdia99eGaJkAYc9O4aDcxK8qJam6Jb9s4jUXOGENnTu38XQbT4sc6GIvFda6MTIU7YikZQPFLfiMBcYBKUYGj4nVod6kwVGf1NzI4npqT25cRMyi3WL5aaL6IQ6NE8DnuDFA5FhqUJ3bUO8a1nX_d3V4NE9wwZmc0NpojUTJIqQbmK8Q9x6seJtLWXOq-" 
              alt="Live Exercise Tracking"
            />
            {/* Decorative AI Guide Lines */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-72 h-72 border-2 border-dashed border-tertiary-fixed rounded-full opacity-30 animate-[spin_20s_linear_infinite]"></div>
              <div className="absolute w-2 h-2 bg-tertiary-fixed rounded-full animate-ping"></div>
            </div>
          </div>
        </section>

        {/* Right Panel: Data, Instructions & Controls */}
        <section className="lg:col-span-4 flex flex-col gap-6 h-full overflow-y-auto">
          
          {/* Metrics Row */}
          <div className="grid grid-cols-2 gap-6 shrink-0">
            {/* Rep Counter */}
            <div className="bg-surface-container-lowest rounded-3xl p-6 border border-surface-container shadow-soft flex flex-col items-center justify-center relative overflow-hidden group">
              <div className="absolute bottom-0 left-0 h-2.5 bg-tertiary-container w-[50%] transition-all duration-500 ease-out"></div>
              <span className="text-sm font-bold text-on-surface-variant uppercase tracking-widest mb-2 relative z-10">Current Reps</span>
              <div className="text-5xl font-bold text-primary relative z-10 tracking-tighter">
                5<span className="text-3xl text-outline-variant font-medium">/10</span>
              </div>
            </div>
            
            {/* Timer */}
            <div className="bg-surface-container-lowest rounded-3xl p-6 border border-surface-container shadow-soft flex flex-col items-center justify-center relative overflow-hidden">
              <span className="text-sm font-bold text-on-surface-variant uppercase tracking-widest mb-2">Time Left</span>
              <div className="text-5xl font-bold text-on-surface tracking-tighter">
                1:45
              </div>
            </div>
          </div>

          {/* Central Area: Instruksi Gerakan */}
          <div className="bg-surface-container-low rounded-3xl p-8 border border-surface-variant shadow-soft flex-1 flex flex-col min-h-[280px]">
            <div className="flex items-center gap-3 mb-6">
              <Info className="text-primary" size={28} />
              <h2 className="text-2xl font-bold text-on-surface tracking-tight">Instruksi Gerakan</h2>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-8">
              <div className="w-24 h-24 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shadow-sm">
                 {/* Lucide Dumbbell to replace Material Icon */}
                 <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.4 14.4 9.6 9.6"/>
                    <path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z"/>
                    <path d="m21.5 21.5-1.4-1.4"/>
                    <path d="M3.9 3.9 2.5 2.5"/>
                    <path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z"/>
                 </svg>
              </div>
              <p className="text-lg text-on-surface-variant max-w-[85%] leading-relaxed">
                Tarik perlahan ke arah bahu. Tahan posisi puncak selama 2 detik, lalu turunkan perlahan.
              </p>
            </div>
          </div>

          {/* Real-time Warning */}
          <div className="bg-error-container/80 backdrop-blur-sm border border-[#ffb4ab] rounded-2xl p-5 flex items-center gap-5 shadow-sm shrink-0 animate-[pulse_3s_ease-in-out_infinite]">
            <div className="w-14 h-14 rounded-full bg-on-error-container text-error-container flex items-center justify-center shrink-0">
               <AlertTriangle size={28} />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-on-error-container mb-1 tracking-tight">Bahu terlalu naik</h3>
              <p className="text-base font-medium text-on-error-container/90">Rilekskan bahu Anda. Tarik napas dalam.</p>
            </div>
          </div>

          {/* Large Action Buttons */}
          <div className="grid grid-cols-2 gap-4 mt-auto shrink-0 pt-2">
            <button className="h-[80px] bg-surface-container-high hover:bg-surface-variant text-on-surface rounded-2xl flex items-center justify-center gap-3 transition-all cursor-pointer shadow-sm active:scale-95 group border border-outline-variant/30">
              <Pause className="text-secondary group-hover:text-on-surface transition-colors" size={32} />
              <span className="text-xl font-bold tracking-wide">Pause</span>
            </button>
            <button className="h-[80px] bg-error hover:bg-on-error-container text-on-error rounded-2xl flex items-center justify-center gap-3 transition-all cursor-pointer shadow-sm active:scale-95 group">
              <Square className="group-hover:scale-110 transition-transform" size={28} fill="currentColor" />
              <span className="text-xl font-bold tracking-wide">Stop</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
