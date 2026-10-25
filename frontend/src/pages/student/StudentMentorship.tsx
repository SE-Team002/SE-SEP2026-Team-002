import { useState } from 'react';
import {
  CheckCircle2, Clock, CalendarDays, MessageSquare,
  RefreshCw, X, ArrowRight, ShieldCheck, Send
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface Meeting {
  id: string;
  meetingNumber: number;
  scheduledDate: string;
  status: 'completed' | 'confirmed_mentor' | 'confirmed_student' | 'scheduled';
  topic: string;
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
  meetingCount: 4,
  interactionVerified: true,
  meetings: [
    {
      id: 'm1',
      meetingNumber: 1,
      scheduledDate: '2026-10-19',
      status: 'completed',
      topic: 'Introductory Sync & Portfolio Project Scoping (Recommendation System)',
      verified: true,
    },
    {
      id: 'm2',
      meetingNumber: 2,
      scheduledDate: '2026-10-30',
      status: 'completed',
      topic: 'PyTorch Model Serving & System Architecture Review',
      verified: true,
    },
    {
      id: 'm3',
      meetingNumber: 3,
      scheduledDate: '2026-11-05',
      status: 'confirmed_mentor',
      topic: 'Mock Technical Interview Preparation',
      verified: false,
    },
    {
      id: 'm4',
      meetingNumber: 4,
      scheduledDate: '2026-11-19',
      status: 'scheduled',
      topic: 'Resume Tailoring & Strategy',
      verified: false,
    },
  ],
};

const meetingStatusStyle: Record<string, { bg: string; border: string; color: string; label: string }> = {
  completed:        { bg: '#f4f4f5', border: '#d4d4d8', color: '#000000', label: 'Conducted & Verified' },
  confirmed_mentor: { bg: '#e4e4e7', border: '#a1a1aa', color: '#000000', label: 'Mentor Confirmed • Confirm Now' },
  confirmed_student:{ bg: '#f4f4f5', border: '#d4d4d8', color: '#18181b', label: 'Awaiting Mentor' },
  scheduled:        { bg: '#ffffff', border: '#e4e4e7', color: '#71717a', label: 'Scheduled' },
};

export default function StudentMentorship() {
  const [mentor, setMentor] = useState<AllottedMentor | null>(initialAllottedMentor);
  const [showReallotModal, setShowReallotModal] = useState(false);
  const [reallotReason, setReallotReason] = useState('mentor_unresponsive');
  const [reallotDetails, setReallotDetails] = useState('');
  const [pendingRequest, setPendingRequest] = useState<{ reason: string; details: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    <div className="p-6 max-w-4xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black">1:1 Mentorship</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Active connection & session tracking
          </p>
        </div>

        {mentor && !pendingRequest && (
          <button
            onClick={() => setShowReallotModal(true)}
            className="btn-secondary text-xs py-2 px-4 flex items-center gap-2 self-start sm:self-auto shrink-0 border-zinc-300 text-black hover:bg-zinc-100"
          >
            <RefreshCw size={13} className="text-black" />
            Request Change of Mentor
          </button>
        )}
      </div>

      {/* Pending Reallotment Banner */}
      {pendingRequest && (
        <div className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50 border border-zinc-300">
          <div>
            <div className="flex items-center gap-2">
              <span className="badge bg-black text-white text-[10px] font-bold">Admin Review Pending</span>
              <span className="text-xs text-black font-semibold">{pendingRequest.reason}</span>
            </div>
            <p className="text-xs text-zinc-600 mt-1 italic">
              &ldquo;{pendingRequest.details}&rdquo;
            </p>
          </div>

          <button
            onClick={simulateAdminApproval}
            className="btn-primary text-xs py-1.5 px-3 shrink-0 flex items-center gap-1 self-start sm:self-auto"
          >
            Simulate Admin Approval <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Allotted Mentor Card */}
      {mentor && (
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-white text-xl shrink-0 bg-black shadow-sm">
                {mentor.name.charAt(0)}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-extrabold text-black text-lg">{mentor.name}</h2>
                  <span className="badge bg-black text-white border-black text-[10px] font-bold">
                    Assigned Mentor
                  </span>
                  <span className="badge bg-zinc-100 text-zinc-800 border-zinc-300 text-[10px]">
                    {mentor.categoryLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-zinc-600">
                  <span className="font-semibold text-black">{mentor.role} at {mentor.company}</span>
                  <span>•</span>
                  <span className="text-zinc-700">{mentor.degreeTrack}</span>
                </div>

                <p className="text-xs text-zinc-600 leading-relaxed pt-1 max-w-xl">
                  {mentor.bio}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-1.5">
                  {mentor.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-800"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <Link
              to="/student/messages"
              className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
            >
              <MessageSquare size={14} /> Send Message
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-zinc-200">
            {[
              { icon: CalendarDays, label: 'Allotted On', value: mentor.startDate },
              { icon: Clock, label: 'Frequency', value: mentor.meetingFrequency },
              { icon: CheckCircle2, label: 'Sessions', value: `${mentor.meetingCount} completed` },
              { icon: ShieldCheck, label: 'Status', value: 'Active 1:1' },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mb-0.5 font-semibold">
                  <Icon size={12} className="text-black" /> {label}
                </div>
                <p className="font-bold text-black text-xs sm:text-sm">{value}</p>
              </div>
            ))}
          </div>

          <div className="text-xs">
            <span className="font-semibold text-black">Goal: </span>
            <span className="text-zinc-700">{mentor.primaryGoal}</span>
          </div>
        </div>
      )}

      {/* Meeting Logs */}
      {mentor && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-black text-base">Mentorship Sessions</h2>
            <span className="text-xs text-zinc-500 font-semibold">{mentor.meetingCount} Completed</span>
          </div>

          <div className="space-y-3">
            {mentor.meetings.map((meeting) => {
              const ms = meetingStatusStyle[meeting.status];
              const needsConfirmation = meeting.status === 'confirmed_mentor';

              return (
                <div key={meeting.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-zinc-200">
                  <div className="flex items-center gap-3.5">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 bg-zinc-100 border border-zinc-200 text-black">
                      #{meeting.meetingNumber}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-black text-sm">Session #{meeting.meetingNumber}</span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                          style={{ background: ms.bg, border: `1px solid ${ms.border}`, color: ms.color }}
                        >
                          {ms.label}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700 mt-0.5">{meeting.topic}</p>
                      <p className="text-[11px] text-zinc-400">{meeting.scheduledDate}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {needsConfirmation && (
                      <button
                        onClick={() => handleConfirmMeeting(meeting.id)}
                        className="btn-primary text-xs py-1.5 px-3"
                      >
                        Confirm Attendance
                      </button>
                    )}
                    {meeting.status === 'completed' && (
                      <span className="text-xs text-black font-semibold flex items-center gap-1">
                        <CheckCircle2 size={13} /> Verified
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Admin Reallotment Modal */}
      {showReallotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md p-6 shadow-xl relative space-y-4 bg-white border border-zinc-300">
            <button
              onClick={() => setShowReallotModal(false)}
              className="absolute right-4 top-4 text-zinc-400 hover:text-black"
            >
              <X size={18} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-black">
                Request Mentor Reallotment
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                Submit reason to administration for a new 1:1 allotment.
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
                      className="flex items-center gap-2.5 p-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-800 cursor-pointer hover:bg-zinc-100 transition"
                    >
                      <input
                        type="radio"
                        name="reallotReason"
                        checked={reallotReason === id}
                        onChange={() => setReallotReason(id)}
                        className="accent-black"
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
