import { CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const mockAllotments = [
  {
    id: 'req-1',
    mentorName: 'Rahul Verma',
    mentorRole: 'ML Engineer at Google',
    problemStatement: 'Transition from DS coursework into an ML Engineering role, guidance on building production projects and cracking interviews.',
    careerGoal: 'ML Engineer at a top product company',
    status: 'connected_active',
    allotmentType: 'Skill Overlap (ML, Python, TensorFlow)',
    matchScore: 96,
    allottedDate: 'Oct 15, 2026',
    interactionSummary: 'Connection Successful • 4 Sessions Verified & Conducted',
  },
];

export default function StudentRequests() {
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

      <div className="p-4 rounded-2xl flex items-center justify-between gap-4 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
        <div className="flex items-center gap-3">
          <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <p className="text-xs text-black/70 dark:text-white/70">
            <strong className="text-black dark:text-white">Active Pairing:</strong> You are actively paired with Rahul Verma. To change mentors, submit a formal reallotment request citing reasons.
          </p>
        </div>
        <Link to="/dashboard/student/mentorship" className="btn-primary text-xs py-1.5 px-3 shrink-0">
          Open Mentorship
        </Link>
      </div>

      <div className="space-y-4">
        {mockAllotments.map((allotment) => (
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
                <span className="badge-emerald text-xs font-semibold py-1 px-3">
                  <CheckCircle2 size={12} className="inline mr-1" />
                  Connection Verified & Active
                </span>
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
        ))}
      </div>
    </div>
  );
}