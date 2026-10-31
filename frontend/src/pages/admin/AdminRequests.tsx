import { useState } from 'react';
import {
  RefreshCw, CheckCircle2, XCircle, Clock, AlertCircle, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface ReallotmentRequest {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  cgpa: number;
  currentMentorName: string;
  currentMentorRole: string;
  currentMentorCompany: string;
  allottedOn: string;
  reasonCategory: string;
  detailedReason: string;
  submittedAt: string;
  status: 'pending_review' | 'approved_reallotted' | 'declined';
  newMentorAllotted?: string;
  adminNotes?: string;
}

const mockReallotmentRequests: ReallotmentRequest[] = [
  {
    id: 'req-1',
    studentName: 'Aman Sagar',
    studentRoll: '23F3001369',
    degree: 'BS Data Science, Level 3',
    cgpa: 8.7,
    currentMentorName: 'Rahul Verma',
    currentMentorRole: 'ML Engineer',
    currentMentorCompany: 'Google',
    allottedOn: '2026-10-15',
    reasonCategory: 'Mentor Absent / Non-Responsive (> 2 weeks)',
    detailedReason:
      'I have reached out twice over the past 16 days to schedule our planned production ML architecture review, but have received no response due to intense project releases at Google. As graduation approaches, I urgently need ongoing guidance on my portfolio.',
    submittedAt: '2026-10-31',
    status: 'pending_review',
  },
  {
    id: 'req-2',
    studentName: 'Meena Rajan',
    studentRoll: '23F1001500',
    degree: 'BS Data Science, Level 2',
    cgpa: 8.2,
    currentMentorName: 'Priya Nair',
    currentMentorRole: 'Product Manager',
    currentMentorCompany: 'Swiggy',
    allottedOn: '2026-10-20',
    reasonCategory: 'Career Pathway Pivot',
    detailedReason:
      'I recently switched my diploma electives to Distributed Systems and Core Systems Programming rather than Product Management. Requesting blind reallotment to an engineering mentor specialized in backend systems.',
    submittedAt: '2026-10-30',
    status: 'pending_review',
  },
  {
    id: 'req-3',
    studentName: 'Vijay Kumar',
    studentRoll: '22F2000900',
    degree: 'BS Data Science, Level 3',
    cgpa: 7.5,
    currentMentorName: 'Dr. Anand Rajan',
    currentMentorRole: 'Staff Research Scientist',
    currentMentorCompany: 'Adobe Research',
    allottedOn: '2026-10-01',
    reasonCategory: 'Infrequent Guidance / Research Sabbatical',
    detailedReason:
      'Prior mentor took an academic research sabbatical. Request approved and system executed autonomous blind reallotment.',
    submittedAt: '2026-10-12',
    status: 'approved_reallotted',
    newMentorAllotted: 'Kiran Sharma (Quant Analyst at Goldman Sachs)',
    adminNotes: 'Confirmed mentor availability constraints. Reallotted via system algorithm.',
  },
  {
    id: 'req-4',
    studentName: 'Pooja Hegde',
    studentRoll: '23F2000850',
    degree: 'BS Data Science, Level 2',
    cgpa: 8.9,
    currentMentorName: 'Sneha Kulkarni',
    currentMentorRole: 'SWE II',
    currentMentorCompany: 'Microsoft',
    allottedOn: '2026-09-15',
    reasonCategory: 'Scheduling Incompatibility',
    detailedReason:
      'Student requested alternate meeting slots. Mentor confirmed rescheduling directly with student. Request resolved without reallotment.',
    submittedAt: '2026-10-05',
    status: 'declined',
    adminNotes: 'Connected with both parties; meeting frequency restored biweekly.',
  },
];

export default function AdminRequests() {
  const [requests, setRequests] = useState<ReallotmentRequest[]>(mockReallotmentRequests);
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'approved_reallotted' | 'declined'>('pending_review');
  const [expandedId, setExpandedId] = useState<string | null>('req-1');
  const [adminNoteInput, setAdminNoteInput] = useState<Record<string, string>>({});

  function handleApproveReallotment(id: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'approved_reallotted',
              newMentorAllotted: 'Sneha Kulkarni (SWE II at Microsoft • Auto-Assigned Blindly)',
              adminNotes: adminNoteInput[id] || 'Reallotment approved. System executed autonomous blind allotment to next active mentor with capacity.',
            }
          : r
      )
    );
  }

  function handleDeclineReallotment(id: string) {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'declined',
              adminNotes: adminNoteInput[id] || 'Request reviewed. Existing mentor agreed to resume scheduled cadence.',
            }
          : r
      )
    );
  }

  const filtered = requests.filter((r) => filter === 'all' || r.status === filter);

  const pendingCount = requests.filter((r) => r.status === 'pending_review').length;
  const approvedCount = requests.filter((r) => r.status === 'approved_reallotted').length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black">Reallotment Requests</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Student requests for a change of mentor
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge bg-zinc-100 border border-zinc-300 text-black text-xs font-bold py-1 px-3">
            {pendingCount} Pending Review
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="card p-2 flex flex-wrap gap-1.5 bg-white border border-zinc-200">
        {[
          { id: 'pending_review', label: 'Pending Review', count: pendingCount },
          { id: 'approved_reallotted', label: 'Approved & Reallotted', count: approvedCount },
          { id: 'declined', label: 'Declined / Resolved' },
          { id: 'all', label: 'All Requests', count: requests.length },
        ].map(({ id, label, count }) => (
          <button
            key={id}
            onClick={() => setFilter(id as any)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-bold transition flex items-center gap-1.5',
              filter === id
                ? 'bg-black text-white shadow-sm'
                : 'text-zinc-600 hover:text-black hover:bg-zinc-100'
            )}
          >
            <span>{label}</span>
            {count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px]',
                  filter === id ? 'bg-zinc-800 text-white' : 'bg-zinc-200 text-zinc-700'
                )}
              >
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Requests List */}
      <div className="space-y-4">
        {filtered.map((req) => {
          const isExpanded = expandedId === req.id;
          const isPending = req.status === 'pending_review';

          return (
            <div key={req.id} className="card p-5 hover-lift space-y-3 bg-white border border-zinc-200">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-black text-base">{req.studentName}</span>
                    <span className="text-xs text-zinc-500 font-mono font-semibold">({req.studentRoll})</span>
                    <span className="text-zinc-300">•</span>
                    <span className="text-xs text-zinc-600">{req.degree} (CGPA: {req.cgpa})</span>

                    {req.status === 'pending_review' && (
                      <span className="badge bg-zinc-100 border border-zinc-300 text-black text-[10px] flex items-center gap-1 font-bold">
                        <Clock size={11} /> Pending Administrative Review
                      </span>
                    )}
                    {req.status === 'approved_reallotted' && (
                      <span className="badge bg-black text-white text-[10px] flex items-center gap-1 font-bold">
                        <CheckCircle2 size={11} /> Approved & Blindly Reallotted
                      </span>
                    )}
                    {req.status === 'declined' && (
                      <span className="badge bg-zinc-100 border border-zinc-300 text-zinc-600 text-[10px] flex items-center gap-1 font-bold">
                        <XCircle size={11} /> Resolved / Existing Preserved
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-600 pt-0.5">
                    <span className="text-zinc-500 font-semibold">Current Allotted Mentor:</span>
                    <span className="text-black font-bold">{req.currentMentorName}</span>
                    <span>({req.currentMentorRole} at {req.currentMentorCompany})</span>
                    <span>•</span>
                    <span className="text-zinc-500">Allotted on {req.allottedOn}</span>
                  </div>
                </div>

                <button
                  onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1 self-start sm:self-auto shrink-0"
                >
                  {isExpanded ? 'Hide Details' : 'View Cited Reason'}
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              {/* Cited Reason Snippet */}
              <div className="p-3 rounded-2xl text-xs space-y-1 bg-zinc-50 border border-zinc-200">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-black flex items-center gap-1">
                    <AlertCircle size={13} /> Cited Reason Category: {req.reasonCategory}
                  </span>
                  <span className="text-[11px] text-zinc-400">Submitted {req.submittedAt}</span>
                </div>
                <p className="text-zinc-700 leading-relaxed italic">
                  &ldquo;{req.detailedReason}&rdquo;
                </p>
              </div>

              {/* Expanded Action Panel for Pending Requests */}
              {isExpanded && isPending && (
                <div className="p-4 rounded-2xl space-y-3 pt-3 bg-zinc-50 border border-zinc-300">
                  <label className="label">Administrative Notes & Resolution</label>
                  <input
                    type="text"
                    value={adminNoteInput[req.id] || ''}
                    onChange={(e) => setAdminNoteInput({ ...adminNoteInput, [req.id]: e.target.value })}
                    placeholder="Add official notes for this reallotment decision…"
                    className="input text-xs"
                  />

                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => handleApproveReallotment(req.id)}
                      className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 font-bold"
                    >
                      <Sparkles size={13} /> Approve & Execute Autonomous Blind Reallotment
                    </button>
                    <button
                      onClick={() => handleDeclineReallotment(req.id)}
                      className="btn-secondary text-xs py-2 px-4"
                    >
                      Decline / Resolve with Current Mentor
                    </button>
                  </div>
                </div>
              )}

              {/* Resolution details for completed requests */}
              {req.status === 'approved_reallotted' && req.newMentorAllotted && (
                <div className="p-3 rounded-2xl bg-zinc-100 border border-zinc-300 text-xs text-black space-y-0.5">
                  <p className="font-bold text-black flex items-center gap-1">
                    <CheckCircle2 size={13} /> New Blind Allotment Activated:
                  </p>
                  <p>{req.newMentorAllotted}</p>
                  {req.adminNotes && (
                    <p className="text-zinc-600 text-[11px] pt-1">Note: {req.adminNotes}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card p-8 text-center text-zinc-500 text-sm bg-white border border-zinc-200">
            No reallotment requests matching the selected filter.
          </div>
        )}
      </div>
    </div>
  );
}
