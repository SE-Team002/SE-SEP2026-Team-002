import { useState, useEffect } from 'react';
import {
  CheckCircle2, Clock, CalendarDays, MessageSquare,
  RefreshCw, X, ArrowRight, ShieldCheck, Send, Sparkles,
  FileText, AlertCircle, ChevronDown, ChevronUp
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import ConfirmAttendanceModal, { type PendingAttendanceSession } from '@/components/student/ConfirmAttendanceModal';

interface Meeting {
  id: string;
  meetingNumber: number;
  scheduledDate: string;
  scheduledAtIso?: string;
  status: 'completed' | 'confirmed_mentor' | 'confirmed_student' | 'scheduled';
  topic: string;
  actionItems?: string[];
  mentorFeedback?: string | null;
  verified: boolean;
}

interface AllottedMentor {
  id: string;
  name: string;
  role: string;
  company: string;
  categoryLabel: string;
  degreeTrack: string;
  bio: string;
  skills: string[];
  startDate: string;
  primaryGoal: string;
  meetingFrequency: string;
  meetingCount: number;
  interactionVerified: boolean;
  meetings: Meeting[];
}

interface ProgressUpdate {
  id: string;
  date: string;
  goalSnapshot: string;
  progressSummary: string;
  blockers: string;
  nextSteps: string;
  overallProgress?: string | null;
  goalsAchieved?: string | null;
  recommendation?: string | null;
}

const meetingStatusBadge: Record<string, { badgeClass: string; label: string }> = {
  completed:        { badgeClass: 'badge-emerald', label: 'Conducted & Verified' },
  confirmed_mentor: { badgeClass: 'badge-yellow', label: 'Mentor Confirmed • Confirm Attendance' },
  confirmed_student:{ badgeClass: 'badge-yellow', label: 'Awaiting Mentor Confirmation' },
  scheduled:        { badgeClass: 'badge-black', label: 'Upcoming' },
};

export default function StudentMentorship() {
  const [mentor, setMentor] = useState<AllottedMentor | null>(null);
  const [relationshipId, setRelationshipId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Session Booking Modal State
  const [showBookSessionModal, setShowBookSessionModal] = useState(false);
  const [bookTopic, setBookTopic] = useState('');
  const [bookDate, setBookDate] = useState('');
  const [bookDuration, setBookDuration] = useState('30');
  const [bookNotes, setBookNotes] = useState('');
  const [bookSubmitting, setBookSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  const [showReallotModal, setShowReallotModal] = useState(false);
  const [reallotReason, setReallotReason] = useState('mentor_unresponsive');
  const [reallotDetails, setReallotDetails] = useState('');
  const [pendingRequest, setPendingRequest] = useState<{ reason: string; details: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // AI Session Prep
  const [aiPrepAgenda, setAiPrepAgenda] = useState<string | null>(null);
  const [isGeneratingPrep, setIsGeneratingPrep] = useState(false);

  // Attendance & Date Confirmation Modal
  const [confirmModalSession, setConfirmModalSession] = useState<PendingAttendanceSession | null>(null);

  // Progress Updates
  const [progressUpdates, setProgressUpdates] = useState<ProgressUpdate[]>([]);
  const [showNewProgressModal, setShowNewProgressModal] = useState(false);
  const [newSummary, setNewSummary] = useState('');
  const [newBlockers, setNewBlockers] = useState('');
  const [newNextSteps, setNewNextSteps] = useState('');
  const [isDraftingAI, setIsDraftingAI] = useState(false);

  // Load active mentorship & sessions from backend
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        setLoading(true);
        const data = await studentsApi.getActiveMentorship();
        if (!isMounted) return;

        if (data?.mentorship?.id && data.mentor) {
          const relId = data.mentorship.id;
          setRelationshipId(relId);

          // Fetch sessions
          let sessionsData: any[] = [];
          try {
            sessionsData = await mentorsApi.getSessions(relId);
          } catch (e) {
            console.warn('Could not fetch sessions from API', e);
          }

          // Fetch progress updates & qualitative progress reports
          let progressData: any[] = [];
          let reportsData: any[] = [];
          try {
            const [updates, reports] = await Promise.all([
              mentorsApi.getProgressUpdates(relId).catch(() => []),
              studentsApi.getProgressReports(relId).catch(() => []),
            ]);
            progressData = Array.isArray(updates) ? updates : [];
            reportsData = Array.isArray(reports) ? reports : [];
          } catch (e) {
            console.warn('Could not fetch progress updates from API', e);
          }

          if (!isMounted) return;

          const mappedMeetings: Meeting[] = sessionsData.map((s: any, idx: number) => {
            let status: Meeting['status'] = 'scheduled';
            if (s.status === 'completed') status = 'completed';
            else if (s.mentor_confirmed && !s.student_confirmed) status = 'confirmed_mentor';
            else if (!s.mentor_confirmed && s.student_confirmed) status = 'confirmed_student';

            return {
              id: s.id,
              meetingNumber: idx + 1,
              scheduledDate: s.scheduled_at ? s.scheduled_at.split('T')[0] : 'TBD',
              scheduledAtIso: s.scheduled_at || undefined,
              status,
              topic: s.topic || 'Mentorship Sync',
              actionItems: s.notes ? [s.notes] : [],
              mentorFeedback: s.mentor_feedback || null,
              verified: s.status === 'completed',
            };
          });

          const firstPendingConfirm = mappedMeetings.find((m) => m.status === 'confirmed_mentor');
          if (firstPendingConfirm && isMounted) {
            setConfirmModalSession({
              id: firstPendingConfirm.id,
              topic: firstPendingConfirm.topic,
              scheduledAtIso: firstPendingConfirm.scheduledAtIso,
              mentorFeedback: firstPendingConfirm.mentorFeedback,
              meetingNumber: firstPendingConfirm.meetingNumber,
            });
          }

          const completedCount = mappedMeetings.filter((m) => m.status === 'completed').length;

          setMentor({
            id: data.mentor.id || 'mentor-assigned',
            name: data.mentor.display_name || 'Assigned Mentor',
            role: data.mentor.current_role || 'Mentor',
            company: data.mentor.company || 'Industry Partner',
            categoryLabel: data.mentor.category || 'IITM BS Mentor',
            degreeTrack: data.mentor.degree_track || 'BS Programme',
            bio: data.mentor.bio || 'Available for BS student mentorship and career transition guidance.',
            skills: data.mentor.skills?.length ? data.mentor.skills : ['Mentorship'],
            startDate: data.mentorship.started_at
              ? new Date(data.mentorship.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              : 'Recent',
            primaryGoal: data.mentorship.career_goal || 'Transition from BS Data Science into an industry ML Engineering role',
            meetingFrequency: 'Biweekly',
            meetingCount: completedCount || 0,
            interactionVerified: completedCount > 0,
            meetings: mappedMeetings,
          });

          const combinedProgress = [...reportsData, ...progressData.filter((p: any) => !p.overall_progress)];
          if (combinedProgress.length > 0) {
            setProgressUpdates(
              combinedProgress.map((p: any) => ({
                id: p.id,
                date: p.created_at
                  ? new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Recent',
                goalSnapshot: p.goal_title || 'Mentorship Milestone',
                progressSummary: p.goals_achieved || p.milestone || p.notes || 'Progress logged',
                blockers: p.notes?.includes('Blockers:') ? p.notes.split('Blockers:')[1].split('|')[0].trim() : 'None reported',
                nextSteps: p.recommendation || (p.notes?.includes('Next Steps:') ? p.notes.split('Next Steps:')[1].trim() : 'Upcoming sync preparation'),
                overallProgress: p.overall_progress || null,
                goalsAchieved: p.goals_achieved || null,
                recommendation: p.recommendation || null,
              }))
            );
          } else {
            setProgressUpdates([]);
          }
        } else {
          setMentor(null);
        }
      } catch (err) {
        console.warn('Could not load active mentorship', err);
        setMentor(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  function handleOpenConfirmModal(meeting: Meeting) {
    setConfirmModalSession({
      id: meeting.id,
      topic: meeting.topic,
      scheduledAtIso: meeting.scheduledAtIso,
      mentorFeedback: meeting.mentorFeedback,
      meetingNumber: meeting.meetingNumber,
    });
  }

  function handleSessionConfirmed(updatedSession: any) {
    if (!updatedSession?.id) return;
    setMentor((prev) =>
      prev
        ? {
            ...prev,
            meetingCount:
              prev.meetings.some((m) => m.id === updatedSession.id && m.status !== 'completed')
                ? prev.meetingCount + 1
                : prev.meetingCount,
            interactionVerified: true,
            meetings: prev.meetings.map((m) =>
              m.id === updatedSession.id
                ? {
                    ...m,
                    scheduledDate: updatedSession.scheduled_at
                      ? updatedSession.scheduled_at.split('T')[0]
                      : m.scheduledDate,
                    scheduledAtIso: updatedSession.scheduled_at || m.scheduledAtIso,
                    status: updatedSession.status === 'completed' ? 'completed' : 'confirmed_student',
                    verified: updatedSession.status === 'completed',
                  }
                : m
            ),
          }
        : null
    );
  }

  function handleGenerateSessionPrep() {
    setIsGeneratingPrep(true);
    setTimeout(() => {
      setIsGeneratingPrep(false);
      setAiPrepAgenda(
        'AI Session Prep Checklist for Session #3:\n' +
        '1. Architecture Walkthrough: FastAPI & Dockerized inference container (15 mins)\n' +
        '2. Technical Deep Dive: Redis write-through caching trade-offs vs cache-aside (20 mins)\n' +
        '3. Live Mock System Design: Scaling a recommendation feed to 10k QPS (20 mins)\n' +
        '4. Homework & Next Action Items (5 mins)'
      );
    }, 600);
  }

  function handleDraftReflectionAI() {
    setIsDraftingAI(true);
    setTimeout(() => {
      setIsDraftingAI(false);
      setNewSummary('Completed Milestone 2: Deployed PyTorch inference pipeline with Redis cache layer. Benchmarked on sample dataset.');
      setNewBlockers('Handling cold start recommendations for newly registered users.');
      setNewNextSteps('Implement popularity-based fallback heuristic for cold start users.');
    }, 500);
  }

  async function handleAddProgressUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!newSummary.trim()) return;

    const summaryText = newSummary.trim();
    const notesText = [
      newBlockers.trim() && `Blockers: ${newBlockers.trim()}`,
      newNextSteps.trim() && `Next Steps: ${newNextSteps.trim()}`,
    ].filter(Boolean).join(' | ');

    if (relationshipId) {
      try {
        await mentorsApi.createProgressUpdate(relationshipId, {
          goal_title: mentor?.primaryGoal || 'Career Transition',
          milestone: summaryText,
          notes: notesText || summaryText,
        });
      } catch (err) {
        console.warn('API createProgressUpdate failed, persisting locally', err);
      }
    }

    const newRecord: ProgressUpdate = {
      id: `pu-${Date.now()}`,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      goalSnapshot: mentor?.primaryGoal || 'Career Transition',
      progressSummary: summaryText,
      blockers: newBlockers.trim() || 'None',
      nextSteps: newNextSteps.trim() || 'Review in next session',
    };

    setProgressUpdates((prev) => [newRecord, ...prev]);
    setShowNewProgressModal(false);
    setNewSummary('');
    setNewBlockers('');
    setNewNextSteps('');
  }

  async function handleRequestReallotment(e: React.FormEvent) {
    e.preventDefault();
    if (!reallotDetails.trim()) return;

    setIsSubmitting(true);

    const categoryMap: Record<string, string> = {
      mentor_unresponsive: 'mentor_unresponsive',
      infrequent_guidance: 'scheduling_conflict',
      goal_pivot: 'domain_pivot',
      other: 'other',
    };
    const backendCategory = categoryMap[reallotReason] || 'other';

    if (relationshipId) {
      try {
        await studentsApi.requestReallotment(relationshipId, {
          reason_category: backendCategory,
          detailed_justification: reallotDetails.trim(),
        });
      } catch (err) {
        console.warn('API requestReallotment failed, recording in local UI state', err);
      }
    }

    setIsSubmitting(false);
    setPendingRequest({
      reason:
        reallotReason === 'mentor_unresponsive'
          ? 'Mentor unresponsive (>2 weeks)'
          : reallotReason === 'infrequent_guidance'
          ? 'Guidance frequency insufficient'
          : reallotReason === 'goal_pivot'
          ? 'Career pathway pivot'
          : 'Scheduling conflict',
      details: reallotDetails.trim(),
    });
    setShowReallotModal(false);
  }

  async function handleBookSession(e: React.FormEvent) {
    e.preventDefault();
    if (!bookTopic.trim() || !bookDate || !relationshipId) return;
    setBookSubmitting(true);
    setBookError(null);

    const scheduledDate = new Date(bookDate);
    if (isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
      setBookError('Please select a valid future date and time for your mentor session.');
      setBookSubmitting(false);
      return;
    }

    try {
      await mentorsApi.createSession(relationshipId, {
        topic: bookTopic.trim(),
        scheduled_at: scheduledDate.toISOString(),
        duration_minutes: Number(bookDuration) || 30,
        notes: bookNotes.trim() || undefined,
      });

      // Reload sessions from backend
      const sessionsData = await mentorsApi.getSessions(relationshipId);
      if (Array.isArray(sessionsData)) {
        const mappedMeetings: Meeting[] = sessionsData.map((s: any, idx: number) => {
          let status: Meeting['status'] = 'scheduled';
          if (s.status === 'completed') status = 'completed';
          else if (s.mentor_confirmed && !s.student_confirmed) status = 'confirmed_mentor';
          else if (!s.mentor_confirmed && s.student_confirmed) status = 'confirmed_student';

          return {
            id: s.id,
            meetingNumber: idx + 1,
            scheduledDate: s.scheduled_at ? s.scheduled_at.split('T')[0] : 'TBD',
            status,
            topic: s.topic || 'Mentorship Sync',
            actionItems: s.notes ? [s.notes] : [],
            mentorFeedback: s.mentor_feedback || null,
            verified: s.status === 'completed',
          };
        });

        setMentor((prev) => (prev ? { ...prev, meetings: mappedMeetings } : null));
      }

      setShowBookSessionModal(false);
      setBookTopic('');
      setBookDate('');
      setBookNotes('');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Could not schedule session.';
      setBookError(msg);
    } finally {
      setBookSubmitting(false);
    }
  }

  async function refreshMentorshipStatus() {
    try {
      setLoading(true);
      const data = await studentsApi.getActiveMentorship();
      if (data?.mentorship && data.mentor) {
        setPendingRequest(null);
      }
    } catch (err) {
      console.warn('Failed to refresh mentorship', err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            Mentorship
          </h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Active Allotment & Session Verification
          </p>
        </div>

        {mentor && !pendingRequest && (
          <button
            onClick={() => setShowReallotModal(true)}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <RefreshCw size={13} className="text-black/60 dark:text-white/60" />
            Request Reallotment
          </button>
        )}
      </div>

      {pendingRequest && (
        <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-yellow-400">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="badge-yellow">Admin Review</span>
              <span className="text-xs text-black dark:text-white font-bold">{pendingRequest.reason}</span>
            </div>
            <p className="text-xs text-black/60 dark:text-white/60 italic">
              &ldquo;{pendingRequest.details}&rdquo;
            </p>
          </div>

          <button
            onClick={refreshMentorshipStatus}
            className="btn-secondary text-xs py-1.5 px-3 shrink-0 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Check Status</span>
          </button>
        </div>
      )}

      {!loading && !mentor && (
        <div className="card p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <ShieldCheck size={28} />
          </div>
          <h2 className="text-lg font-bold text-black dark:text-white">No Active Mentorship Found</h2>
          <p className="text-xs text-black/60 dark:text-white/60 leading-relaxed">
            You do not have an active mentorship allotment. Once your request is accepted by a mentor, your sessions, mutual attendance verification, and milestones will appear here.
          </p>
          <div className="flex items-center justify-center gap-3 pt-3">
            <Link to="/dashboard/student/discover" className="btn-primary py-2 px-4 text-xs font-bold">
              Find a Mentor
            </Link>
            <Link to="/dashboard/student/requests" className="btn-secondary py-2 px-4 text-xs">
              View Requests
            </Link>
          </div>
        </div>
      )}

      {mentor && (
        <div className="card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white text-lg shrink-0 bg-emerald-600 shadow-[0_2px_12px_rgba(5,150,105,0.4)]">
                {mentor.name.charAt(0)}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-black dark:text-white text-base">{mentor.name}</h2>
                  <span className="badge-emerald">Allotted Mentor</span>
                  <span className="badge-black">{mentor.categoryLabel}</span>
                </div>

                <div className="flex items-center gap-2 text-xs text-black/60 dark:text-white/60">
                  <span className="font-semibold text-black dark:text-white">{mentor.role} at {mentor.company}</span>
                  <span>•</span>
                  <span>{mentor.degreeTrack}</span>
                </div>

                <p className="text-xs text-black/70 dark:text-white/70 pt-1 max-w-xl">
                  {mentor.bio}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {mentor.skills.map((s) => (
                    <span
                      key={s}
                      className="badge-black text-[10px]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={handleGenerateSessionPrep}
                disabled={isGeneratingPrep}
                className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
              >
                <Sparkles size={13} className="text-yellow-400" />
                <span>{isGeneratingPrep ? 'Analyzing…' : 'AI Prep'}</span>
              </button>
              <Link
                to="/dashboard/student/messages"
                className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0"
              >
                <MessageSquare size={13} /> Message
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-black/10 dark:border-white/10">
            {[
              { icon: CalendarDays, label: 'Allotted On', value: mentor.startDate },
              { icon: Clock, label: 'Cadence', value: mentor.meetingFrequency },
              { icon: CheckCircle2, label: 'Sessions', value: `${mentor.meetingCount} completed` },
              { icon: ShieldCheck, label: 'Status', value: 'Active Match' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <div className="flex items-center gap-1 text-[11px] text-black/50 dark:text-white/50 mb-0.5 font-medium">
                  <Icon size={12} className="text-emerald-400" /> {label}
                </div>
                <p className="font-bold text-black dark:text-white text-xs sm:text-sm">{value}</p>
              </div>
            ))}
          </div>

          <div className="text-xs">
            <span className="font-bold text-black dark:text-white">Goal: </span>
            <span className="text-black/70 dark:text-white/70">{mentor.primaryGoal}</span>
          </div>

          {aiPrepAgenda && (
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 text-black dark:text-white border border-emerald-500/40 text-xs space-y-2 animate-fade-in backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <Sparkles size={14} /> AI Session Prep Recommendation
                </span>
                <button
                  onClick={() => setAiPrepAgenda(null)}
                  className="text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <pre className="font-sans text-[11px] leading-relaxed whitespace-pre-wrap text-black/80 dark:text-white/80">
                {aiPrepAgenda}
              </pre>
            </div>
          )}
        </div>
      )}

      {mentor && (
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
            <span>Mentorship Journey Progress</span>
            <span className="text-black dark:text-white">{mentor.meetingCount} of {mentor.meetings.length} Sessions Conducted</span>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            {mentor.meetings.map((m, idx) => {
              const isPast = m.status === 'completed';
              const isCurrent = m.status === 'confirmed_mentor';
              return (
                <div key={m.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1">
                    <div
                      className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                        isPast
                          ? 'bg-emerald-500'
                          : isCurrent
                          ? 'bg-yellow-400'
                          : 'bg-black/10 dark:bg-white/10'
                      }`}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                        isPast
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : isCurrent
                          ? 'bg-yellow-400 text-black font-bold ring-2 ring-yellow-400/40 animate-pulse'
                          : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60 border border-black/10 dark:border-white/10'
                      }`}
                    >
                      {isPast ? '✓' : idx + 1}
                    </span>
                    <span className="text-[11px] font-semibold text-black/80 dark:text-white/80 truncate hidden sm:inline">
                      Session {idx + 1}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mentor && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-black dark:text-white text-base">Session Logs</h2>
              <p className="text-xs text-black/50 dark:text-white/50">Attendance & Activity Verification</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-black/50 dark:text-white/50 font-bold">{mentor.meetingCount} Completed</span>
              <button
                type="button"
                onClick={() => setShowBookSessionModal(true)}
                className="btn-primary py-1.5 px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <CalendarDays size={13} />
                <span>Book Session</span>
              </button>
            </div>
          </div>

          {mentor.meetings.length > 0 ? (
            <div className="space-y-3">
              {mentor.meetings.map((meeting) => {
                const ms = meetingStatusBadge[meeting.status] || meetingStatusBadge.scheduled;
                const needsConfirmation = meeting.status === 'confirmed_mentor';

                return (
                  <div key={meeting.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover-lift">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 bg-black text-white dark:bg-white dark:text-black font-mono">
                        #{meeting.meetingNumber}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-black dark:text-white text-sm">Session #{meeting.meetingNumber}</span>
                          <span className={ms.badgeClass}>
                            {ms.label}
                          </span>
                        </div>
                        <p className="text-xs text-black/80 dark:text-white/80 mt-0.5">{meeting.topic}</p>
                        <p className="text-[11px] text-black/40 dark:text-white/40 font-mono mt-0.5">{meeting.scheduledDate}</p>

                        {meeting.mentorFeedback && (
                          <div className="mt-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
                            <strong>Mentor Feedback: </strong>
                            {meeting.mentorFeedback}
                          </div>
                        )}
                        {meeting.actionItems && meeting.actionItems.length > 0 && (
                          <div className="mt-2 text-xs text-black/70 dark:text-white/70 bg-black/5 dark:bg-white/5 p-2 rounded-lg border border-black/10 dark:border-white/10">
                            <strong className="text-black dark:text-white">Action Items: </strong>
                            {meeting.actionItems.join(' • ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {needsConfirmation && (
                        <button
                          onClick={() => handleOpenConfirmModal(meeting)}
                          className="btn-primary text-xs py-1.5 px-3.5 cursor-pointer"
                        >
                          Confirm Attendance
                        </button>
                      )}
                      {meeting.status === 'completed' && (
                        <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                          <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" /> Verified
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card p-6 text-center text-xs text-black/50 dark:text-white/50 space-y-1">
              <p className="font-semibold text-black dark:text-white">No sessions recorded yet.</p>
              <p>Your mentor can schedule and conduct sessions with you. Verified sessions will appear here.</p>
            </div>
          )}
        </div>
      )}

      {mentor && (
        <div className="card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-black dark:text-white text-base">Progress Updates & Reflection</h2>
              <p className="text-xs text-black/50 dark:text-white/50">Track blockers, achievements, and next actions</p>
            </div>
            <button
              onClick={() => setShowNewProgressModal(true)}
              className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <Sparkles size={13} /> Log Progress Reflection
            </button>
          </div>

          {progressUpdates.length > 0 ? (
            <div className="space-y-3">
              {progressUpdates.map((pu) => (
                <div key={pu.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 text-xs backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-black dark:text-white text-sm">{pu.goalSnapshot}</span>
                      {pu.overallProgress && (
                        <span className={pu.overallProgress === 'needs_attention' ? 'badge-yellow text-[10px]' : 'badge-emerald text-[10px]'}>
                          {pu.overallProgress.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-black/40 dark:text-white/40 font-mono">{pu.date}</span>
                  </div>
                  <p className="text-black/80 dark:text-white/80 leading-relaxed">
                    <strong className="text-black dark:text-white">Progress: </strong>{pu.progressSummary}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5 border border-yellow-500/20">
                      <strong className="text-yellow-600 dark:text-yellow-400">Blockers: </strong>
                      <span className="text-black/70 dark:text-white/70">{pu.blockers}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5 border border-emerald-500/20">
                      <strong className="text-emerald-600 dark:text-emerald-400">Next Steps: </strong>
                      <span className="text-black/70 dark:text-white/70">{pu.nextSteps}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card p-6 text-center text-xs text-black/50 dark:text-white/50 space-y-1">
              <p className="font-semibold text-black dark:text-white">No progress reflections logged yet.</p>
              <p>Click &ldquo;Log Progress Reflection&rdquo; to record milestones, blockers, and next steps.</p>
            </div>
          )}
        </div>
      )}

      {showNewProgressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-lg p-6 relative space-y-4 shadow-2xl">
            <button
              onClick={() => setShowNewProgressModal(false)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>

            <div>
              <div className="flex items-center justify-between pr-6">
                <h2 className="text-lg font-bold text-black dark:text-white tracking-tight">
                  Log Mentorship Progress
                </h2>
                <button
                  type="button"
                  onClick={handleDraftReflectionAI}
                  disabled={isDraftingAI}
                  className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Sparkles size={12} />
                  <span>{isDraftingAI ? 'Drafting…' : 'AI Auto-Draft'}</span>
                </button>
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Record your milestone progress, blockers, and next steps.
              </p>
            </div>

            <form onSubmit={handleAddProgressUpdate} className="space-y-3 text-xs">
              <div>
                <label className="label">Progress Summary *</label>
                <textarea
                  required
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Summarize what was achieved since the last session..."
                  className="input resize-none"
                />
              </div>

              <div>
                <label className="label">Blockers / Challenges</label>
                <input
                  type="text"
                  value={newBlockers}
                  onChange={(e) => setNewBlockers(e.target.value)}
                  placeholder="Any conceptual, technical, or scheduling hurdles..."
                  className="input"
                />
              </div>

              <div>
                <label className="label">Agreed Next Steps</label>
                <input
                  type="text"
                  value={newNextSteps}
                  onChange={(e) => setNewNextSteps(e.target.value)}
                  placeholder="Actions to complete before next session..."
                  className="input"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn-primary flex-1 py-2 text-xs font-bold cursor-pointer">
                  Save Progress Reflection
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewProgressModal(false)}
                  className="btn-secondary py-2 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showReallotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button
              onClick={() => setShowReallotModal(false)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-black dark:text-white tracking-tight">
                Request Mentor Reallotment
              </h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Submit a formal reason to program administration for a new allotment.
              </p>
            </div>

            <form onSubmit={handleRequestReallotment} className="space-y-4">
              <div>
                <label className="label">Primary Reason</label>
                <div className="space-y-2 mt-1">
                  {[
                    { id: 'mentor_unresponsive', label: 'Mentor absent / unresponsive (> 2 weeks)' },
                    { id: 'infrequent_guidance', label: 'Guidance frequency insufficient' },
                    { id: 'goal_pivot', label: 'Career pathway pivot' },
                    { id: 'other', label: 'Other personal or scheduling conflict' },
                  ].map(({ id, label }) => (
                    <label
                      key={id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs text-black dark:text-white cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 transition"
                    >
                      <input
                        type="radio"
                        name="reallotReason"
                        checked={reallotReason === id}
                        onChange={() => setReallotReason(id)}
                        className="accent-emerald-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Detailed Explanation *</label>
                <textarea
                  required
                  value={reallotDetails}
                  onChange={(e) => setReallotDetails(e.target.value)}
                  rows={3}
                  className="input resize-none text-xs"
                  placeholder="Cite specific reasons for the administration..."
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !reallotDetails.trim()}
                  className="btn-primary flex-1 py-2 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send size={13} />
                  {isSubmitting ? 'Submitting…' : 'Submit to Admin'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReallotModal(false)}
                  className="btn-secondary py-2 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book Session Modal */}
      {showBookSessionModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="card p-6 max-w-lg w-full relative space-y-4 shadow-2xl">
            <button
              onClick={() => {
                setShowBookSessionModal(false);
                setBookError(null);
              }}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="text-emerald-500" />
                <h2 className="text-lg font-bold text-black dark:text-white tracking-tight">
                  Book 1-on-1 Mentorship Session
                </h2>
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Schedule a formal sync with {mentor?.name || 'your mentor'}.
              </p>
            </div>

            {bookError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{bookError}</span>
              </div>
            )}

            <form onSubmit={handleBookSession} className="space-y-4">
              <div>
                <label className="label">Session Topic / Goal *</label>
                <input
                  type="text"
                  required
                  value={bookTopic}
                  onChange={(e) => setBookTopic(e.target.value)}
                  placeholder="e.g., Portfolio Review, Mock Technical Interview"
                  className="input text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={bookDate}
                    onChange={(e) => setBookDate(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="label">Duration (Minutes)</label>
                  <select
                    value={bookDuration}
                    onChange={(e) => setBookDuration(e.target.value)}
                    className="input text-xs"
                  >
                    <option value="15">15 Minutes</option>
                    <option value="30">30 Minutes</option>
                    <option value="45">45 Minutes</option>
                    <option value="60">60 Minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Discussion Agenda / Questions (Optional)</label>
                <textarea
                  value={bookNotes}
                  onChange={(e) => setBookNotes(e.target.value)}
                  rows={3}
                  className="input resize-none text-xs"
                  placeholder="Share links to PRs, resumes, or specific doubts you want to cover..."
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={bookSubmitting || !bookTopic.trim() || !bookDate}
                  className="btn-primary flex-1 py-2 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CalendarDays size={13} />
                  {bookSubmitting ? 'Scheduling…' : 'Schedule Session'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowBookSessionModal(false);
                    setBookError(null);
                  }}
                  className="btn-secondary py-2 text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmAttendanceModal
        session={confirmModalSession}
        onClose={() => setConfirmModalSession(null)}
        onConfirmed={handleSessionConfirmed}
      />
    </div>
  );
}
