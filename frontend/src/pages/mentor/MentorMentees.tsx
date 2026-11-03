import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, Clock, Calendar, MessageSquare,
  FileText, ShieldCheck, X
} from 'lucide-react';

interface Mentee {
  id: string;
  studentName: string;
  roll: string;
  goal: string;
  startDate: string;
  meetingCount: number;
  nextMeeting: string;
  pendingMeetingConfirm: boolean;
}

const mockMentees: Mentee[] = [
  {
    id: 'm-1',
    studentName: 'Ananya Sharma',
    roll: '23F3001882',
    goal: 'Transition from BS Data Science coursework into an industry ML Engineering role',
    startDate: 'Oct 19, 2026',
    meetingCount: 2,
    nextMeeting: 'Nov 05, 2026 • 03:00 PM',
    pendingMeetingConfirm: true,
  },
];

export default function MentorMentees() {
  const [mentees, setMentees] = useState<Mentee[]>(mockMentees);
  const [showLogModal, setShowLogModal] = useState(false);
  const [logTopic, setLogTopic] = useState('');
  const [logDuration, setLogDuration] = useState('45');
  const [logNotes, setLogNotes] = useState('');

  function handleConfirmMeeting(id: string) {
    setMentees((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, meetingCount: m.meetingCount + 1, pendingMeetingConfirm: false } : m
      )
    );
  }

  function handleSaveSessionLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTopic.trim()) return;
    setMentees((prev) =>
      prev.map((m) => ({ ...m, meetingCount: m.meetingCount + 1, pendingMeetingConfirm: false }))
    );
    setShowLogModal(false);
    setLogTopic('');
    setLogNotes('');
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">My Mentee Workspace</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Active 1:1 dedicated mentee • Session verification & progress logging (Zero-rating policy)
        </p>
      </div>

      <div className="space-y-4">
        {mentees.map((mentee) => (
          <div key={mentee.id} className="card p-6 space-y-4 hover-lift">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-black text-xl shrink-0 bg-yellow-400 shadow-xs">
                  {mentee.studentName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-black dark:text-white text-base tracking-tight">{mentee.studentName}</h3>
                    <span className="text-xs text-black/50 dark:text-white/50 font-mono">({mentee.roll})</span>
                    <span className="badge-emerald text-[10px]">
                      Connection Verified
                    </span>
                  </div>
                  <p className="text-xs text-black/70 dark:text-white/70 mt-0.5">
                    <strong className="text-black dark:text-white">Goal:</strong> {mentee.goal}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link to="/mentor/messages" className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-xs">
                  <MessageSquare size={13} /> Chat Mentee
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-black/10 dark:border-white/10">
              {[
                { label: 'Allotted On', value: mentee.startDate },
                { label: 'Sessions Held', value: `${mentee.meetingCount} completed` },
                { label: 'Next Scheduled Meeting', value: mentee.nextMeeting },
              ].map(({ label, value }) => (
                <div key={label} className="text-center">
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5 font-medium">{label}</p>
                  <p className="text-sm font-bold text-black dark:text-white font-mono">{value}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {mentee.pendingMeetingConfirm ? (
                <button
                  onClick={() => handleConfirmMeeting(mentee.id)}
                  className="btn-yellow text-xs py-2 px-4 flex items-center gap-1.5 shadow-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 size={13} /> Confirm Session Attendance
                </button>
              ) : (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" /> All sessions verified
                </span>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => setShowLogModal(true)}
                  className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText size={13} /> Log New Session
                </button>
                <button className="btn-ghost text-xs py-2 px-3 flex items-center gap-1.5 text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer">
                  <Calendar size={13} /> Reschedule Sync
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Log Session Modal (Glass Texture) */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/70 backdrop-blur-md p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button
              onClick={() => setShowLogModal(false)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-black dark:text-white tracking-tight">
                Log Mentorship Session
              </h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Record topics discussed and action items (Class Diagram Activity Entity).
              </p>
            </div>

            <form onSubmit={handleSaveSessionLog} className="space-y-3 text-xs">
              <div>
                <label className="label">Session Topic *</label>
                <input
                  required
                  type="text"
                  value={logTopic}
                  onChange={(e) => setLogTopic(e.target.value)}
                  placeholder="e.g. Mock Technical Interview & System Design"
                  className="input"
                />
              </div>

              <div>
                <label className="label">Duration (minutes)</label>
                <select
                  value={logDuration}
                  onChange={(e) => setLogDuration(e.target.value)}
                  className="input font-mono"
                >
                  <option value="30" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">30 minutes</option>
                  <option value="45" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">45 minutes</option>
                  <option value="60" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">60 minutes</option>
                  <option value="90" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">90 minutes</option>
                </select>
              </div>

              <div>
                <label className="label">Discussion Notes & Action Items</label>
                <textarea
                  rows={3}
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="Summarize agreed deliverables for the mentee..."
                  className="input resize-none"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-emerald-500/30 text-[11px] text-emerald-400">
                <ShieldCheck size={13} className="inline mr-1 text-emerald-400" />
                Mutual attendance confirmation policy applied. No star ratings or evaluations.
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="btn-primary flex-1 py-2 text-xs font-bold cursor-pointer">
                  Save Session Log
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="btn-secondary py-2 text-xs cursor-pointer"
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