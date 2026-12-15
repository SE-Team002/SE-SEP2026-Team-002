export function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatSuggestedDuration(minutes?: number | null, fallback = 45): string {
  const value = typeof minutes === 'number' && minutes > 0 ? Math.round(minutes) : fallback;
  return `~${value}m`;
}

export function formatDateTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

/**
 * Maps system entity statuses to strict 4-Color system:
 * - Emerald: Active, Approved, Completed, Verified
 * - Yellow: Pending, Review, Action Required
 * - Black / Translucent: Neutral, Inactive, Closed
 */
export function getStatusBadgeClass(status: string): string {
  const map: Record<string, string> = {
    // Emerald
    active: 'badge-emerald',
    accepted: 'badge-emerald',
    completed: 'badge-emerald',
    approved_reallotted: 'badge-emerald',
    verified_active: 'badge-emerald',

    // Yellow
    pending: 'badge-yellow',
    pending_review: 'badge-yellow',
    mentor_accepted: 'badge-yellow',
    admin_review: 'badge-yellow',
    awaiting_first_meeting: 'badge-yellow',
    in_progress: 'badge-yellow',

    // Black / Translucent
    rejected: 'badge-black',
    terminated: 'badge-black',
    declined: 'badge-black',
    cancelled: 'badge-black',
  };
  return map[status] ?? 'badge-black';
}
