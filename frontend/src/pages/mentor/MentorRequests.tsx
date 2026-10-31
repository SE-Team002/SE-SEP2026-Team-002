import { CheckCircle2, Target, Briefcase, Sparkles, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

const mockAssignedStudents = [
  {
    id: 'alt-1',
    studentName: 'Aman Sagar',
    studentRoll: '23F3001369',
    degree: 'BS Data Science, Level 3',
    cgpa: 8.7,
    problemStatement: 'Transitioning from DS coursework into an ML Engineering role; need guidance on building production-grade ML projects and cracking FAANG technical rounds.',
    careerGoal: 'ML Engineer at a top product company',
    targetSkills: ['Machine Learning', 'System Design', 'Python', 'TensorFlow'],
    allottedOn: '2026-10-15',
    matchScore: 96,
    interactionStatus: 'Connection Verified • Active Interactions Ongoing',
  },
];

export default function MentorRequests() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 bg-white text-black">
      <div>
        <h1 className="text-2xl font-extrabold text-black">Allotment Inbox</h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Assigned students matched to your specializations
        </p>
      </div>

      <div className="space-y-4">
        {mockAssignedStudents.map((req) => (
          <div key={req.id} className="card p-6 space-y-4 hover-lift bg-white border border-zinc-200">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-white text-base shrink-0 bg-black shadow-sm">
                  {req.studentName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-extrabold text-black text-base">{req.studentName}</h3>
                    <span className="text-xs text-zinc-500 font-mono">({req.studentRoll})</span>
                    <span className="badge bg-black text-white text-[10px] flex items-center gap-1 font-bold">
                      <Sparkles size={10} /> {req.matchScore}% Skill Overlap
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {req.degree} • CGPA {req.cgpa}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shrink-0 self-start sm:self-auto bg-zinc-100 border border-zinc-300 text-black">
                <CheckCircle2 size={12} className="text-black" />
                Connection Active
              </span>
            </div>

            <div className="p-4 rounded-2xl space-y-2 text-xs bg-zinc-50 border border-zinc-200">
              <div>
                <span className="font-bold text-black flex items-center gap-1">
                  <Target size={12} /> Target Career Direction:
                </span>
                <p className="text-zinc-700 mt-0.5">{req.careerGoal}</p>
              </div>
              <div className="pt-1">
                <span className="font-bold text-black flex items-center gap-1">
                  <Briefcase size={12} /> Specific Mentorship Need:
                </span>
                <p className="text-zinc-600 mt-0.5">{req.problemStatement}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {req.targetSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-800"
                  >
                    {s}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Link to="/mentor/messages" className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1">
                  <MessageSquare size={13} /> Message Mentee
                </Link>
                <Link to="/mentor/mentees" className="btn-secondary text-xs py-1.5 px-3">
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
