export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function formatReps(completed: number, target: number): string {
  return `${completed}/${target}`;
}

export function formatMinutes(minutes: number): string {
  return `${minutes} menit`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds
    .toString()
    .padStart(2, '0')}`;
}

export function formatDateLabel(value: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

export function formatDegrees(value: number): string {
  return `${Math.round(value)} derajat`;
}

export type PostureSeverity = "positive" | "info" | "warning" | "high";

export function getPostureSeverity(postureWarning?: string | null): PostureSeverity {
  switch (postureWarning) {
    case "Posture acceptable":
      return "positive";
    case "No posture data available":
      return "info";
    case "Camera frame is unclear":
      return "warning";
    case "Shoulder compensation detected":
      return "warning";
    case "Body tilt detected":
      return "warning";
    case "Shoulder compensation and body tilt detected":
      return "high";
    default:
      return postureWarning ? "warning" : "info";
  }
}
