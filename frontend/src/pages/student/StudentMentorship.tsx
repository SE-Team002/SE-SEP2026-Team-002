import { useState } from 'react';
import {
  CheckCircle2, Clock, CalendarDays, MessageSquare,
  RefreshCw, X, ArrowRight, ShieldCheck, Send, Sparkles,
  FileText, AlertCircle, ChevronDown, ChevronUp
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface Meeting {
  id: string;
  meetingNumber: number;
  scheduledDate: string;
  status: 'completed' | 'confirmed_mentor' | 'confirmed_student' | 'scheduled';
  topic: string;
  actionItems?: string[];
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
}

const initialAllottedMentor: AllottedMentor = {
  id: 'm-1',
  name: 'Rahul Verma',
  role: 'ML Engineer',
  company: 'Google',
  categoryLabel: 'IITM BS Alum (2021)',
  degreeTrack: 'BS in Data Science & Applications',
  bio: 'Recommendation systems engineer at Google. Mentors on production ML and technical transitions.',
  skills: ['Machine Learning', 'Python', 'TensorFlow', 'Data Engineering'],
  startDate: 'Oct 19, 2026',
  primaryGoal: 'Transition from BS Data Science coursework into an industry ML Engineering role',
  meetingFrequency: 'Biweekly',
  meetingCount: 2,
  interactionVerified: true,
  meetings: [
    {
      id: 'm1',
      meetingNumber: 1,
      scheduledDate: '2026-10-19',
      status: 'completed',
      topic: 'Introductory Sync & Portfolio Project Scoping (Recommendation System)',
      actionItems: ['Draft architecture diagram in Miro', 'Set up GitHub repository with CI/CD'],
      verified: true,
    },
    {
      id: 'm2',
      meetingNumber: 2,
      scheduledDate: '2026-10-30',
      status: 'completed',
      topic: 'PyTorch Model Serving & System Architecture Review',
      actionItems: ['Benchmark latency on AWS g4dn instance', 'Implement FastAPI inference router'],
      verified: true,
    },
    {
      id: 'm3',
      meetingNumber: 3,
      scheduledDate: '2026-11-05',
      status: 'confirmed_mentor',
      topic: 'Mock Technical Interview Preparation & System Design',
      actionItems: ['Prepare 2 LeetCode Medium dynamic programming solutions', 'Read Designing Data-Intensive Applications Ch 5'],
      verified: false,
    },
    {
      id: 'm4',
      meetingNumber: 4,
      scheduledDate: '2026-11-19',
      status: 'scheduled',
      topic: 'Resume Tailoring & Strategy (STAR Framework)',
      verified: false,
    },
  ],
};

const meetingStatusBadge: Record<string, { badgeClass: string; label: string }> = {
  completed:        { badgeClass: 'badge-emerald', label: 'Conducted & Verified' },
  confirmed_mentor: { badgeClass: 'badge-yellow', label: 'Mentor Confirmed • Confirm Attendance' },
  confirmed_student:{ badgeClass: 'badge-yellow', label: 'Awaiting Mentor Confirmation' },
  scheduled:        { badgeClass: 'badge-black', label: 'Upcoming' },
};

export default function StudentMentorship() {
  const [mentor, setMentor] = useState<AllottedMentor | null>(initialAllottedMentor);
  const [showReallotModal, setShowReallotModal] = useState(false);
  const [reallotReason, setReallotReason] = useState('mentor_unresponsive');
  const [reallotDetails, setReallotDetails] = useState('');
  const [pendingRequest, setPendingRequest] = useState<{ reason: string; details: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // AI Session Prep
  const [aiPrepAgenda, setAiPrepAgenda] = useState<string | null>(null);
  const [isGeneratingPrep, setIsGeneratingPrep] = useState(false);

  // Progress Updates
  const [progressUpdates, setProgressUpdates] = useState<ProgressUpdate[]>([
    {
      id: 'pu-1',
      date: 'Oct 30, 2026',
      goalSnapshot: 'PyTorch Model Serving & System Architecture',
      progressSummary: 'Containerized recommendation inference service using Docker and FastAPI. Achieved sub-50ms p95 latency.',
      blockers: 'Redis cluster cache invalidation strategy under concurrent reads.',
      nextSteps: 'Implement write-through cache pattern and test during mock interview.',
    },
  ]);
  const [showNewProgressModal, setShowNewProgressModal] = useState(false);
  const [newSummary, setNewSummary] = useState('');
  const [newBlockers, setNewBlockers] = useState('');
  const [newNextSteps, setNewNextSteps] = useState('');
  const [isDraftingAI, setIsDraftingAI] = useState(false);

  function handleConfirmMeeting(meetingId: string) {
    if (!mentor) return;
    setMentor((prev) =>
      prev
        ? {
            ...prev,
            meetingCount: prev.meetingCount + 1,
            meetings: prev.meetings.map((m) =>
              m.id === meetingId ? { ...m, status: 'completed', verified: true } : m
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

  function handleAddProgressUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!newSummary.trim()) return;
    const newRecord: ProgressUpdate = {
      id: `pu-${Date.now()}`,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      goalSnapshot: mentor?.primaryGoal || 'Career Transition',
      progressSummary: newSummary.trim(),
      blockers: newBlockers.trim() || 'None',
      nextSteps: newNextSteps.trim() || 'Prepare for upcoming session',
    };
    setProgressUpdates([newRecord, ...progressUpdates]);
    setShowNewProgressModal(false);
    setNewSummary('');
    setNewBlockers('');
    setNewNextSteps('');
  }

  function handleRequestReallotment(e: React.FormEvent) {
    e.preventDefault();
    if (!reallotDetails.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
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
    }, 600);
  }

  function simulateAdminApproval() {
    setPendingRequest(null);
    setMentor({
      id: 'm-2',
      name: 'Sneha Kulkarni',
      role: 'SWE II',
      company: 'Microsoft',
      categoryLabel: 'IITM B.Tech Alum (2020)',
      degreeTrack: 'B.Tech Computer Science (IIT Madras)',
      bio: 'Core systems SWE at Microsoft. Reallotted to support systems programming and algorithmic interview preparation.',
      skills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
      startDate: 'Oct 31, 2026',
      primaryGoal: 'Core Systems Programming & Distributed Systems',
      meetingFrequency: 'Biweekly',
      meetingCount: 0,
      interactionVerified: true,
      meetings: [
        {
          id: 'm1_new',
          meetingNumber: 1,
          scheduledDate: '2026-11-04',
          status: 'scheduled',
          topic: 'Orientation & Distributed Systems Plan',
          verified: false,
        },
      ],
    });
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            1:1 Mentorship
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

      {/* ══ Pending Reallotment Banner ══ */}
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
            onClick={simulateAdminApproval}
            className="btn-primary text-xs py-1.5 px-3 shrink-0 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>Simulate Approval</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* ══ Allotted Mentor Card (Blind Allotment Invariant) ══ */}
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
                to="/student/messages"
                className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0"
              >
                <MessageSquare size={13} /> Message
              </Link>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-white/10">
            {[
              { icon: CalendarDays, label: 'Allotted On', value: mentor.startDate },
              { icon: Clock, label: 'Cadence', value: mentor.meetingFrequency },
              { icon: CheckCircle2, label: 'Sessions', value: `${mentor.meetingCount} completed` },
              { icon: ShieldCheck, label: 'Status', value: 'Active 1:1' },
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

          {/* AI Session Prep Result Panel */}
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

      {/* ══ Stepped Session Milestone Progression ══ */}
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

      {/* ══ Meeting Activity Logs ══ */}
      {mentor && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-black dark:text-white text-base">Session Logs</h2>
              <p className="text-xs text-black/50 dark:text-white/50">Attendance & Activity Verification</p>
            </div>
            <span className="text-xs text-black/50 dark:text-white/50 font-bold">{mentor.meetingCount} Completed</span>
          </div>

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
                        onClick={() => handleConfirmMeeting(meeting.id)}
                        className="btn-primary text-xs py-1.5 px-3.5"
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
        </div>
      )}

      {/* ══ Progress Updates & Reflection ══ */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Progress Updates & Reflection</h2>
            <p className="text-xs text-black/50 dark:text-white/50">Track blockers, achievements, and next actions</p>
          </div>
          <button
            onClick={() => setShowNewProgressModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Sparkles size={13} /> Log Progress Reflection
          </button>
        </div>

        <div className="space-y-3">
          {progressUpdates.map((pu) => (
            <div key={pu.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 text-xs backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="font-bold text-black dark:text-white text-sm">{pu.goalSnapshot}</span>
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
      </div>

      {/* ══ Log Progress Modal (Glass Card) ══ */}
      {showNewProgressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/70 backdrop-blur-md p-4">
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
                <button type="submit" className="btn-primary flex-1 py-2 text-xs font-bold">
                  Save Progress Reflection
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewProgressModal(false)}
                  className="btn-secondary py-2 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Admin Reallotment Modal (Glass Card) ══ */}
      {showReallotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/70 backdrop-blur-md p-4">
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
                Submit formal reason to program administration for a new blind allotment.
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
                  className="btn-primary flex-1 py-2 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Send size={13} />
                  {isSubmitting ? 'Submitting…' : 'Submit to Admin'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReallotModal(false)}
                  className="btn-secondary py-2 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}