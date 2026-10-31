import { Link } from 'react-router-dom';
import { MessageSquare, CheckCircle2, FileText, Calendar } from 'lucide-react';

const mockMentees = [
  {
    id: 'rel1',
    studentName: 'Aman Sagar',
    roll: '23F3001369',
    goal: 'Land an ML Engineering role at a product company by May 2027',
    startDate: '2026-10-19',
    meetingCount: 4,
    nextMeeting: '2026-11-05',
    overallProgress: 'on_track',
    pendingMeetingConfirm: true,
  },
];

export default function MentorMentees() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 bg-white text-black">
      <div>
        <h1 className="text-2xl font-extrabold text-black">My Mentee</h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Active 1:1 mentorship and session tracking
        </p>
      </div>

      <div className="space-y-4">
        {mockMentees.map((mentee) => (
          <div key={mentee.id} className="card p-6 space-y-4 hover-lift bg-white border border-zinc-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-white text-xl shrink-0 bg-black shadow-sm">
                  {mentee.studentName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-black text-base">{mentee.studentName}</h3>
                    <span className="text-xs text-zinc-500 font-mono">({mentee.roll})</span>
                    <span className="badge bg-zinc-100 text-black border border-zinc-300 text-[10px]">
                      Connection Verified
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    <strong className="text-black">Goal:</strong> {mentee.goal}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link to="/mentor/messages" className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5">
                  <MessageSquare size={13} /> Chat Mentee
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-zinc-200">
              {[
                { label: 'Allotted On', value: mentee.startDate },
                { label: 'Sessions Held', value: `${mentee.meetingCount} completed` },
                { label: 'Next Scheduled Meeting', value: mentee.nextMeeting },
              ].map(({ label, value }) => (
                <div key={label} className="text-center">
                  <p className="text-[11px] text-zinc-500 mb-0.5 font-semibold">{label}</p>
                  <p className="text-sm font-bold text-black">{value}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {mentee.pendingMeetingConfirm ? (
                <button className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5">
                  <CheckCircle2 size={13} /> Confirm Meeting Occurred
                </button>
              ) : (
                <span className="text-xs text-black font-semibold flex items-center gap-1">
                  <CheckCircle2 size={13} /> All meetings verified
                </span>
              )}

              <div className="flex gap-2">
                <button className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
                  <FileText size={13} /> Submit Progress Indicator
                </button>
                <button className="btn-ghost text-xs py-2 px-3 flex items-center gap-1.5">
                  <Calendar size={13} /> Reschedule Sync
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
