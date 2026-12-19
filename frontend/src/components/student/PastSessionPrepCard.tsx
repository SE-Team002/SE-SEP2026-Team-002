import { useMemo } from 'react';
import { Compass, ExternalLink } from 'lucide-react';
import type { ProgressEntry } from '@/api/mentorships';
import { formatDateTime } from '@/utils/format';
import { parseSyncWorkspaceEntries, type SyncPulseStatus } from '@/utils/syncBriefArtifacts';

const STATUS_BADGE: Record<SyncPulseStatus, { label: string; cls: string }> = {
  moving: {
    label: 'Going Well',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  },
  stuck: {
    label: 'Need Help',
    cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
  },
  blocked: {
    label: 'Stuck',
    cls: 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35',
  },
};

/** Every Session Prep update the student sent in this mentorship, newest first. */
export default function PastSessionPrepCard({ progressEntries }: { progressEntries: ProgressEntry[] }) {
  const pulses = useMemo(() => parseSyncWorkspaceEntries(progressEntries).pulses, [progressEntries]);

  return (
    <div className="card p-5 space-y-3">
      <h2 className="font-bold text-sm flex items-center gap-1.5">
        <Compass size={15} className="text-emerald-500" />
        Past Session Prep ({pulses.length})
      </h2>
      {pulses.length === 0 ? (
        <p className="text-xs text-black/50 dark:text-white/50">
          No session prep updates sent yet. Share one from Session Prep on your dashboard.
        </p>
      ) : (
        <div className="space-y-2">
          {pulses.map((pulse) => {
            const badge = STATUS_BADGE[pulse.status] || STATUS_BADGE.moving;
            return (
              <div
                key={pulse.id}
                className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {pulse.blockerTask ? `Task: ${pulse.blockerTask}` : 'Session Prep update'}
                  </p>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                {pulse.createdAt && (
                  <p className="text-[10px] text-black/50 dark:text-white/50 font-mono">
                    {formatDateTime(pulse.createdAt)}
                  </p>
                )}
                {pulse.question && (
                  <p className="text-black/75 dark:text-white/80 leading-relaxed break-words">{pulse.question}</p>
                )}
                {pulse.artifactUrl && (
                  <a
                    href={pulse.artifactUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline break-all"
                  >
                    <ExternalLink size={11} /> {pulse.artifactTitle || 'Shared Link'}
                  </a>
                )}
                {pulse.mentorAckNote && (
                  <p className="text-[11px] text-black/60 dark:text-white/65 border-l-2 border-emerald-500/50 pl-2">
                    <span className="font-semibold">Mentor reply:</span> {pulse.mentorAckNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
