import {AlertTriangle, CheckCircle} from 'lucide-react';

interface WarningCardProps {
  title: string;
  message: string;
  isWarning?: boolean;
}

export default function WarningCard({title, message, isWarning = true}: WarningCardProps) {
  return (
    <div className={`${isWarning ? 'bg-error-container/80 border-[#ffb4ab] animate-[pulse_3s_ease-in-out_infinite]' : 'bg-surface-container-low border-outline-variant/30'} backdrop-blur-sm border rounded-2xl p-5 flex items-center gap-5 shadow-sm shrink-0`}>
      <div className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${isWarning ? 'bg-on-error-container text-error-container' : 'bg-primary-container text-on-primary-container'}`}>
        {isWarning ? <AlertTriangle size={28} /> : <CheckCircle size={28} />}
      </div>
      <div className="flex-1">
        <h3 className={`text-xl font-bold mb-1 tracking-tight ${isWarning ? 'text-on-error-container' : 'text-on-surface'}`}>
          {title}
        </h3>
        <p className={`text-base font-medium ${isWarning ? 'text-on-error-container/90' : 'text-on-surface-variant'}`}>
          {message}
        </p>
      </div>
    </div>
  );
}
