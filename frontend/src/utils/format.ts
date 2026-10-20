import { format, formatDistanceToNow, parseISO } from 'date-fns';

export function formatDate(dateString: string): string {
  return format(parseISO(dateString), 'dd MMM yyyy');
}

export function formatDateTime(dateString: string): string {
  return format(parseISO(dateString), 'dd MMM yyyy, h:mm a');
}

export function timeAgo(dateString: string): string {
  return formatDistanceToNow(parseISO(dateString), { addSuffix: true });
}

export function formatRequestStatus(status: string): string {
  const map: Record<string, string> = {
    pending: 'Pending',
    mentor_accepted: 'Mentor Accepted',
    admin_review: 'Under Admin Review',
    approved: 'Approved',
    rejected: 'Rejected',
  };
  return map[status] ?? status;
}

export function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    pending: 'bg-zinc-100 text-zinc-900 border border-zinc-300',
    mentor_accepted: 'bg-zinc-200 text-zinc-900 border border-zinc-400',
    admin_review: 'bg-zinc-100 text-zinc-800 border border-zinc-300',
    approved: 'bg-black text-white border border-black',
    rejected: 'bg-zinc-100 text-zinc-600 border border-zinc-300',
    active: 'bg-black text-white border border-black',
    completed: 'bg-zinc-100 text-zinc-700 border border-zinc-300',
    terminated: 'bg-zinc-100 text-zinc-500 border border-zinc-300',
  };
  return map[status] ?? 'bg-zinc-100 text-zinc-800 border border-zinc-300';
}
