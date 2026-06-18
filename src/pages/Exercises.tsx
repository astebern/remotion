import React from 'react';
import { Info, RotateCw, Clock, Play } from 'lucide-react';

export default function Exercises({ onStartSession }: { onStartSession: () => void }) {
  const exercisesList = [
    {
      id: 1,
      title: 'Elbow Flexion-Extension',
      description: 'Slowly bend and straighten your elbow, focusing on smooth, controlled motion.',
      reps: '10 Reps',
      time: '5 Min',
      imgSrc: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDWfhI740OMhGCH9lkLTP8dEb2Kx5NP6_CujhPjY3tJ2EHtyGah3ew3-23d1a6-8wWk5ywVjslKiLa8XANpEfLrVtdfEtkOYiJfatxNVsCAxyhRJRcuzfurAH1X4kttJoH3arysq3bigSO7xaPnJUnC3CW-M0dQTm53wXZbFcupaLc2jBndmaionj87MLAfAIdfNQEVbjTgAOEiA1H8pYss6NnaJ0XNphDLAzpZ0RydcTGpiup3hx7Eo2vb-b-H41YtZfLJZP83'
    },
    {
      id: 2,
      title: 'Wrist Rotation',
      description: 'Support your forearm and gently rotate your wrist in full circles.',
      reps: '10 Reps',
      time: '4 Min',
      imgSrc: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBpr9xhzSK-Zu1dxvkjmtqhyONfyRNu2BNXYlaIu6qs7Rvs4a-lkkNEk6j3WgXmrYNGx3Kq8epoZ2cLmDrjUn1y79LCplpUHN3nep75nzNZrgHZ4MFkmc8ZXvAT7hvlAW3oYUZ-T8ud7HhXXfPjz-Exri3c8vdlUtPn1tQbY4p3gT8MXC0t9FaBPfmCvKycD3_YgAKV6ocAotVxdvuHNrMxhbH8WToOk5CrLPFDiEzK9EwJXMHVJmpwL9NbHvptChBmA0vtwEL7'
    },
    {
      id: 3,
      title: 'Grip Exercise',
      description: 'Squeeze the therapy ball firmly, hold for a second, and slowly release.',
      reps: '15 Reps',
      time: '3 Min',
      imgSrc: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCdFe03If8qN0NrQ2WTmkmU2U_KeLi-qwScBNH1dju9Kr6P69n4AKBG3jtmIW_sUgpGeWQOvkVUNyvA-dUTBX9KK8EMJ5V-4DyLqqgtXMu96GQC-VIY8oMkIFhT5ZIj7bm-KopcwgOtZu7JPUdSXTupwWnceiigL3JmlqstQ7MIypih5E7djQl4uLi_wZjgTFHyL1sg3WbpG0Z5fc8rdKqwO1qVGq1mp0LYUErpndDCSIGtd8NL3XoDbe9Fc5Z0dnANvRTkm9LE'
    }
  ];

  return (
    <div className="px-6 py-8 md:px-10 md:py-12 w-full max-w-4xl mx-auto flex flex-col gap-10">
      
      {/* Page Header */}
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-on-background">Today's Exercises</h1>
        <p className="text-lg text-on-surface-variant max-w-2xl leading-relaxed">
          Complete these movements slowly and deliberately. Your ReMotion system will guide you through each step.
        </p>
      </div>

      {/* Exercises List */}
      <div className="flex flex-col gap-6">
        {exercisesList.map((exercise) => (
          <article 
            key={exercise.id} 
            className="group bg-surface-container-lowest rounded-3xl p-6 sm:p-8 shadow-soft border border-surface-variant/50 hover:shadow-soft-lg transition-all duration-300 flex flex-col sm:flex-row gap-8 items-center relative overflow-hidden"
          >
            {/* Ambient Glow on Hover */}
            <div className="absolute -top-32 -right-32 w-64 h-64 bg-primary-fixed/20 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"></div>

            {/* Image Container */}
            <div className="w-full sm:w-56 h-56 rounded-2xl bg-surface-container flex-shrink-0 overflow-hidden relative border border-outline-variant/20 transform group-hover:-translate-y-1 transition-transform duration-500">
              <img 
                src={exercise.imgSrc} 
                alt={exercise.title} 
                className="w-full h-full object-cover mix-blend-multiply opacity-90"
              />
            </div>

            {/* Content Container */}
            <div className="flex flex-col flex-grow w-full h-full justify-between">
              <div>
                <div className="flex justify-between items-start mb-3">
                  <h2 className="text-2xl font-bold text-on-surface tracking-tight">{exercise.title}</h2>
                  <button className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container hover:bg-[#c1d3e0] transition-colors shrink-0">
                    <Info size={20} />
                  </button>
                </div>
                <p className="text-base text-on-surface-variant mb-6 leading-relaxed">
                  {exercise.description}
                </p>
              </div>

              {/* Badges & Action */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mt-auto">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2 text-primary font-semibold bg-primary-container/20 px-4 py-2 rounded-full text-sm tracking-wide">
                    <RotateCw size={18} />
                    {exercise.reps}
                  </div>
                  <div className="flex items-center gap-2 text-on-surface-variant font-medium bg-surface-container-high px-4 py-2 rounded-full text-sm">
                    <Clock size={18} />
                    {exercise.time}
                  </div>
                </div>

                <button 
                  onClick={onStartSession}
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
