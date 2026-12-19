import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderGit2,
  Loader2,
  MessageSquare,
  Pin,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { aiApi, type StudyGuideSuggestion } from '@/api/ai';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
} from '@/api/mentorships';
import type { StudentDetails } from '@/api/students';
import { formatDateTime } from '@/utils/format';
import type { DashboardTaskItem } from '@/utils/progressTasks';
import {
  buildArtifactPinSubmission,
  buildArtifactReviewSubmission,
  buildPreCallAckSubmission,
  buildPreCallPulseSubmission,
  getDegreeWorkspaceConfig,
  parseSyncWorkspaceEntries,
  SYNC_PULSE_STATUS_META,
  type MenteeAttentionLevel,
  type MenteeAttentionSummary,
  type PinnedArtifactItem,
  type StarterTemplateItem,
  type SyncPulseStatus,
} from '@/utils/syncBriefArtifacts';
import { toSafeExternalUrl } from '@/utils/url';

interface SyncWorkspaceCardProps {
  perspective: 'student' | 'mentor';
  relationshipId?: string;
  studentProgram?: string | null;
  studentName?: string | null;
  studentProfile?: StudentDetails | null;
  tasks: DashboardTaskItem[];
  sessions?: MentorshipSessionItem[];
  progressEntries: ProgressEntry[];
  nextSessionTopic?: string | null;
  menteePortfolio?: MenteeAttentionSummary[];
  onSelectMentee?: (relationshipId: string) => void;
  onUpdated?: () => void | Promise<void>;
}

const PULSE_META = SYNC_PULSE_STATUS_META;

function attentionChipStyle(level: MenteeAttentionLevel, active: boolean): string {
  const ring = active ? 'ring-2 ring-emerald-500/60 shadow-xs' : 'opacity-90 hover:opacity-100';
  if (level === 'blocked' || level === 'feedback_due') {
    return `${ring} bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/30`;
  }
  if (level === 'unreviewed' || level === 'stuck' || level === 'silent') {
    return `${ring} bg-amber-500/12 text-amber-800 dark:text-amber-200 border-amber-500/30`;
  }
  return `${ring} bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-500/25`;
}

