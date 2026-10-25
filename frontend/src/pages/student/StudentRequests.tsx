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
  {
    id: 'req-2',
    mentorName: 'Priya Nair',
    mentorRole: 'Product Manager at Swiggy',
    problemStatement: 'Career pivot exploration from software engineering to product management.',
    careerGoal: 'Associate Product Manager',
    status: 'completed_initial_interaction',
    allotmentType: 'Default Allotment (Available Capacity)',
    matchScore: 84,
    allottedDate: 'Aug 20, 2026',
    interactionSummary: 'Completed 6-week foundational advisory cohort',
  },
];

export default function StudentRequests() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 bg-white text-black">
      <div>
        <div className="flex items-center gap-2">
          <span className="badge bg-black text-white text-[10px] font-bold">Allotment History</span>
          <span className="text-xs text-zinc-500 font-semibold">• Automated Matching</span>
        </div>
        <h1 className="text-2xl font-extrabold text-black mt-1">My Mentorship Allotments</h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Mentor assignments are generated automatically by the platform with direct skill-match priority.
        </p>
      </div>

      {/* Auto-Allotment Info Card */}
      <div className="p-4 rounded-3xl flex items-center justify-between gap-4 bg-zinc-50 border border-zinc-200">
        <div className="flex items-center gap-3">
          <Sparkles size={18} className="text-black shrink-0" />
          <p className="text-xs text-zinc-700">
            <strong className="text-black">System Match Protocol:</strong> Once you select or request a mentor, the matching engine instantly pairs you without waiting for administrator review.
          </p>
        </div>
        <Link to="/student/discover" className="btn-primary text-xs py-1.5 px-3 shrink-0">
          Find Another Mentor
        </Link>
      </div>

      <div className="space-y-4">
        {mockAllotments.map((allotment) => (
          <div key={allotment.id} className="card p-5 hover-lift space-y-4 bg-white border border-zinc-200">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-black text-base">{allotment.mentorName}</h3>
                  <span className="text-xs text-zinc-600">({allotment.mentorRole})</span>
                  <span className="badge bg-zinc-100 text-zinc-800 border-zinc-300 text-[10px] flex items-center gap-1 font-bold">
                    <Sparkles size={10} className="text-black" /> {allotment.allotmentType}
                  </span>
                </div>
                <p className="text-xs text-zinc-500">Allotted on {allotment.allottedDate}</p>
              </div>

              <div className="shrink-0">
                <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold bg-zinc-100 border border-zinc-300 text-black">
                  <CheckCircle2 size={12} className="text-black" />
                  Connection Verified & Active
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl space-y-1.5 text-xs bg-zinc-50 border border-zinc-200">
              <p className="text-zinc-700">
                <strong className="text-black">Goal:</strong> {allotment.careerGoal}
              </p>
              <p className="text-zinc-600">
                <strong className="text-black">Problem Statement:</strong> {allotment.problemStatement}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-zinc-700 font-semibold flex items-center gap-1">
                <CheckCircle2 size={13} className="text-black" /> {allotment.interactionSummary}
              </span>

              <Link
                to="/student/mentorship"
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
