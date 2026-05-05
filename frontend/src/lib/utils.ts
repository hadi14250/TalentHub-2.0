import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    // Candidate statuses
    PENDING: 'bg-gray-100 text-gray-700',
    SHORTLISTED: 'bg-emerald-100 text-emerald-700',
    REJECTED: 'bg-red-100 text-red-700',
    TALENT_POOL: 'bg-purple-100 text-purple-700',
    ON_HOLD: 'bg-yellow-100 text-yellow-700',
    // Invitation statuses
    SENT: 'bg-blue-100 text-blue-700',
    OPENED: 'bg-cyan-100 text-cyan-700',
    COMPLETED: 'bg-green-100 text-green-700',
    EXPIRED: 'bg-red-100 text-red-700',
  };
  return colors[status] || 'bg-gray-100 text-gray-700';
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    // Candidate statuses
    PENDING: 'Pending',
    SHORTLISTED: 'Shortlisted',
    REJECTED: 'Rejected',
    TALENT_POOL: 'Talent Pool',
    ON_HOLD: 'On Hold',
    // Invitation statuses
    SENT: 'Invited',
    OPENED: 'Opened',
    COMPLETED: 'Completed',
    EXPIRED: 'Expired',
  };
  return labels[status] || status;
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + '...';
}

export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
