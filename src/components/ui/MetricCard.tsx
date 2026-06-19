import type {ReactNode} from 'react';

interface MetricCardProps {
  label: string;
  value: string;
  detail?: string;
  icon?: ReactNode;
  progressPercent?: number;
}

export default function MetricCard({
  label,
  value,
  detail,
  icon,
  progressPercent,
}: MetricCardProps) {
  return (
    <div className="bg-surface-container-lowest rounded-3xl p-6 border border-surface-container shadow-soft flex flex-col justify-center relative overflow-hidden">
      {typeof progressPercent === 'number' && (
        <div
          className="absolute bottom-0 left-0 h-2.5 bg-tertiary-container transition-all duration-500 ease-out"
          style={{width: `${progressPercent}%`}}
        />
      )}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div>
          <span className="text-sm font-bold text-on-surface-variant uppercase tracking-widest">
            {label}
          </span>
          <div className="text-5xl font-bold text-primary tracking-tighter mt-2">
            {value}
          </div>
          {detail && (
            <p className="text-sm font-medium text-on-surface-variant mt-2">
              {detail}
            </p>
          )}
        </div>
        {icon && (
          <div className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center text-outline shrink-0">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
