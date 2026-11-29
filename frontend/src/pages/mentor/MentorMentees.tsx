import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MessageSquare, ShieldCheck } from 'lucide-react';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';

export default function MentorMentees() {
  const [mentees, setMentees] = useState<MentorMenteeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    mentorsApi
      .getMeMentees()
      .then((list) => setMentees(list))
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Unable to load mentees.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assigned Mentees</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live active mentorship relationships from PostgreSQL
          </p>
        </div>
        <span className="badge-emerald text-xs px-3 py-1.5 font-semibold">
          <ShieldCheck size={13} className="inline mr-1" />
          {mentees.length} Active {mentees.length === 1 ? 'Mentee' : 'Mentees'}
        </span>
      </div>

      {error && (
        <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading assigned mentees...
        </div>
      ) : mentees.length === 0 ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          No active mentees assigned yet. Accept an incoming request or wait for admin batch allotment.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {mentees.map((item) => {
            const student = item.student;
            const rel = item.relationship;
            const summary = item.session_summary || { total: 0, completed: 0 };
            return (
              <div key={rel.id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-base">{student?.display_name || 'Student'}</h2>
                    <p className="text-xs text-black/50 dark:text-white/50 font-mono">{student?.email}</p>
                    {student?.program && (
                      <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                        {student.program} {student.academic_level ? `· ${student.academic_level}` : ''}
                      </p>
                    )}
                  </div>
                  <span className="badge-emerald text-[10px] font-bold">{rel.status}</span>
                </div>

                {(student?.skills || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(student?.skills || []).map((skill) => (
                      <span key={skill} className="badge-yellow px-2.5 py-0.5 text-[10px] font-semibold">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-black/10 dark:border-white/10 text-xs">
                  <span className="text-black/60 dark:text-white/60 flex items-center gap-1.5">
                    <Calendar size={13} /> {summary.completed}/{summary.total} sessions completed
                  </span>
                  <Link
                    to="/dashboard/mentor/messages"
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <MessageSquare size={13} /> Message
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
