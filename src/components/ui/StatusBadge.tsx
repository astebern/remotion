import type {DeviceConnectionState} from '../../types/remotion';

interface StatusBadgeProps {
  state: DeviceConnectionState;
  label?: string;
}

const statusLabels: Record<DeviceConnectionState, string> = {
  connected: 'Terhubung',
  ready: 'Siap',
  calibrating: 'Kalibrasi',
  disconnected: 'Offline',
};

const statusClassNames: Record<DeviceConnectionState, string> = {
  connected: 'bg-tertiary-container text-on-tertiary-container',
  ready: 'bg-tertiary-container text-on-tertiary-container',
  calibrating: 'bg-secondary-container text-on-secondary-container',
  disconnected: 'bg-error-container text-on-error-container',
};

export default function StatusBadge({state, label}: StatusBadgeProps) {
  return (
    <span
      className={`px-4 py-1.5 text-sm font-bold rounded-full tracking-wide ${statusClassNames[state]}`}
    >
      {label ?? statusLabels[state]}
    </span>
  );
}
