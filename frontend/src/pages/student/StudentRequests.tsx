import { useState, useEffect } from 'react';
import { CheckCircle2, Sparkles, ArrowRight, Clock, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { studentsApi } from '@/api/students';

interface AllotmentDisplay {
  id: string;
  mentorName: string;
  mentorRole: string;
  problemStatement: string;
  careerGoal: string;
  status: string;
  allotmentType: string;
  matchScore: number;
  allottedDate: string;
  interactionSummary: string;
}

export default function StudentRequests() {
  const [allotments, setAllotments] = useState<AllotmentDisplay[]>([]);
  const [activeMentorName, setActiveMentorName] = useState('');
  const [hasActive, setHasActive] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadRequestsAndMentorship() {
      try {
        setLoading(true);
        // Load active mentorship
        const mentorshipData = await studentsApi.getActiveMentorship();
        if (mentorshipData?.mentorship && mentorshipData.mentor && isMounted) {
          setActiveMentorName(mentorshipData.mentor.display_name || 'Mentor');
          setHasActive(true);
        } else {
          setHasActive(false);
        }

        // Load requests
        const requestsData = await studentsApi.getRequests('all');
        if (Array.isArray(requestsData) && isMounted) {
          const mapped: AllotmentDisplay[] = requestsData.map((r: any) => {
            const m = r.mentor || {};
            const isApproved = r.flow_status === 'approved' || r.status === 'accepted';
            return {
              id: r.id,
              mentorName: m.display_name || 'Mentor Candidate',
              mentorRole: m.current_role ? `${m.current_role} at ${m.company || 'Tech'}` : 'Alumni Mentor',
              problemStatement: r.problem_statement || r.request_summary || 'Mentorship guidance request',
              careerGoal: r.career_goal || 'Career Progression',
              status: r.flow_status || r.status || 'submitted',
              allotmentType: r.requested_skills?.length ? `Skills (${r.requested_skills.join(', ')})` : 'Skill Match Priority',
              matchScore: 95,
              allottedDate: r.submitted_at ? new Date(r.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent',
              interactionSummary: isApproved ? 'Connection Active • Ready for Mentor Sessions' : 'Review in Progress',
            };
          });
          setAllotments(mapped);
        }
      } catch (err) {
        console.warn('Student requests fetch error', err);
        setAllotments([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadRequestsAndMentorship();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <div className="flex items-center gap-2">
          <span className="badge-emerald text-[10px] font-bold">Allotment</span>
          <span className="text-xs text-black/50 dark:text-white/50 font-semibold">• Automated Matching</span>
        </div>
        <h1 className="text-2xl font-bold text-black dark:text-white mt-1">My Mentorship Allotments</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Mentor assignments are generated automatically with direct skill-match priority.
        </p>
      </div>

      {hasActive && (
        <div className="p-4 rounded-2xl flex items-center justify-between gap-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
          <div className="flex items-center gap-3">
            <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs text-black/70 dark:text-white/70">
              <strong className="text-black dark:text-white">Active Pairing:</strong> You are actively paired with {activeMentorName}. To change mentors, submit a formal reallotment request citing reasons.
            </p>
          </div>
          <Link to="/dashboard/student/mentorship" className="btn-primary text-xs py-1.5 px-3 shrink-0">
            Open Mentorship
          </Link>
        </div>
      )}

      {!hasActive && !loading && (
        <div className="p-4 rounded-2xl flex items-center justify-between gap-4 bg-yellow-500/10 border border-yellow-500/20 text-yellow-700 dark:text-yellow-400">
          <div className="flex items-center gap-3">
            <AlertCircle size={18} className="shrink-0" />
            <p className="text-xs">
              No active mentorship assigned yet. Browse mentors and submit a request to get paired!
            </p>
          </div>
          <Link to="/dashboard/student/discover" className="btn-primary text-xs py-1.5 px-3 shrink-0">
            Find Mentors
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {allotments.length > 0 ? (
          allotments.map((allotment) => {
            const isActive = allotment.status === 'connected_active' || allotment.status === 'approved';
            const isPendingAdmin = allotment.status === 'pending_admin';
            const isPendingMentor = allotment.status === 'pending_mentor' || allotment.status === 'submitted';

            return (
              <div key={allotment.id} className="card p-5 hover-lift space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-black dark:text-white text-base">{allotment.mentorName}</h3>
                      <span className="text-xs text-black/60 dark:text-white/60">({allotment.mentorRole})</span>
                      <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                        <Sparkles size={10} /> {allotment.allotmentType}
                      </span>
                    </div>
                    <p className="text-xs text-black/50 dark:text-white/50">Allotted on {allotment.allottedDate}</p>
                  </div>

                  <div className="shrink-0">
                    {isActive ? (
                      <span className="badge-emerald text-xs font-semibold py-1 px-3">
                        <CheckCircle2 size={12} className="inline mr-1" />
                        Connection Verified & Active
                      </span>
                    ) : isPendingAdmin ? (
                      <span className="badge-yellow text-xs font-semibold py-1 px-3">
                        <Clock size={12} className="inline mr-1" />
                        Mentor Accepted • Awaiting Admin
                      </span>
                    ) : (
                      <span className="badge-black text-xs font-semibold py-1 px-3">
                        <Clock size={12} className="inline mr-1" />
                        Pending Mentor Review
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl space-y-1.5 text-xs bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                  <p className="text-black/80 dark:text-white/80">
                    <strong className="text-black dark:text-white">Goal:</strong> {allotment.careerGoal}
                  </p>
                  <p className="text-black/60 dark:text-white/60">
                    <strong className="text-black dark:text-white">Need:</strong> {allotment.problemStatement}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 size={13} /> {allotment.interactionSummary}
                  </span>

                  <Link
                    to="/dashboard/student/mentorship"
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  >
                    Open Mentorship Tracker <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            );
          })
        ) : !loading && (
          <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50 space-y-2">
            <p className="font-semibold text-black dark:text-white text-sm">No mentorship requests found</p>
            <p>You haven&apos;t submitted any mentorship requests yet. Explore mentors and submit a request to get matched.</p>
            <div className="pt-2">
              <Link to="/dashboard/student/discover" className="btn-primary py-2 px-4 text-xs font-bold inline-flex items-center gap-1.5">
                <Sparkles size={13} /> Discover Mentors
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
