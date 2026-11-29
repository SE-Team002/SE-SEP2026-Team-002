import { useEffect, useState } from 'react';
import { CalendarDays, MessageSquare, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { studentsApi } from '@/api/students';

export default function StudentMentorship() {
  const [relationship, setRelationship] = useState<Record<string, unknown> | null>(null);
  const [mentor, setMentor] = useState<Record<string, unknown> | null>(null);
  const [sessions, setSessions] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    studentsApi
      .getMeMentorship()
      .then((data) => {
        setRelationship(data.relationship || null);
        setMentor(data.mentor || null);
        setSessions(data.sessions || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading mentorship details...
        </div>
      </div>
    );
  }

  if (!relationship || !mentor) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4 text-black dark:text-white">
        <h1 className="text-2xl font-bold tracking-tight">My Mentorship</h1>
        <div className="card p-8 text-center space-y-3">
          <p className="text-xs text-black/60 dark:text-white/60">
            You do not have an active mentorship yet.
          </p>
          <Link to="/dashboard/student/discover" className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4">
            Discover Mentors <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    );
  }

  const skills = Array.isArray(mentor.skills) ? (mentor.skills as string[]) : [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="badge-emerald text-[10px] font-bold">Active Mentorship</span>
          <h1 className="text-2xl font-bold mt-1">{String(mentor.display_name || 'Your Mentor')}</h1>
          <p className="text-xs text-black/60 dark:text-white/60">
            {String(mentor.current_role || '')} {mentor.company ? `· ${String(mentor.company)}` : ''}
          </p>
        </div>
        <Link to="/dashboard/student/messages" className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
          <MessageSquare size={14} /> Message Mentor
        </Link>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm">Mentor Profile</h2>
        {mentor.bio ? <p className="text-xs text-black/70 dark:text-white/70">{String(mentor.bio)}</p> : null}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <CalendarDays size={15} /> Sessions ({sessions.length})
        </h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No sessions scheduled yet.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={String(s.id)} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold">{String(s.topic || 'Mentorship Session')}</p>
                  <p className="text-[11px] text-black/50 dark:text-white/50">{String(s.scheduled_at || '')}</p>
                </div>
                <span className="badge-emerald text-[10px] flex items-center gap-1">
                  <CheckCircle2 size={11} /> {String(s.status || 'scheduled')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
