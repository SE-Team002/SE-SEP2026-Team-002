import { useAuth } from '@/context/AuthContext';
import { Link } from 'react-router-dom';
import {
  Handshake, CheckCircle2, Clock, TrendingUp, MessageSquare, ArrowRight, ShieldCheck, UserCircle
} from 'lucide-react';

const mockStats = {
  activeMentorship: true,
  meetingsCompleted: 4,
  nextMeeting: 'Nov 5, 2026',
  currentGoal: 'ML Engineering role & portfolio architecture',
  mentorName: 'Rahul Verma',
  mentorRole: 'ML Engineer at Google',
  mentorCategory: 'IITM BS Alum (2021)',
};

const quickActions = [
  {
    label: '1:1 Mentorship',
    icon: Handshake,
    to: '/student/mentorship',
    desc: 'Session tracker & discussion logs',
  },
  {
    label: 'Direct Messages',
    icon: MessageSquare,
    to: '/student/messages',
    desc: 'Private thread with mentor',
  },
  {
    label: 'Profile & Goals',
    icon: UserCircle,
    to: '/student/profile',
    desc: 'Technical skills & course progress',
  },
];

export default function StudentDashboard() {
  const { user } = useAuth();

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-black">
            Welcome, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            1:1 Mentorship Track • IITM BS Degree Program
          </p>
        </div>
      </div>

      {/* Active Mentorship Banner */}
      {mockStats.activeMentorship && (
        <div className="p-6 rounded-3xl bg-zinc-50 border border-zinc-200 hover-lift">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge bg-black text-white border-black text-[11px] font-bold">
                  Allotted Mentor
                </span>
                <span className="badge bg-zinc-100 text-zinc-800 border-zinc-300 text-[10px]">
                  {mockStats.mentorCategory}
                </span>
              </div>
              <h2 className="text-xl font-bold text-black">{mockStats.mentorName}</h2>
              <p className="text-sm text-zinc-700 font-medium">{mockStats.mentorRole}</p>
              <p className="text-xs text-zinc-600">
                <strong className="text-black">Focus:</strong> {mockStats.currentGoal}
              </p>
            </div>

            <Link
              to="/student/mentorship"
              className="btn-primary text-xs py-2.5 px-4 shrink-0 flex items-center gap-1.5 self-start sm:self-auto"
            >
              Mentorship Space <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Allotted Mentor', value: '1 Active', icon: ShieldCheck },
          { label: 'Sessions Completed', value: mockStats.meetingsCompleted, icon: CheckCircle2 },
          { label: 'Next Sync', value: mockStats.nextMeeting, icon: Clock },
          { label: 'Status', value: 'Connected', icon: TrendingUp },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="stat-card hover-lift bg-white border border-zinc-200">
            <Icon size={18} className="text-black" />
            <p className="text-xl font-extrabold text-black mt-2">{value}</p>
            <p className="text-xs text-zinc-600 font-semibold">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick Action Navigation */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500 mb-3">Workspace</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {quickActions.map(({ label, icon: Icon, to, desc }) => (
            <Link
              key={to}
              to={to}
              className="card p-5 hover-lift flex flex-col gap-2.5 transition bg-white border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50"
            >
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 bg-zinc-100 border border-zinc-200 text-black">
                <Icon size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-black">{label}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
