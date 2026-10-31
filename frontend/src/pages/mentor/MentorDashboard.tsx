import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Inbox, Users, CheckCircle2, TrendingUp, MessageSquare, Sparkles } from 'lucide-react';

const mockMentorStats = {
  activeMentees: 1,
  totalSessionsHeld: 8,
  menteeName: 'Aman Sagar (23F3001369)',
  menteeGoal: 'ML Engineering role at a top product firm',
  interactionStatus: 'Connection Verified • Regular Dialogues Active',
  volunteerStatus: 'Active Guide',
};

export default function MentorDashboard() {
  const { user } = useAuth();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      <div>
        <div className="flex items-center gap-2">
          <span className="badge bg-black text-white text-[10px] font-bold">IITM Alumni Mentor</span>
          <span className="text-xs text-zinc-500 font-semibold">• Direct Mentorship Portal</span>
        </div>
        <h1 className="text-2xl font-extrabold text-black mt-1">
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Here is your active mentee connection and scheduled career guidance sessions.
        </p>
      </div>

      {/* Active Mentee Allotment Banner */}
      <div className="p-6 rounded-3xl bg-zinc-50 border border-zinc-200 hover-lift">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="badge bg-black text-white border-black text-[11px] font-bold">
                Auto-Allotted Mentee
              </span>
              <span className="text-xs text-black font-semibold flex items-center gap-1">
                <CheckCircle2 size={12} className="text-black" /> {mockMentorStats.interactionStatus}
              </span>
            </div>
            <h2 className="text-xl font-bold text-black">{mockMentorStats.menteeName}</h2>
            <p className="text-xs text-zinc-600 max-w-xl">
              <strong className="text-black">Goal:</strong> {mockMentorStats.menteeGoal}
            </p>
          </div>

          <div className="flex gap-2 shrink-0">
            <Link to="/mentor/messages" className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5">
              <MessageSquare size={13} /> Message Mentee
            </Link>
            <Link to="/mentor/mentees" className="btn-secondary text-xs py-2 px-4">
              Session Log
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Active Mentees (1:1 Capacity)', value: `${mockMentorStats.activeMentees} / 1`, icon: Users },
          { label: 'Total Sessions Conducted', value: mockMentorStats.totalSessionsHeld, icon: CheckCircle2 },
          { label: 'Next Scheduled Meeting', value: 'Nov 5', icon: TrendingUp },
          { label: 'Voluntary Status', value: mockMentorStats.volunteerStatus, icon: Sparkles },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="stat-card hover-lift bg-white border border-zinc-200">
            <Icon size={18} className="text-black" />
            <p className="text-2xl font-extrabold text-black mt-2">{value}</p>
            <p className="text-xs text-zinc-600 font-semibold">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/mentor/requests" className="card p-5 hover-lift space-y-2 bg-white border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-zinc-100 border border-zinc-200 text-black">
            <Inbox size={20} />
          </div>
          <h3 className="font-bold text-black text-base">Allotment Inbox</h3>
          <p className="text-xs text-zinc-600">
            View system-assigned students matched to your technical domain.
          </p>
        </Link>

        <Link to="/mentor/mentees" className="card p-5 hover-lift space-y-2 bg-white border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-zinc-100 border border-zinc-200 text-black">
            <Users size={20} />
          </div>
          <h3 className="font-bold text-black text-base">My Mentees</h3>
          <p className="text-xs text-zinc-600">
            Confirm meeting occurrences and submit progress indicators for tertiary oversight.
          </p>
        </Link>

        <Link to="/mentor/messages" className="card p-5 hover-lift space-y-2 bg-white border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center bg-zinc-100 border border-zinc-200 text-black">
            <MessageSquare size={20} />
          </div>
          <h3 className="font-bold text-black text-base">Private Chat</h3>
          <p className="text-xs text-zinc-600">
            Confidential 1:1 async channel with your assigned student.
          </p>
        </Link>
      </div>
    </div>
  );
}
