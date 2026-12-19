import { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { studentsApi, type BackendMentorshipRequest } from '@/api/students';

export default function StudentRequests() {
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [activeMentorName, setActiveMentorName] = useState<string | null>(null);
  const [pendingMentorName, setPendingMentorName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentsApi.getMeRequests().catch(() => []),
      studentsApi.getMeMentorship().catch(() => null),
    ])
      .then(([reqs, mentorship]) => {
        setRequests(reqs);
        if (mentorship?.relationship && mentorship.mentor) {
          setActiveMentorName(String(mentorship.mentor.display_name || 'Your Mentor'));
        }
        if (mentorship?.pendingMentor) {
          setPendingMentorName(String(mentorship.pendingMentor.display_name || 'your assigned mentor'));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div>
        <div className="flex items-center gap-2">
          <span className="badge-emerald text-[10px] font-bold">Mentorship</span>
          <span className="text-xs text-black/50 dark:text-white/50 font-semibold">• Live Request History</span>
        </div>
        <h1 className="text-2xl font-bold text-black dark:text-white mt-1">My Mentorship Requests &amp; Allotments</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Track submitted mentorship requests and active mentor pairings.
        </p>
      </div>

      {pendingMentorName && (
        <div className="p-4 rounded-2xl space-y-1 bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-300/60 dark:border-yellow-500/30">
          <span className="badge-yellow text-[10px] font-bold">Pending Allotment</span>
          <p className="text-xs text-black/70 dark:text-white/70">
            <strong className="text-black dark:text-white">Waiting on {pendingMentorName}:</strong> your
            mentor match has been assigned and will activate once the mentor accepts. You cannot request
            another mentor until this is resolved.
          </p>
        </div>
      )}

      {activeMentorName && (
        <div className="p-4 rounded-2xl flex items-center justify-between gap-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
          <div className="flex items-center gap-3">
            <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs text-black/70 dark:text-white/70">
              <strong className="text-black dark:text-white">Active Pairing:</strong> You are actively paired with {activeMentorName}.
            </p>
          </div>
          <Link to="/dashboard/student/mentorship" className="btn-primary text-xs py-1.5 px-3 shrink-0">
            Open Mentorship
          </Link>
        </div>
      )}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="card p-8 text-center space-y-3">
          <p className="text-xs text-black/60 dark:text-white/60">
            No mentorship requests submitted yet.
          </p>
          {pendingMentorName ? (
            <p className="text-xs text-black/50 dark:text-white/50">
              New requests are paused until your pending allotment is accepted or declined.
            </p>
          ) : (
            <Link to="/dashboard/student/discover" className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4">
              Browse Mentors <ArrowRight size={13} />
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base">{req.mentor?.display_name || 'Mentor'}</h3>
                  <p className="text-xs text-black/60 dark:text-white/60">
                    {req.mentor?.current_role} {req.mentor?.company ? `· ${req.mentor.company}` : ''}
                  </p>
                </div>
                <span className={req.status === 'accepted' ? 'badge-emerald text-xs py-1 px-3' : 'badge-yellow text-xs py-1 px-3'}>
                  <CheckCircle2 size={12} className="inline mr-1" />
                  {req.status}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl space-y-1 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                {req.career_goal && <p><strong>Goal:</strong> {req.career_goal}</p>}
                <p><strong>Need:</strong> {req.problem_statement || req.request_summary}</p>
                {req.mentor_response && <p><strong>Mentor note:</strong> {req.mentor_response}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
