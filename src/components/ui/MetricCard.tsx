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
    <div className="bg-surface-container-lowest rounded-2xl md:rounded-3xl p-4 md:p-5 border border-surface-container shadow-soft flex flex-col justify-start relative overflow-hidden">
      {typeof progressPercent === 'number' && (
        <div
          className="absolute bottom-0 left-0 h-2.5 bg-tertiary-container transition-all duration-500 ease-out"
          style={{width: `${progressPercent}%`}}
        />
      )}
      <div className="relative z-10 flex items-start justify-between gap-2 md:gap-4">
        <div className="flex-1 min-w-0">
          <span className="text-[10px] md:text-sm font-bold text-on-surface-variant uppercase tracking-widest break-words leading-tight">
            {label}
          </span>
          <div className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-bold text-primary tracking-tight md:tracking-tighter mt-1 md:mt-2 break-words">
            {value}
          </div>
          {detail && (
            <p className="text-sm font-medium text-on-surface-variant mt-2">
              {detail}
            </p>
          )}
        </div>
        {icon && (
          <div className="w-8 h-8 md:w-11 md:h-11 rounded-full bg-surface-container flex items-center justify-center text-outline shrink-0 [&>svg]:w-4 [&>svg]:h-4 md:[&>svg]:w-5 md:[&>svg]:h-5">
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
