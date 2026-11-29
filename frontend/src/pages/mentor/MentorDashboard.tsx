import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { MessageSquare, Users, Calendar, ArrowUpRight } from 'lucide-react';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';

export default function MentorDashboard() {
  const { user } = useAuth();
  const [mentees, setMentees] = useState<MentorMenteeItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mentorsApi
      .getMeMentees()
      .then((list) => setMentees(list))
      .catch(() => setMentees([]))
      .finally(() => setLoading(false));
  }, []);

  const totalSessions = mentees.reduce((sum, item) => sum + (item.session_summary?.completed || 0), 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentor Workspace</h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Welcome back, {user?.name || 'Mentor'}. Manage incoming requests and active mentees.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard/mentor/mentees" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <Users size={14} /> My Mentees
          </Link>
          <Link to="/dashboard/mentor/messages" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
            <MessageSquare size={14} /> Messages
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-xs text-black/50 dark:text-white/50">Active Mentees</p>
          <p className="text-2xl font-bold mt-1">{mentees.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs text-black/50 dark:text-white/50">Completed Sessions</p>
          <p className="text-2xl font-bold mt-1">{totalSessions}</p>
        </div>
        <div className="card p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-black/50 dark:text-white/50">Profile &amp; Availability</p>
            <p className="text-sm font-semibold mt-1">Manage slots &amp; capacity</p>
          </div>
          <Link to="/dashboard/mentor/profile" className="btn-secondary p-2 rounded-xl">
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      <IncomingRequestsPanel compact />

      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">Active Mentees</h2>
          <Link to="/dashboard/mentor/mentees" className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            View all
          </Link>
        </div>

        {loading ? (
          <p className="text-xs text-black/50 dark:text-white/50">Loading mentees...</p>
        ) : mentees.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No active mentees yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {mentees.map((item) => (
              <div key={item.relationship.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{item.student?.display_name || 'Student'}</p>
                  <p className="text-xs text-black/50 dark:text-white/50 flex items-center gap-1 mt-0.5">
                    <Calendar size={12} /> {item.session_summary?.completed || 0}/{item.session_summary?.total || 0} sessions
                  </p>
                </div>
                <Link to="/dashboard/mentor/messages" className="btn-primary text-xs py-1.5 px-3">
                  Chat
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
