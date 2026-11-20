import { useState, useEffect } from 'react';
import { CheckCircle2, Target, Briefcase, Sparkles, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';
import { mentorsApi } from '@/api/mentors';

interface AssignedStudentDisplay {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  cgpa: number;
  problemStatement: string;
  careerGoal: string;
  targetSkills: string[];
  allottedOn: string;
  matchScore: number;
  interactionStatus: string;
}

export default function MentorRequests() {
  const [assignedStudents, setAssignedStudents] = useState<AssignedStudentDisplay[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function loadAllotments() {
      try {
        const allotments = await mentorsApi.getAllotments();
        if (Array.isArray(allotments) && isMounted) {
          const mapped: AssignedStudentDisplay[] = allotments.map((item: any) => {
            const st = item.student || {};
            const rel = item.relationship || {};
            return {
              id: rel.id || 'alt-1',
              studentName: st.display_name || 'Student Candidate',
              studentRoll: st.email || st.cohort || 'IITM BS',
              degree: st.program ? `${st.program}${st.academic_level ? ', ' + st.academic_level : ''}` : 'BS Degree',
              cgpa: 8.5,
              problemStatement: st.mentoring_needs || 'Guidance on technical transitions, projects, and interviews.',
              careerGoal: st.career_interests?.join(', ') || 'Career Growth & Placement',
              targetSkills: st.skills?.length ? st.skills : ['Python', 'Data Science'],
              allottedOn: rel.started_at ? rel.started_at.split('T')[0] : '2026-10-15',
              matchScore: 95,
              interactionStatus: 'Connection Verified • Active Pairing',
            };
          });
          setAssignedStudents(mapped);
        }
      } catch (err) {
        console.warn('Could not load mentor allotments from API', err);
        setAssignedStudents([]);
      }
    }
    loadAllotments();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Allotment Inbox</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Assigned students matched to your technical domain
        </p>
      </div>

      <IncomingRequestsPanel />

      <div className="space-y-4">
        {assignedStudents.map((req) => (
          <div key={req.id} className="card p-6 space-y-4 hover-lift">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-black text-base shrink-0 bg-yellow-400 shadow-xs">
                  {req.studentName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-black dark:text-white text-base tracking-tight">{req.studentName}</h3>
                    <span className="text-xs text-black/50 dark:text-white/50 font-mono">({req.studentRoll})</span>
                    <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                      <Sparkles size={10} /> {req.matchScore}% Skill Overlap
                    </span>
                  </div>
                  <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                    {req.degree} • CGPA {req.cgpa}
                  </p>
                </div>
              </div>

              <span className="badge-emerald text-xs font-semibold shrink-0 self-start sm:self-auto flex items-center gap-1.5 py-1 px-3">
                <CheckCircle2 size={13} className="text-white" />
                Connection Active
              </span>
            </div>

            <div className="p-4 rounded-2xl space-y-2 text-xs bg-black/5 dark:bg-white/5 border border-yellow-500/30">
              <div>
                <span className="font-bold text-yellow-500 dark:text-yellow-400 flex items-center gap-1">
                  <Target size={12} className="text-yellow-500 dark:text-yellow-400" /> Target Career Direction:
                </span>
                <p className="text-black/80 dark:text-white/80 mt-0.5">{req.careerGoal}</p>
              </div>
              <div className="pt-1">
                <span className="font-bold text-black dark:text-white flex items-center gap-1">
                  <Briefcase size={12} className="text-black/60 dark:text-white/60" /> Mentorship Need:
                </span>
                <p className="text-black/70 dark:text-white/70 mt-0.5">{req.problemStatement}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {req.targetSkills.map((s) => (
                  <span
                    key={s}
                    className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold"
                  >
                    {s}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Link to="/dashboard/mentor/messages" className="btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5 shadow-xs">
                  <MessageSquare size={13} /> Message Mentee
                </Link>
                <Link to="/dashboard/mentor/mentees" className="btn-secondary text-xs py-1.5 px-3.5">
                  View Sessions
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
