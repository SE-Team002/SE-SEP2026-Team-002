import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderGit2,
  History,
  MessageSquareText,
} from 'lucide-react';
import { mentorshipsApi, type ProgressEntry } from '@/api/mentorships';
import { formatDateTime } from '@/utils/format';
import {
  buildArtifactReviewSubmission,
  parseSyncWorkspaceEntries,
  SYNC_PULSE_STATUS_META,
  type PinnedArtifactItem,
  type SyncPulseItem,
} from '@/utils/syncBriefArtifacts';

interface SyncHistorySectionProps {
  id?: string;
  perspective: 'student' | 'mentor';
  relationshipId?: string;
  studentName?: string;
  progressEntries: ProgressEntry[];
  onUpdated?: () => void | Promise<void>;
}

type HistoryTab = 'all' | 'prep' | 'work' | 'guides';

type CombinedHistoryEntry =
  | { kind: 'prep'; timestamp: number; item: SyncPulseItem }
  | { kind: 'artifact'; timestamp: number; item: PinnedArtifactItem };

/** Full chronological history of Session Prep updates, shared project links, and study guides. */
export default function SyncHistorySection({
  id = 'shared-history',
  perspective,
  relationshipId,
  studentName,
  progressEntries,
  onUpdated,
}: SyncHistorySectionProps) {
  const isMentor = perspective === 'mentor';
  const [filter, setFilter] = useState<HistoryTab>('all');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const workspace = useMemo(
    () => parseSyncWorkspaceEntries(progressEntries),
    [progressEntries],
  );

  const allItems = useMemo<CombinedHistoryEntry[]>(() => {
    const entries: CombinedHistoryEntry[] = [
      ...workspace.pulses.map((item) => ({
        kind: 'prep' as const,
        timestamp: item.createdAt ? new Date(item.createdAt).getTime() : 0,
        item,
      })),
      ...workspace.artifacts.map((item) => ({
        kind: 'artifact' as const,
        timestamp: item.createdAt ? new Date(item.createdAt).getTime() : 0,
        item,
      })),
    ];
    return entries.sort((a, b) => b.timestamp - a.timestamp);
  }, [workspace.artifacts, workspace.pulses]);

  const visibleItems = useMemo(() => {
    if (filter === 'prep') return allItems.filter((e) => e.kind === 'prep');
    if (filter === 'work') {
      return allItems.filter((e) => e.kind === 'artifact' && e.item.kind === 'proof');
    }
    if (filter === 'guides') {
      return allItems.filter((e) => e.kind === 'artifact' && e.item.kind === 'resource');
    }
    return allItems;
  }, [allItems, filter]);

  async function handleStampChecked(art: PinnedArtifactItem) {
    if (!relationshipId) return;
    setSubmitting(true);
    try {
      const payload = buildArtifactReviewSubmission({
        artifactId: art.id,
        title: art.title,
        mentorNote: reviewNote.trim() || 'Checked by mentor.',
      });
      await mentorshipsApi.submitProgressUpdate(relationshipId, payload);
      setReviewingId(null);
      setReviewNote('');
      await onUpdated?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id={id}
      aria-label="Session Prep & Shared Links History"
      className="card p-5 space-y-4 text-black dark:text-white"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
        <div>
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <History size={15} className="text-emerald-600 dark:text-emerald-400" />
            <span>
              Session Prep &amp; Shared Links History
              {studentName ? ` · ${studentName}` : ''}
            </span>
          </h2>
          <p className="text-[11px] text-black/60 dark:text-white/60 mt-0.5">
            Complete record of session updates, questions, shared work links, and recommended study guides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono shrink-0">
          <span className="badge-emerald">{workspace.pulses.length} Updates</span>
          <span className="badge-black">{workspace.proofArtifacts.length} Shared Work</span>
          <span className="badge-yellow">{workspace.toolkitArtifacts.length} Study Guides</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {(
          [
            ['all', `All (${allItems.length})`, Compass],
            ['prep', `Session Prep (${workspace.pulses.length})`, MessageSquareText],
            ['work', `Shared Work (${workspace.proofArtifacts.length})`, FolderGit2],
            ['guides', `Study Guides (${workspace.toolkitArtifacts.length})`, BookOpen],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                  : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/10 dark:border-white/10 text-black/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={12} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {visibleItems.length === 0 ? (
        <p className="text-xs text-black/55 dark:text-white/55 p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 text-center">
          No session updates or shared links recorded yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((entry) => {
            if (entry.kind === 'prep') {
              const pulse = entry.item;
              const meta = SYNC_PULSE_STATUS_META[pulse.status];
              return (
                <div
                  key={`hist-prep-${pulse.id}`}
                  className="p-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${meta.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                        {meta.label}
                      </span>
                      <span className="badge-black text-[10px]">Session Prep</span>
                      {pulse.blockerTask && (
                        <span className="badge-yellow text-[10px]">
                          Task: {pulse.blockerTask}
                        </span>
                      )}
                    </div>
                    {pulse.createdAt && (
                      <span className="text-[11px] text-black/55 dark:text-white/55">
                        {formatDateTime(pulse.createdAt)}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-black/85 dark:text-white/90 whitespace-pre-line break-words leading-relaxed">
                    {pulse.question}
                  </p>

                  {pulse.artifactUrl && (
                    <a
                      href={pulse.artifactUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline break-all"
                    >
                      <FolderGit2 size={12} className="shrink-0" />
                      <span>{pulse.artifactTitle || pulse.artifactUrl}</span>
                      <ExternalLink size={10} className="shrink-0" />
                    </a>
                  )}

                  {pulse.mentorAckNote && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                      <CheckCircle2
                        size={13}
                        className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                      />
                      <p className="break-words">
                        <span className="font-bold">Mentor Reply: </span>
                        {pulse.mentorAckNote}
                      </p>
                    </div>
                  )}
                </div>
              );
            }

            const art = entry.item;
            const isProof = art.kind === 'proof';
            return (
              <div
                key={`hist-art-${art.id}`}
                className="p-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={isProof ? 'badge-black text-[10px]' : 'badge-emerald text-[10px]'}>
                        {isProof ? 'Shared Work' : 'Study Guide'}
                      </span>
                      <span className="badge-yellow text-[10px]">{art.categoryLabel}</span>
                      {art.url ? (
                        <a
                          href={art.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 break-words"
                        >
                          <span>{art.title}</span>
                          <ExternalLink size={11} className="shrink-0" />
                        </a>
                      ) : (
                        <span className="font-bold break-words">{art.title}</span>
                      )}
                    </div>
                    {art.createdAt && (
                      <p className="text-[11px] text-black/55 dark:text-white/55">
                        {formatDateTime(art.createdAt)}
                      </p>
                    )}
                  </div>

                  {isProof && (
                    art.reviewed ? (
                      <span className="badge-emerald text-[10px] inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 size={10} /> Checked
                      </span>
                    ) : isMentor && relationshipId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingId(art.id);
                          setReviewNote('');
                        }}
                        className="btn-primary text-[10px] py-1 px-2.5 shrink-0 cursor-pointer"
                      >
                        Mark Checked
                      </button>
                    ) : (
                      <span className="badge-yellow text-[10px] shrink-0">Waiting Check</span>
                    )
                  )}
                </div>

                {art.note && (
                  <p className="text-[11px] text-black/80 dark:text-white/85 whitespace-pre-line break-words leading-relaxed">
                    {art.note}
                  </p>
                )}

                {art.reviewed && art.mentorNote && (
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-200 bg-emerald-500/10 rounded-lg px-2.5 py-1.5 break-words">
                    <span className="font-bold">Mentor comment: </span>
                    {art.mentorNote}
                  </p>
                )}

                {isMentor && reviewingId === art.id && !art.reviewed && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <input
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Short comment (optional)…"
                      className="input text-[11px] py-1 flex-1 min-w-[160px]"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleStampChecked(art)}
                      className="btn-primary text-[10px] py-1 px-2.5 cursor-pointer"
                    >
                      Save Check
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewingId(null)}
                      className="btn-secondary text-[10px] py-1 px-2 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
