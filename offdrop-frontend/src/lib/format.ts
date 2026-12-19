import { BLOCKED_EXTENSIONS } from './fileSafety';

const MAX_SUBMISSION_MB = 300;

export const UPLOAD_LIMITS = {
  maxSubmissionMb: MAX_SUBMISSION_MB,
  maxSubmissionBytes: MAX_SUBMISSION_MB * 1024 * 1024,
  maxFiles: 5,
  blockedExtensions: BLOCKED_EXTENSIONS,
} as const;

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : value >= 10 ? 1 : 2)} ${units[i]}`;
}

export function formatTimeLeft(isoDate: string): string {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';

  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export function formatRelativeDate(isoDate: string): string {
  return new Date(isoDate).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatUploadEta(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  if (clamped <= 1) return 'About 1s left';
  if (clamped < 60) return `${clamped}s left`;

  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m left` : `${hours}h left`;
  }

  return secs > 0 ? `${minutes}m ${secs}s left` : `${minutes}m left`;
}