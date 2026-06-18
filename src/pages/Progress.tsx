import React from 'react';
import { Award, Calendar, TrendingUp, HandMetal, BrainCircuit } from 'lucide-react';

export default function Progress() {
  return (
    <div className="px-6 py-8 md:px-10 md:py-12 flex flex-col gap-8 w-full max-w-6xl mx-auto">
      {/* Page Header */}
      <div>
        <h2 className="text-4xl md:text-5xl font-bold text-on-background tracking-tight mb-2">Weekly Progress</h2>
        <p className="text-lg text-on-surface-variant">Here is a detailed look at your recovery journey.</p>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Summary Card (Affirmative Feedback) */}
        <div className="md:col-span-8 bg-gradient-to-br from-tertiary-container to-primary-container rounded-3xl p-8 flex flex-col justify-center relative overflow-hidden shadow-soft text-white min-h-[220px]">
          {/* Decorative abstraction */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4"></div>
          
          <div className="relative z-10 flex flex-col sm:flex-row items-start gap-6">
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-sm border border-white/20">
              <Award size={32} className="text-white" strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-3xl font-bold text-white mb-3 leading-tight tracking-tight">Progress meningkat dibanding minggu lalu</h3>
              <p className="text-white/90 text-lg leading-relaxed max-w-2xl">
                You completed 3 more sessions than last week. Your consistent effort is building strong neural pathways. Keep going!
              </p>
            </div>
          </div>
        </div>

        {/* Adherence Card */}
        <div className="md:col-span-4 bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col justify-between min-h-[220px]">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-on-surface-variant uppercase tracking-wider">Adherence</h4>
            <Calendar size={20} className="text-primary" />
          </div>
          
          <div className="flex-1 flex flex-col justify-center items-center relative">
            {/* Circular Progress Simulation */}
            <div className="relative flex items-center justify-center w-36 h-36">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle className="stroke-surface-container-high" cx="50" cy="50" fill="none" r="40" strokeWidth="8"></circle>
                <circle className="stroke-primary drop-shadow-sm transition-all duration-1000 ease-in-out" cx="50" cy="50" fill="none" r="40" strokeDasharray="251.2" strokeDashoffset="37.68" strokeLinecap="round" strokeWidth="8"></circle>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className="text-4xl font-bold text-on-surface leading-none tracking-tight">85<span className="text-xl">%</span></span>
              </div>
            </div>
          </div>
          <p className="text-sm font-medium text-center text-on-surface-variant mt-4">17/20 Sessions Completed</p>
        </div>

        {/* Line Chart: Average ROM */}
        <div className="md:col-span-6 bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col min-h-[320px]">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h4 className="text-2xl font-bold text-on-surface tracking-tight mb-1">Average ROM</h4>
              <p className="text-base text-on-surface-variant">Shoulder Flexion (Degrees)</p>
            </div>
            <div className="bg-secondary-container text-on-secondary-container px-4 py-1.5 rounded-full text-sm font-bold flex items-center gap-1.5">
              <TrendingUp size={16} strokeWidth={3} />
              +12°
            </div>
          </div>
          
          <div className="flex-1 relative w-full h-full min-h-[160px] flex items-end">
            <svg className="w-full h-full absolute inset-0" preserveAspectRatio="none" viewBox="0 0 400 150">
              {/* Grid lines */}
              <line className="text-on-surface" stroke="currentColor" strokeDasharray="4 4" strokeOpacity="0.1" x1="0" x2="400" y1="10" y2="10"></line>
              <line className="text-on-surface" stroke="currentColor" strokeDasharray="4 4" strokeOpacity="0.1" x1="0" x2="400" y1="80" y2="80"></line>
              <line className="text-on-surface" stroke="currentColor" strokeOpacity="0.1" x1="0" x2="400" y1="150" y2="150"></line>
              {/* Area under line */}
              <path d="M 0,130 C 50,120 80,140 130,90 C 180,40 220,70 270,50 C 320,30 360,20 400,10 L 400,150 L 0,150 Z" fill="url(#romGradient)" opacity="0.2"></path>
              {/* The Line */}
               <path className="stroke-primary drop-shadow-md" d="M 0,130 C 50,120 80,140 130,90 C 180,40 220,70 270,50 C 320,30 360,20 400,10" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4"></path>
              <defs>
                <linearGradient id="romGradient" x1="0%" x2="0%" y1="0%" y2="100%">
                  <stop offset="0%" stopColor="#008376" stopOpacity="1"></stop>
                  <stop offset="100%" stopColor="#008376" stopOpacity="0"></stop>
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute bottom-0 left-0 w-full flex justify-between text-xs font-medium text-on-surface-variant translate-y-6">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>
          </div>
        </div>

        {/* Line Chart: Grip Strength */}
        <div className="md:col-span-6 bg-surface-container-lowest rounded-3xl p-8 border border-outline-variant/30 shadow-soft flex flex-col min-h-[320px]">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h4 className="text-2xl font-bold text-on-surface tracking-tight mb-1">Grip Strength</h4>
              <p className="text-base text-on-surface-variant flex items-center gap-2">
                <HandMetal size={18} /> Right Hand (kg)
              </p>
            </div>
            <div className="bg-secondary-container text-on-secondary-container px-4 py-1.5 rounded-full text-sm font-bold flex items-center gap-1.5">
              <TrendingUp size={16} strokeWidth={3} />
              +2.5kg
            </div>
          </div>
          
          <div className="flex-1 relative w-full h-full min-h-[160px] flex items-end">
            <svg className="w-full h-full absolute inset-0" preserveAspectRatio="none" viewBox="0 0 400 150">
              <line className="text-on-surface" stroke="currentColor" strokeDasharray="4 4" strokeOpacity="0.1" x1="0" x2="400" y1="20" y2="20"></line>
              <line className="text-on-surface" stroke="currentColor" strokeDasharray="4 4" strokeOpacity="0.1" x1="0" x2="400" y1="85" y2="85"></line>
              <line className="text-on-surface" stroke="currentColor" strokeOpacity="0.1" x1="0" x2="400" y1="150" y2="150"></line>
              <path className="stroke-inverse-primary drop-shadow-md" d="M 0,140 C 60,135 100,110 160,115 C 220,120 260,80 320,60 C 360,40 380,30 400,20" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4"></path>
            </svg>
            <div className="absolute bottom-0 left-0 w-full flex justify-between text-xs font-medium text-on-surface-variant translate-y-6">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>
          </div>
        </div>

        {/* Movement Quality Metric Box */}
        <div className="md:col-span-12 bg-surface-container-low rounded-3xl p-8 border border-outline-variant/30 flex flex-col md:flex-row items-center gap-8 mt-4 shadow-soft">
          <div className="flex-1">
            <h4 className="text-2xl font-bold text-on-surface flex items-center gap-3 tracking-tight mb-3">
              <BrainCircuit className="text-primary" size={28} />
              Movement Quality Score
            </h4>
            <p className="text-lg text-on-surface-variant max-w-2xl leading-relaxed">
              This score reflects the smoothness and control of your exercises. A higher score means your movements are becoming more deliberate and natural, reducing the risk of compensation patterns.
            </p>
          </div>
          
          <div className="w-full md:w-auto bg-surface-container-lowest p-8 rounded-3xl shadow-sm border border-outline-variant/20 flex flex-col items-center min-w-[240px]">
            <div className="text-6xl font-bold text-primary tracking-tight">
              92<span className="text-2xl text-on-surface-variant">/100</span>
            </div>
            <div className="w-full bg-surface-container-high h-3.5 rounded-full mt-5 overflow-hidden">
              <div className="bg-primary h-full rounded-full w-[92%] transition-all duration-1000 ease-out shadow-[inset_0_-2px_4px_rgba(0,0,0,0.1)]"></div>
            </div>
            <p className="text-sm font-bold text-tertiary mt-3 uppercase tracking-wider">Excellent control</p>
          </div>
        </div>

      </div>
    </div>
  );
}
