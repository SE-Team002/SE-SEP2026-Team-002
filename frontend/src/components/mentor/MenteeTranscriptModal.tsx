import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  mentorshipsApi,
  type SkillRadarAxis,
} from '@/api/mentorships';
import { useDialogModal } from '@/hooks/useDialogModal';
import {
  analyzeTranscriptText,
  extractTextFromTranscriptFile,
  saveTranscriptRecord,
  type MenteeTranscriptMilestoneSuggestion,
  type MenteeTranscriptRecord,
} from '@/utils/menteeTranscript';

interface MenteeTranscriptModalProps {
  open: boolean;
  relationshipId: string;
  studentName: string;
  targetRole?: string;
  guidanceDomains?: string[];
  existingAxes?: SkillRadarAxis[];
  existingTranscript?: MenteeTranscriptRecord | null;
  isNewMentee?: boolean;
  onClose: () => void;
  onSaved?: (record: MenteeTranscriptRecord) => void | Promise<void>;
  onAllotMilestone?: (milestone: MenteeTranscriptMilestoneSuggestion) => void | Promise<void>;
}

export default function MenteeTranscriptModal({
  open,
  relationshipId,
  studentName,
  targetRole,
  guidanceDomains,
  existingAxes,
  existingTranscript,
  isNewMentee = false,
  onClose,
  onSaved,
  onAllotMilestone,
}: MenteeTranscriptModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const textareaId = useId();

  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<MenteeTranscriptRecord | null>(
    existingTranscript ?? null,
  );
  // The exact text the saved record was made from (rawExcerpt is only a short excerpt).
  const [savedText, setSavedText] = useState<string>(existingTranscript?.rawExcerpt?.trim() || '');
  const [justSaved, setJustSaved] = useState(false);
  const [allottingTitle, setAllottingTitle] = useState<string | null>(null);
  const [allottedTitles, setAllottedTitles] = useState<Record<string, boolean>>({});

  useDialogModal(dialogRef, open, onClose);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError(null);
    setFileWarning(null);
    setJustSaved(false);
    setAllottedTitles({});
    setSavedRecord(existingTranscript ?? null);
    setSavedText(existingTranscript?.rawExcerpt?.trim() || '');
    setFileName(existingTranscript?.fileName ?? null);
    setRawText(existingTranscript?.rawExcerpt || '');

    if (relationshipId && relationshipId.includes('-') && relationshipId.length >= 30) {
      const internal = new Set([
        'MENTEE_TRANSCRIPT_V1',
        'MENTORSHIP_FINAL_REPORT',
        'MENTORLINK_PRE_CALL_PULSE',
        'MENTORLINK_ARTIFACT_PIN',
      ]);
      mentorshipsApi
        .getProgress(relationshipId)
        .then((entries) => {
          if (!active) return;
          const found: Record<string, boolean> = {};
          for (const entry of entries) {
            if (internal.has(entry.milestone || '')) continue;
            const title = (entry.goal_title || '').trim();
            if (title) found[title] = true;
          }
          setAllottedTitles((prev) => ({ ...found, ...prev }));
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [open, existingTranscript, relationshipId]);

  function isTitleAllotted(title: string) {
    const wanted = title.trim().slice(0, 255).toLowerCase();
    return Object.keys(allottedTitles).some(
      (item) => allottedTitles[item] && item.trim().toLowerCase() === wanted,
    );
  }

  const firstName = studentName.split(' ')[0] || 'Mentee';

  const livePreview = useMemo(() => {
    const clean = rawText.trim();
    if (!clean || clean.length < 10) return existingTranscript ?? null;
    if (
      existingTranscript &&
      existingTranscript.rawExcerpt &&
      clean === existingTranscript.rawExcerpt.trim()
    ) {
      return existingTranscript;
    }
    return analyzeTranscriptText(clean, {
      relationshipId,
      studentName,
      targetRole,
      guidanceDomains,
      existingAxes,
      fileName,
      isNewMentee,
    });
  }, [
    rawText,
    existingTranscript,
    relationshipId,
    studentName,
    targetRole,
    guidanceDomains,
    existingAxes,
    fileName,
    isNewMentee,
  ]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileWarning(null);
    setError(null);
    try {
      const { text, warning } = await extractTextFromTranscriptFile(file);
      setFileName(file.name);
      if (text) setRawText(text);
      if (warning) setFileWarning(warning);
    } catch {
      setError('Could not read the selected file. Please paste the transcript text directly.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = rawText.trim();
    if (!clean) {
      setError('Please upload a transcript file or paste transcript text first.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { record } = await saveTranscriptRecord(relationshipId, clean, {
        studentName,
        targetRole,
        guidanceDomains,
        existingAxes,
        fileName,
        isNewMentee,
      });
      setSavedRecord(record);
      setSavedText(clean);
      setJustSaved(true);
      await onSaved?.(record);
    } catch {
      setError('Unable to process transcript. Please verify the text and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAllotSuggested(m: MenteeTranscriptMilestoneSuggestion) {
    if (allottingTitle || isTitleAllotted(m.title)) return;
    setAllottingTitle(m.title);
    setError(null);
    try {
      if (onAllotMilestone) {
        await onAllotMilestone(m);
      } else {
        await mentorshipsApi.submitProgressUpdate(relationshipId, {
          goal_title: m.title.slice(0, 255),
          milestone: m.domain.slice(0, 255),
          notes: `${m.timeframe} · ${m.rationale}`.slice(0, 500),
          progress_percent: 0,
          task_completed: false,
        });
      }
      setAllottedTitles((prev) => ({ ...prev, [m.title]: true }));
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message || '';
      if (message.includes('already been allotted')) {
        setAllottedTitles((prev) => ({ ...prev, [m.title]: true }));
      } else {
        setError(`Could not allot "${m.title}". Try allotting it from Allotted Tasks.`);
      }
    } finally {
      setAllottingTitle(null);
    }
  }

  const chatScheduleHref = `/dashboard/mentor/messages?mentee=${relationshipId}&draft=${encodeURIComponent(
    `Hi ${firstName}, I just reviewed your transcript and prepared a tailored plan. Let's schedule our kickoff session this week. Which of my open slots works best for you?`,
  )}`;

  const displayAnalysis = savedRecord && rawText.trim() === savedText
    ? savedRecord
    : livePreview;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,48rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {open && (
        <div className="card w-full p-6 relative shadow-2xl text-black dark:text-white space-y-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transcript modal"
            className="absolute right-5 top-5 w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>

          <div className="pr-8 pb-3 border-b border-black/10 dark:border-white/10">
            <div className="flex items-center gap-2 flex-wrap">
              <FileText size={16} className="text-emerald-600 dark:text-emerald-400" />
              <h2 id={titleId} className="text-lg font-bold tracking-tight">
                {existingTranscript ? 'Update Mentee Transcript' : 'Add Mentee Transcript'} ·{' '}
                {studentName}
              </h2>
              {isNewMentee ? (
                <span className="badge-yellow text-[10px]">New Mentee Calibration</span>
              ) : (
                <span className="badge-emerald text-[10px]">Milestone &amp; Radar Sync</span>
              )}
            </div>
            <p className="text-xs text-black/60 dark:text-white/60 mt-1 leading-relaxed">
              {isNewMentee
                ? `Upload or paste ${firstName}'s academic coursework transcript or kickoff call notes to calibrate the Skill Spider Chart and generate a custom lesson plan.`
                : `Add an updated session or coursework transcript for ${firstName} to refresh the Skill Spider Chart and surface new upcoming milestones.`}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={textareaId} className="font-bold text-black dark:text-white">
                Transcript Text or File Upload
              </label>

              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json,.vtt,.srt,.pdf"
                  aria-label="Upload transcript file"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {fileName && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]">
                    {fileName}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary py-1.5 px-3 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Upload File (.txt, .vtt, .csv, .md)</span>
                </button>
              </div>
            </div>

            <textarea
              id={textareaId}
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setError(null);
              }}
              placeholder={
                isNewMentee
                  ? 'Paste academic grades/courses or kickoff call notes...\nExample: Completed Python (S), SQL (A), Statistics (A). Struggling with Docker, Kubernetes deployment, and System Design. Action: build containerized FastAPI service.'
                  : 'Paste session/call transcript or updated coursework notes...\nExample: Reviewed Python pipeline (strong). Mentee needs practice in Prometheus monitoring and Kubernetes autoscaling before the mock interview.'
              }
              className="input text-xs leading-relaxed resize-y min-h-[110px]"
            />

            {fileWarning && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px]">
                {fileWarning}
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-[11px]">
                {error}
              </div>
            )}

            {justSaved && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0" />
                <span>
                  Transcript saved and synced to the Skill Spider Chart and Session Plan.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {isNewMentee ? (
                <Link
                  to={chatScheduleHref}
                  onClick={onClose}
                  className="btn-secondary py-2 px-3 text-[11px] font-bold inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300"
                >
                  <MessageSquare size={13} />
                  <span>Chat with {firstName} to Schedule Meeting</span>
                </Link>
              ) : (
                <span className="text-[11px] text-black/55 dark:text-white/55">
                  Powers Skill Radar axes, Session Plan, and Upcoming Milestones.
                </span>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-ghost py-2 px-3 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving || !rawText.trim()}
                  className="btn-primary py-2 px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{saving ? 'Syncing…' : 'Save & Analyze Transcript'}</span>
                </button>
              </div>
            </div>
          </form>

          {displayAnalysis && (
            <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-black dark:text-white flex items-center gap-1.5">
                  <Sparkles size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {savedRecord && displayAnalysis === savedRecord
                      ? 'Synced Transcript Insights'
                      : 'Live Preview from Transcript'}
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      displayAnalysis.analyzedWith === 'ai'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-black/5 dark:bg-white/10 text-black/65 dark:text-white/70'
                    }`}
                    title={
                      displayAnalysis.analyzedWith === 'ai'
                        ? 'Read by AI when the transcript was saved.'
                        : 'Quick keyword match. Saving runs the AI analysis when it is available.'
                    }
                  >
                    {displayAnalysis.analyzedWith === 'ai' ? 'AI analysis' : 'Keyword match'}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-black/65 dark:text-white/70 uppercase">
                    {displayAnalysis.sourceType}
                  </span>
                </span>
              </div>

              <p className="text-black/75 dark:text-white/75 leading-relaxed bg-black/[0.03] dark:bg-white/[0.04] p-2.5 rounded-xl border border-black/10 dark:border-white/10">
                {displayAnalysis.summary}
              </p>

              {(displayAnalysis.strongSkills.length > 0 ||
                displayAnalysis.focusGapSkills.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Detected Strengths (Spider Chart Boost)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {displayAnalysis.strongSkills.length > 0 ? (
                        displayAnalysis.strongSkills.map((sk) => (
                          <span key={sk} className="badge-emerald text-[10px]">
                            {sk}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-black/45 dark:text-white/45">
                          None highlighted yet
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Priority Skill Gaps &amp; Focus Areas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {displayAnalysis.focusGapSkills.length > 0 ? (
                        displayAnalysis.focusGapSkills.map((sk) => (
                          <span key={sk} className="badge-yellow text-[10px]">
                            {sk}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-black/45 dark:text-white/45">
                          No blockers detected
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {displayAnalysis.suggestedMilestones.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 block">
                    Suggested Upcoming Milestones ({displayAnalysis.suggestedMilestones.length})
                  </span>
                  <div className="space-y-1.5">
                    {displayAnalysis.suggestedMilestones.map((m) => {
                      const isDone = isTitleAllotted(m.title);
                      const isBusy = allottingTitle === m.title;
                      return (
                        <div
                          key={m.title}
                          className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-black dark:text-white truncate">
                              {m.title}
                            </p>
                            <p className="text-[10px] text-black/55 dark:text-white/55">
                              {m.domain} · Suggested timeframe: {m.timeframe}
                            </p>
                          </div>
                          {isDone ? (
                            <span className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                              <CheckCircle2 size={11} /> Allotted
                            </span>
                          ) : (
                          <button
                            type="button"
                            disabled={Boolean(allottingTitle)}
                            onClick={() => handleAllotSuggested(m)}
                            className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors btn-primary"
                          >
                            {isBusy ? (
                              <>
                                <Loader2 size={11} className="animate-spin" /> Saving
                              </>
                            ) : (
                              <>
                                <Plus size={11} /> Allot Milestone
                              </>
                            )}
                          </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {displayAnalysis.customLessons.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 block">
                    Custom Lesson Plan Modules ({displayAnalysis.customLessons.length})
                  </span>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {displayAnalysis.customLessons.map((lesson) => (
                      <div
                        key={lesson.title}
                        className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-black dark:text-white truncate">
                            {lesson.title}
                          </span>
                          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 shrink-0">
                            ~{lesson.suggestedDurationMinutes}m
                          </span>
                        </div>
                        <p className="text-[10px] text-black/65 dark:text-white/65 mt-0.5 line-clamp-2">
                          {lesson.objective}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