/** Plain-language session check-in and shared project/study links card replacing ProgressArcCard. */
export default function SyncWorkspaceCard({
  perspective,
  relationshipId,
  studentProgram,
  studentName,
  studentProfile,
  tasks,
  progressEntries,
  nextSessionTopic,
  menteePortfolio,
  onSelectMentee,
  onUpdated,
}: SyncWorkspaceCardProps) {
  const isMentor = perspective === 'mentor';
  const effectiveProgram = studentProgram ?? studentProfile?.program ?? null;
  const degreeConfig = useMemo(
    () => getDegreeWorkspaceConfig(effectiveProgram),
    [effectiveProgram],
  );
  const workspace = useMemo(
    () => parseSyncWorkspaceEntries(progressEntries),
    [progressEntries],
  );

  const [activeTab, setActiveTab] = useState<'pulse' | 'vault'>('pulse');
  const [hoveredTab, setHoveredTab] = useState<'pulse' | 'vault' | null>(null);
  const [pulseFormOpen, setPulseFormOpen] = useState(false);
  const [pulseStatus, setPulseStatus] = useState<SyncPulseStatus>('moving');
  const [pulseQuestion, setPulseQuestion] = useState('');
  const [pulseTask, setPulseTask] = useState('');
  const [pulseUrl, setPulseUrl] = useState('');
  const [ackDraft, setAckDraft] = useState('');
  const [ackOpen, setAckOpen] = useState(false);

  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinCategory, setPinCategory] = useState<string>('');
  const [pinTitle, setPinTitle] = useState('');
  const [pinUrl, setPinUrl] = useState('');
  const [pinNote, setPinNote] = useState('');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiQuestions, setAiQuestions] = useState<string[]>([]);
  const [aiGuidesLoading, setAiGuidesLoading] = useState(false);
  const [aiGuides, setAiGuides] = useState<StudyGuideSuggestion[]>([]);

  const showStudentPulseForm =
    !isMentor && (!workspace.latestPulse || pulseFormOpen);
  const activeCategory =
    pinCategory ||
    (isMentor ? degreeConfig.toolkitCategories[0] : degreeConfig.proofCategories[0]);

  const firstName = (studentName || studentProfile?.display_name || 'Mentee').split(' ')[0];

  async function handleSendPulse(e: React.FormEvent) {
    e.preventDefault();
    if (!relationshipId) return;
    if (!pulseQuestion.trim() && !pulseUrl.trim()) {
      setError('Write a quick update or paste a link before sending.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildPreCallPulseSubmission({
        status: pulseStatus,
        question:
          pulseQuestion.trim() ||
          `Shared link for upcoming session (${PULSE_META[pulseStatus].label})`,
        blockerTask: pulseTask || undefined,
        artifactUrl: pulseUrl || undefined,
        authorRole: isMentor ? 'mentor' : 'student',
      });
      await mentorshipsApi.submitProgressUpdate(relationshipId, payload);
      setPulseQuestion('');
      setPulseTask('');
      setPulseUrl('');
      setPulseFormOpen(false);
      await onUpdated?.();
    } catch {
      setError('Could not save your update. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDraftWithAi() {
    if (!relationshipId) return;
    setAiDrafting(true);
    setError(null);
    try {
      const draft = await aiApi.draftSessionPrep(relationshipId, {
        note: pulseQuestion.trim() || undefined,
        intent: PULSE_META[pulseStatus].label,
      });
      if (draft.message) setPulseQuestion(draft.message);
      setAiQuestions(draft.questions || []);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'AI drafting is unavailable right now.';
      setError(message);
    } finally {
      setAiDrafting(false);
    }
  }

  async function handleSuggestGuides() {
    if (!relationshipId) return;
    setAiGuidesLoading(true);
    setError(null);
    try {
      const res = await aiApi.suggestStudyGuides(relationshipId, {
        categories: [...degreeConfig.toolkitCategories],
      });
      setAiGuides(res.guides || []);
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'AI suggestions are unavailable right now.';
      setError(message);
    } finally {
      setAiGuidesLoading(false);
    }
  }

  function applyGuideSuggestion(guide: StudyGuideSuggestion) {
    setPinTitle(guide.title);
    if (guide.category && degreeConfig.toolkitCategories.includes(guide.category)) {
      setPinCategory(guide.category);
    }
    setPinNote(guide.note || '');
    if (guide.search_query) {
      setPinUrl(`https://www.google.com/search?q=${encodeURIComponent(guide.search_query)}`);
    }
  }

  async function handleAckPulse(e: React.FormEvent) {
    e.preventDefault();
    if (!relationshipId || !workspace.latestPulse) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildPreCallAckSubmission({
        targetPulseId: workspace.latestPulse.id,
        mentorAckNote: ackDraft.trim() || 'Got it — we will cover this first in our next session.',
      });
      await mentorshipsApi.submitProgressUpdate(relationshipId, payload);
      setAckDraft('');
      setAckOpen(false);
      await onUpdated?.();
    } catch {
      setError('Could not save your reply.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePinArtifact(e: React.FormEvent) {
    e.preventDefault();
    if (!relationshipId) return;
    if (!pinTitle.trim()) {
      setError('Please enter a short title.');
      return;
    }
    if (pinUrl.trim() && !toSafeExternalUrl(pinUrl.trim())) {
      setError('Please enter a valid web link starting with http:// or https://.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildArtifactPinSubmission({
        kind: isMentor ? 'resource' : 'proof',
        categoryLabel: activeCategory,
        title: pinTitle,
        url: pinUrl || undefined,
        note: pinNote || undefined,
        addedByRole: isMentor ? 'mentor' : 'student',
      });
      await mentorshipsApi.submitProgressUpdate(relationshipId, payload);
      setPinTitle('');
      setPinUrl('');
      setPinNote('');
      setPinCategory('');
      setPinFormOpen(false);
      await onUpdated?.();
    } catch {
      setError('Could not save link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStampReviewed(artifact: PinnedArtifactItem) {
    if (!relationshipId) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildArtifactReviewSubmission({
        artifactId: artifact.id,
        title: artifact.title,
        mentorNote: reviewNote.trim() || 'Checked by mentor.',
      });
      await mentorshipsApi.submitProgressUpdate(relationshipId, payload);
      setReviewingId(null);
      setReviewNote('');
      await onUpdated?.();
    } catch {
      setError('Could not save review status.');
    } finally {
      setSubmitting(false);
    }
  }

  function applyStarterTemplate(tpl: StarterTemplateItem) {
    setPinFormOpen(true);
    setPinCategory(tpl.categoryLabel);
    setPinTitle(tpl.title);
    setPinUrl(tpl.url);
    setPinNote(tpl.note);
  }

  const pendingTasks = tasks.filter((t) => !t.done);
  const pulseBadge = workspace.latestPulse ? PULSE_META[workspace.latestPulse.status] : null;
  const topPulses = workspace.pulses.slice(0, 5);
  const topArtifacts = workspace.artifacts.slice(0, 5);
  const topProofs = topArtifacts.filter((a) => a.kind === 'proof');
  const topGuides = topArtifacts.filter((a) => a.kind === 'resource');
  const fullHistoryHref = isMentor
    ? '/dashboard/mentor/mentees#shared-history'
    : '/dashboard/student/mentorship#shared-history';

  return (
    <section
      aria-label={isMentor ? 'Mentee Check-Ins & Shared Links' : 'Session Prep & Shared Links'}
      className="card p-5 flex flex-col justify-between gap-4 h-full text-black dark:text-white"
    >
      {/* Top Header + Symmetrical 50/50 Tabs Slider */}
      <div className="space-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Compass size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="font-bold text-sm text-black dark:text-white">
              {isMentor ? 'Mentee Check-Ins & Shared Links' : 'Session Prep & Shared Links'}
            </h2>
            <span className="badge-emerald text-[10px] font-semibold">
              {degreeConfig.shortLabel}
            </span>
          </div>
          <p className="text-[11px] text-black/55 dark:text-white/55 mt-0.5 leading-relaxed">
            {(() => {
              const previewTab = hoveredTab ?? activeTab;
              if (isMentor) {
                return previewTab === 'vault'
                  ? `Review ${firstName}'s shared project links, mark work checked, and save helpful study guides.`
                  : `See how ${firstName} is doing, spot any blockers, and reply to questions before your next session.`;
              }
              return previewTab === 'vault'
                ? 'Share project links, code, or assignments for review, and open study guides saved by your mentor.'
                : 'Share how you are doing, note where you need help, and list questions for your next session.';
            })()}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Session Prep and Shared Links"
          className="relative grid grid-cols-2 p-1 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] border border-black/10 dark:border-white/10 w-full select-none overflow-hidden"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-emerald-600 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
              activeTab === 'vault' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pulse'}
            onClick={() => setActiveTab('pulse')}
            onMouseEnter={() => setHoveredTab('pulse')}
            onMouseLeave={() => setHoveredTab(null)}
            onFocus={() => setHoveredTab('pulse')}
            onBlur={() => setHoveredTab(null)}
            className={`relative z-10 min-h-[2.125rem] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-200 cursor-pointer inline-flex items-center justify-center gap-1.5 leading-tight text-center ${
              activeTab === 'pulse'
                ? 'slider-tab-active text-white'
                : 'text-black/75 dark:text-white/80 hover:text-black dark:hover:text-white'
            }`}
          >
            {pulseBadge && (
              <span className={`w-2 h-2 rounded-full shrink-0 ${pulseBadge.dotClass}`} />
            )}
            <span>Session Prep</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vault'}
            onClick={() => setActiveTab('vault')}
            onMouseEnter={() => setHoveredTab('vault')}
            onMouseLeave={() => setHoveredTab(null)}
            onFocus={() => setHoveredTab('vault')}
            onBlur={() => setHoveredTab(null)}
            className={`relative z-10 min-h-[2.125rem] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-200 cursor-pointer inline-flex items-center justify-center gap-1.5 leading-tight text-center ${
              activeTab === 'vault'
                ? 'slider-tab-active text-white'
                : 'text-black/75 dark:text-white/80 hover:text-black dark:hover:text-white'
            }`}
          >
            <span>Work &amp; Guides</span>
            <span
              className={`inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded-full text-[10px] font-mono leading-none shrink-0 transition-colors duration-200 ${
                isMentor && workspace.unreviewedProofCount > 0
                  ? 'bg-amber-400 text-black font-extrabold'
                  : activeTab === 'vault'
                    ? 'bg-white/20 text-white'
                    : 'bg-black/10 dark:bg-white/15 text-black/80 dark:text-white/85'
              }`}
            >
              {workspace.artifacts.length}
            </span>
          </button>
        </div>

        {/* Mentor: Cross-Mentee Overview */}
        {isMentor && menteePortfolio && menteePortfolio.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
              All Your Mentees
            </p>
            <div className="flex flex-wrap gap-1.5">
              {menteePortfolio.map((item) => {
                const isSelected = item.id === relationshipId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectMentee?.(item.id)}
                    title={item.detailText}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border inline-flex flex-wrap items-center gap-1.5 transition cursor-pointer ${attentionChipStyle(
                      item.level,
                      isSelected,
                    )}`}
                  >
                    <span className="break-words">{item.studentName.split(' ')[0]}</span>
                    <span className="font-mono font-bold">· {item.badgeText}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* TAB 1: SESSION PREP */}
      {activeTab === 'pulse' ? (
        <div className="space-y-3 flex-1 flex flex-col justify-between">
          {workspace.latestPulse ? (
            <div className="p-3.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      PULSE_META[workspace.latestPulse.status].badgeClass
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        PULSE_META[workspace.latestPulse.status].dotClass
                      }`}
                    />
                    {PULSE_META[workspace.latestPulse.status].label}
                  </span>
                  {workspace.latestPulse.blockerTask && (
                    <span className="badge-black text-[10px]">
                      Task: {workspace.latestPulse.blockerTask}
                    </span>
                  )}
                </div>

                {!isMentor && (
                  <button
                    type="button"
                    onClick={() => setPulseFormOpen((prev) => !prev)}
                    className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {pulseFormOpen ? 'Cancel Edit' : 'Edit Update'}
                  </button>
                )}
              </div>

              <p className="text-xs text-black/85 dark:text-white/90 whitespace-pre-line break-words leading-relaxed">
                {workspace.latestPulse.question}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-black/50 dark:text-white/50">
                {workspace.latestPulse.artifactUrl ? (
                  <a
                    href={workspace.latestPulse.artifactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                  >
                    <FolderGit2 size={11} />
                    <span>{workspace.latestPulse.artifactTitle || 'Shared Link'}</span>
                    <ExternalLink size={10} />
                  </a>
                ) : (
                  <span>
                    {workspace.latestPulse.createdAt
                      ? `Updated ${formatDateTime(workspace.latestPulse.createdAt)}`
                      : 'Latest update'}
                  </span>
                )}
                {workspace.latestPulse.createdAt && workspace.latestPulse.artifactUrl && (
                  <span>{formatDateTime(workspace.latestPulse.createdAt)}</span>
                )}
              </div>

              {workspace.latestPulse.mentorAckNote && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <p className="break-words">
                    <span className="font-bold">Mentor Reply: </span>
                    {workspace.latestPulse.mentorAckNote}
                  </p>
                </div>
              )}

              {isMentor && (!workspace.latestPulse.mentorAckNote || ackOpen) && (
                <form onSubmit={handleAckPulse} className="flex flex-wrap gap-2 pt-1">
                  <input
                    value={ackDraft}
                    onChange={(e) => setAckDraft(e.target.value)}
                    placeholder={`Short reply for ${firstName} (e.g. "We will look at this first")…`}
                    className="input text-xs py-1.5 flex-1 min-w-[180px]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary text-[11px] py-1.5 px-3 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                    <span>Reply</span>
                  </button>
                </form>
              )}

              {isMentor && workspace.latestPulse.mentorAckNote && !ackOpen && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setAckOpen(true)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Edit reply
                  </button>
                </div>
              )}
            </div>
          ) : isMentor ? (
            <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-dashed border-black/15 dark:border-white/15 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-black/80 dark:text-white/85">
                <AlertCircle size={14} className="text-amber-500 shrink-0" />
                <span>No update shared by {firstName} yet</span>
              </div>
              <p className="text-[11px] text-black/60 dark:text-white/60 leading-relaxed">
                {pendingTasks.length > 0
                  ? `${pendingTasks.length} pending task(s)${
                      nextSessionTopic ? ` · Next topic: ${nextSessionTopic}` : ''
                    }. Share a helpful study guide or message ${firstName} to ask how things are going.`
                  : `All current tasks are done${
                      nextSessionTopic ? ` · Next topic: ${nextSessionTopic}` : ''
                    }.`}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('vault');
                    setPinFormOpen(true);
                  }}
                  className="btn-secondary text-[11px] py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pin size={12} />
                  <span>Share a Study Guide</span>
                </button>
                <Link
                  to="/dashboard/mentor/messages"
                  className="btn-primary text-[11px] py-1.5 px-3 inline-flex items-center gap-1.5"
                >
                  <MessageSquare size={12} />
                  <span>Ask for an Update</span>
                </Link>
              </div>
            </div>
          ) : null}

          {showStudentPulseForm && (
            <form onSubmit={handleSendPulse} className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['moving', 'stuck', 'blocked'] as const).map((st) => {
                  const meta = PULSE_META[st];
                  const active = pulseStatus === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPulseStatus(st)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? `${meta.badgeClass} ring-1 ring-current`
                          : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:bg-black/10'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>

              {pulseStatus !== 'moving' && tasks.length > 0 && (
                <select
                  aria-label="Which task is this about?"
                  value={pulseTask}
                  onChange={(e) => setPulseTask(e.target.value)}
                  className="input text-xs py-1.5"
                >
                  <option value="">Which task do you need help with? (optional)…</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.title}>
                      Task: {t.title}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex flex-wrap gap-1">
                {degreeConfig.quickPrompts.map((prompt) => (
                  <button
                    key={prompt.label}
                    type="button"
                    onClick={() => setPulseQuestion(prompt.text)}
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/20 hover:bg-emerald-500/20 inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <Sparkles size={9} />
                    <span>{prompt.label}</span>
                  </button>
                ))}
              </div>

              <textarea
                value={pulseQuestion}
                onChange={(e) => setPulseQuestion(e.target.value)}
                rows={2}
                placeholder="Write a question for your next session, or let your mentor know where you are stuck…"
                className="input text-xs resize-none"
              />

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleDraftWithAi}
                  disabled={aiDrafting || !relationshipId}
                  className="text-[11px] font-semibold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50 transition"
                >
                  {aiDrafting ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                  <span>{aiDrafting ? 'Drafting…' : 'Draft with AI'}</span>
                </button>
                <span className="text-[10px] text-black/45 dark:text-white/45">
                  Uses your tasks, skills and next topic — mentor-ready in your words.
                </span>
              </div>

              {aiQuestions.length > 0 && (
                <div className="space-y-1.5 p-2.5 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                    <Sparkles size={10} /> Suggested questions — tap to add
                  </p>
                  <div className="flex flex-col gap-1">
                    {aiQuestions.map((q, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          setPulseQuestion((prev) => (prev.trim() ? `${prev.trim()}\n${q}` : q))
                        }
                        className="text-left text-[11px] text-black/75 dark:text-white/80 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer"
                      >
                        + {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <input
                  value={pulseUrl}
                  onChange={(e) => setPulseUrl(e.target.value)}
                  placeholder={`Optional link (${degreeConfig.urlPlaceholder})`}
                  className="input text-xs py-1.5 flex-1 min-w-[180px] font-mono"
                />
                <button
                  type="submit"
                  disabled={submitting || !relationshipId}
                  className="btn-primary text-xs py-1.5 px-3.5 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  <span>Send Update</span>
                </button>
              </div>
            </form>
          )}

          {topPulses.length > 1 && (
            <div className="space-y-1.5 pt-2 border-t border-black/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                  Recent Updates ({topPulses.length} of {workspace.pulses.length})
                </p>
                {workspace.pulses.length > 5 && (
                  <Link
                    to={fullHistoryHref}
                    className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    View all {workspace.pulses.length} &rarr;
                  </Link>
                )}
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {topPulses.slice(1).map((item) => {
                  const itemMeta = PULSE_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/10 dark:border-white/10 space-y-1 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold inline-flex items-center gap-1 ${itemMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${itemMeta.dotClass}`} />
                          {itemMeta.label}
                        </span>
                        {item.createdAt && (
                          <span className="text-[10px] text-black/50 dark:text-white/50">
                            {formatDateTime(item.createdAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-black/80 dark:text-white/85 break-words whitespace-pre-line">
                        {item.question}
                      </p>
                      {item.artifactUrl && (
                        <a
                          href={item.artifactUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                        >
                          <FolderGit2 size={10} />
                          <span>{item.artifactTitle || 'Shared Link'}</span>
                          <ExternalLink size={9} />
                        </a>
                      )}
                      {item.mentorAckNote && (
                        <p className="text-[10px] text-emerald-800 dark:text-emerald-200 break-words">
                          <span className="font-bold">Reply: </span>
                          {item.mentorAckNote}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {workspace.pulses.length > 0 && topPulses.length <= 1 && (
            <div className="pt-1 flex justify-end">
              <Link
                to={fullHistoryHref}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Full History &rarr;
              </Link>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: WORK & STUDY GUIDES */
        <div className="space-y-3 flex-1 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
              {isMentor ? 'Shared Work & Study Guides' : 'Your Shared Work & Study Guides'}
            </span>
            <button
              type="button"
              onClick={() => setPinFormOpen((prev) => !prev)}
              className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} />
              <span>
                {pinFormOpen ? 'Close' : isMentor ? 'Share Study Guide' : 'Share Project / Link'}
              </span>
            </button>
          </div>

          {pinFormOpen && (
            <form
              onSubmit={handlePinArtifact}
              className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2"
            >
              {isMentor && (
                <div className="flex flex-wrap gap-1.5">
                  {degreeConfig.starterTemplates.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => applyStarterTemplate(tpl)}
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 hover:bg-emerald-500/20 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={9} />
                      <span>Use: {tpl.title}</span>
                    </button>
                  ))}
                </div>
              )}

              {isMentor && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSuggestGuides}
                      disabled={aiGuidesLoading || !relationshipId}
                      className="text-[11px] font-semibold inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 hover:bg-emerald-500/20 cursor-pointer disabled:opacity-50 transition"
                    >
                      {aiGuidesLoading ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Sparkles size={11} />
                      )}
                      <span>
                        {aiGuidesLoading ? 'Finding guides…' : `Suggest guides for ${firstName}`}
                      </span>
                    </button>
                    <span className="text-[10px] text-black/45 dark:text-white/45">
                      From {firstName}&rsquo;s skill gaps and progress.
                    </span>
                  </div>

                  {aiGuides.length > 0 && (
                    <div className="space-y-1.5 p-2.5 rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                        <Sparkles size={10} /> Suggested guides — tap to use
                      </p>
                      {aiGuides.map((guide, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => applyGuideSuggestion(guide)}
                          className="w-full text-left p-2 rounded-lg bg-white/60 dark:bg-white/[0.04] border border-black/10 dark:border-white/10 hover:border-emerald-500/40 cursor-pointer transition"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-black dark:text-white">
                              {guide.title}
                            </span>
                            {guide.focus_skill && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/20 shrink-0">
                                {guide.focus_skill}
                              </span>
                            )}
                          </div>
                          {guide.note && (
                            <p className="text-[10px] text-black/60 dark:text-white/60 mt-0.5 leading-snug">
                              {guide.note}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2">
                <select
                  aria-label="Category"
                  value={activeCategory}
                  onChange={(e) => setPinCategory(e.target.value)}
                  className="input text-xs py-1.5"
                >
                  {(isMentor
                    ? degreeConfig.toolkitCategories
                    : degreeConfig.proofCategories
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  value={pinTitle}
                  onChange={(e) => setPinTitle(e.target.value)}
                  placeholder={
                    isMentor ? 'Guide title…' : `Title (e.g. Week 2 ${activeCategory})…`
                  }
                  className="input text-xs py-1.5"
                />
              </div>

              <input
                value={pinUrl}
                onChange={(e) => setPinUrl(e.target.value)}
                placeholder={degreeConfig.urlPlaceholder}
                className="input text-xs py-1.5 font-mono"
              />

              <div className="flex flex-wrap gap-2">
                <input
                  value={pinNote}
                  onChange={(e) => setPinNote(e.target.value)}
                  placeholder="Short description (optional)…"
                  className="input text-xs py-1.5 flex-1 min-w-[160px]"
                />
                <button
                  type="submit"
                  disabled={submitting || !relationshipId}
                  className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Pin size={12} />
                  <span>{isMentor ? 'Save Guide' : 'Share Link'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {/* Shared Work Links Section */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50 flex items-center gap-1.5">
                <FolderGit2 size={11} className="text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isMentor
                    ? `Mentee's Shared Work (${workspace.proofArtifacts.length})`
                    : `Your Shared Work & Links (${workspace.proofArtifacts.length})`}
                </span>
              </p>

              {topProofs.length === 0 ? (
                <p className="text-[11px] text-black/50 dark:text-white/50 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10">
                  {workspace.proofArtifacts.length > 0
                    ? `No shared work in the latest 5 items. View all ${workspace.proofArtifacts.length} in full history.`
                    : isMentor
                      ? `${firstName} has not shared any project links or files yet.`
                      : `Share a ${degreeConfig.proofCategories[0]} or portfolio link so your mentor can check it.`}
                </p>
              ) : (
                topProofs.map((art) => (
                  <div
                    key={art.id}
                    className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="badge-black text-[9px]">{art.categoryLabel}</span>
                          {art.url ? (
                            <a
                              href={art.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 break-words"
                            >
                              <span>{art.title}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span className="font-bold break-words">{art.title}</span>
                          )}
                        </div>
                        {art.note && (
                          <p className="text-[11px] text-black/70 dark:text-white/75 mt-1 break-words">
                            {art.note}
                          </p>
                        )}
                      </div>

                      {art.reviewed ? (
                        <span className="badge-emerald text-[9px] inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 size={10} /> Checked
                        </span>
                      ) : isMentor ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingId(art.id);
                            setReviewNote('');
                          }}
                          className="btn-primary text-[10px] py-1 px-2 shrink-0 cursor-pointer"
                        >
                          Mark Checked
                        </button>
                      ) : (
                        <span className="badge-yellow text-[9px] shrink-0">Waiting Check</span>
                      )}
                    </div>

                    {art.reviewed && art.mentorNote && (
                      <p className="text-[10px] text-emerald-800 dark:text-emerald-200 bg-emerald-500/10 rounded-lg px-2 py-1 break-words">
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
                          className="input text-[11px] py-1 flex-1 min-w-[150px]"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleStampReviewed(art)}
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
                ))
              )}
            </div>

            {/* Study Guides Section */}
            <div className="space-y-1.5 pt-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50 flex items-center gap-1.5">
                <BookOpen size={11} className="text-emerald-600 dark:text-emerald-400" />
                <span>Recommended Study Guides ({workspace.toolkitArtifacts.length})</span>
              </p>

              {topGuides.length === 0 ? (
                <p className="text-[11px] text-black/50 dark:text-white/50 p-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10">
                  {workspace.toolkitArtifacts.length > 0
                    ? `No study guides in the latest 5 items. View all ${workspace.toolkitArtifacts.length} in full history.`
                    : isMentor
                      ? `Save helpful ${degreeConfig.shortLabel} guides or links for ${firstName} here so they don't get lost in chat.`
                      : 'Helpful guides and links shared by your mentor stay saved here.'}
                </p>
              ) : (
                topGuides.map((res) => (
                  <div
                    key={res.id}
                    className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-1 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge-emerald text-[9px]">{res.categoryLabel}</span>
                      {res.url ? (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1 break-words"
                        >
                          <span>{res.title}</span>
                          <ExternalLink size={10} />
                        </a>
                      ) : (
                        <span className="font-bold break-words">{res.title}</span>
                      )}
                    </div>
                    {res.note && (
                      <p className="text-[11px] text-black/70 dark:text-white/75 break-words">
                        {res.note}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {workspace.artifacts.length > 0 && (
            <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-black/55 dark:text-white/55">
                Showing {topArtifacts.length} of {workspace.artifacts.length}
              </span>
              <Link
                to={fullHistoryHref}
                className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                {workspace.artifacts.length > 5
                  ? `View all ${workspace.artifacts.length} in full history →`
                  : 'View full history →'}
              </Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
