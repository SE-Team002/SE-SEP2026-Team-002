import { useState } from 'react';
import {
  CheckCircle2, XCircle, Clock, ShieldCheck,
  ChevronDown, ChevronUp, AlertCircle, Sparkles
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface ReallotmentRequest {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  cgpa: string;
  currentMentorName: string;
  currentMentorCompany: string;
  currentMentorRole: string;
  allottedOn: string;
  reasonCategory: string;
  detailedReason: string;
  status: 'pending_review' | 'approved_reallotted' | 'declined';
  submittedAt: string;
  adminNotes?: string;
  newMentorAllotted?: string;
}

const mockReallotmentRequests: ReallotmentRequest[] = [
  {
    id: 'req-1',
    studentName: 'Vikram Joshi',
    studentRoll: '23F3001882',
    degree: 'BS Data Science',
    cgpa: '8.7',
    currentMentorName: 'Aditya Nair',
    currentMentorCompany: 'Amazon',
    currentMentorRole: 'SDE II',
    allottedOn: 'Oct 14, 2026',
    reasonCategory: 'Mentor unresponsive (>2 weeks)',
    detailedReason: 'Sent 3 meeting invites and two async check-in messages over the past 17 days. No response received. Milestone deadlines are approaching.',
    status: 'pending_review',
    submittedAt: 'Oct 31, 2026',
  },
  {
    id: 'req-2',
    studentName: 'Pooja Iyer',
    studentRoll: '23F2004112',
    degree: 'BS Electronic Systems',
    cgpa: '9.1',
    currentMentorName: 'Karthik S',
    currentMentorCompany: 'Texas Instruments',
    currentMentorRole: 'Embedded Engineer',
    allottedOn: 'Oct 10, 2026',
    reasonCategory: 'Career pathway pivot',
    detailedReason: 'Completed embedded diploma but have transitioned focus entirely to quantitative trading and financial modeling for placement season.',
    status: 'pending_review',
    submittedAt: 'Oct 30, 2026',
  },
  {
    id: 'req-3',
    studentName: 'Ananya Sharma',
    studentRoll: '22F3002306',
    degree: 'BS Data Science',
    cgpa: '8.9',
    currentMentorName: 'Rahul Verma',
    currentMentorCompany: 'Google',
    currentMentorRole: 'ML Engineer',
    allottedOn: 'Sep 25, 2026',
    reasonCategory: 'Guidance frequency insufficient',
    detailedReason: 'Mentor took extended medical leave. Requested reallotment to maintain biweekly mock interview schedule.',
    status: 'approved_reallotted',
    submittedAt: 'Oct 15, 2026',
    newMentorAllotted: 'Sneha Kulkarni (Microsoft, IITM Alum)',
    adminNotes: 'Confirmed mentor medical leave. Executed immediate autonomous blind reallotment.',
  },
];

export default function AdminRequests() {
  const [requests, setRequests] = useState<ReallotmentRequest[]>(mockReallotmentRequests);
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'approved_reallotted' | 'declined'>('pending_review');
  const [expandedId, setExpandedId] = useState<string | null>('req-1');
  const [adminNoteInput, setAdminNoteInput] = useState<{ [id: string]: string }>({});

  const pendingCount = requests.filter((r) => r.status === 'pending_review').length;
  const approvedCount = requests.filter((r) => r.status === 'approved_reallotted').length;

  function handleApproveReallotment(id: string) {
    const note = adminNoteInput[id] || 'Approved by Program Administration. Triggered blind reallotment.';
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'approved_reallotted',
              newMentorAllotted: 'Sneha Kulkarni (SWE II at Microsoft, IITM Alum)',
              adminNotes: note,
            }
          : r
      )
    );
  }

  function handleDeclineReallotment(id: string) {
    const note = adminNoteInput[id] || 'Mentorship coordinator facilitated dialogue with current mentor.';
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: 'declined', adminNotes: note }
          : r
      )
    );
  }

  const filtered = requests.filter((r) => (filter === 'all' ? true : r.status === filter));

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div>
        <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">
          Reallotment Requests Queue
        </h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Review student justifications for mentor change • Program Administration Oversight
        </p>
      </div>

      {/* ══ Strict Policy Callout ══ */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-yellow-400">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-yellow-400 text-black flex items-center justify-center font-bold shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3 className="font-bold text-black dark:text-white text-sm">
              Admin-Mediated Reallotment Invariant
            </h3>
            <p className="text-xs text-black/60 dark:text-white/60">
              Mentees cannot browse mentors or reallot independently. Reallotment requires admin approval citing specific reasons.
            </p>
          </div>
        </div>
      </div>

      {/* ══ Filter Tabs ══ */}
      <div className="card p-2 flex flex-wrap gap-1.5">
        {[
          { id: 'pending_review', label: 'Pending Review', count: pendingCount },
          { id: 'approved_reallotted', label: 'Approved & Reallotted', count: approvedCount },
          { id: 'declined', label: 'Declined / Preserved' },
          { id: 'all', label: 'All Requests', count: requests.length },
        ].map(({ id, label, count }) => (
          <button
            key={id}
            onClick={() => setFilter(id as any)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer',
              filter === id
                ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            )}
          >
            <span>{label}</span>
            {count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px] font-mono',
                  filter === id ? 'bg-white/25 text-white' : 'bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/70'
                )}
              >
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ══ Requests List ══ */}
      <div className="space-y-4">
        {filtered.map((req) => {
          const isExpanded = expandedId === req.id;
          const isPending = req.status === 'pending_review';

          return (
            <div key={req.id} className="card p-5 hover-lift space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-black dark:text-white text-base tracking-tight">{req.studentName}</span>
                    <span className="text-xs text-black/50 dark:text-white/50 font-mono font-semibold">({req.studentRoll})</span>
                    <span className="text-black/40 dark:text-white/40">•</span>
                    <span className="text-xs text-black/50 dark:text-white/50">{req.degree} (CGPA: {req.cgpa})</span>

                    {req.status === 'pending_review' && (
                      <span className="badge-yellow text-[10px] flex items-center gap-1 font-bold">
                        <Clock size={11} /> Pending Review
                      </span>
                    )}
                    {req.status === 'approved_reallotted' && (
                      <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                        <CheckCircle2 size={11} /> Approved & Blindly Reallotted
                      </span>
                    )}
                    {req.status === 'declined' && (
                      <span className="badge-black text-[10px] flex items-center gap-1 font-bold">
                        <XCircle size={11} /> Preserved
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-black/50 dark:text-white/50 pt-0.5">
                    <span className="font-medium">Current Allotted Mentor:</span>
                    <span className="text-black dark:text-white font-bold">{req.currentMentorName}</span>
                    <span>({req.currentMentorRole} at {req.currentMentorCompany})</span>
                    <span>•</span>
                    <span className="font-mono text-[11px]">Allotted {req.allottedOn}</span>
                  </div>
                </div>

                <button
                  onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 self-start sm:self-auto shrink-0"
                >
                  <span>{isExpanded ? 'Hide Details' : 'View Cited Reason'}</span>
                  {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>

              {/* Cited Reason Snippet */}
              <div className="p-3.5 rounded-2xl text-xs space-y-1 bg-black/5 dark:bg-white/5 border border-yellow-500/30">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-yellow-500 dark:text-yellow-400 flex items-center gap-1.5">
                    <AlertCircle size={13} className="text-yellow-500 dark:text-yellow-400" />
                    Cited Reason: {req.reasonCategory}
                  </span>
                  <span className="text-[11px] text-black/40 dark:text-white/40 font-mono">Submitted {req.submittedAt}</span>
                </div>
                <p className="text-black/80 dark:text-white/80 leading-relaxed italic pt-0.5">
                  &ldquo;{req.detailedReason}&rdquo;
                </p>
              </div>

              {/* Expanded Action Panel for Pending Requests */}
              {isExpanded && isPending && (
                <div className="p-4 rounded-2xl space-y-3 pt-3 bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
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
                      className="btn-primary text-xs py-2 px-4 flex items-center gap-2 font-bold shadow-xs cursor-pointer"
                    >
                      <Sparkles size={13} />
                      <span>Approve & Execute Blind Reallotment</span>
                    </button>
                    <button
                      onClick={() => handleDeclineReallotment(req.id)}
                      className="btn-secondary text-xs py-2 px-4 cursor-pointer"
                    >
                      Decline / Resolve with Current Mentor
                    </button>
                  </div>
                </div>
              )}

              {/* Resolution details for completed requests */}
              {req.status === 'approved_reallotted' && req.newMentorAllotted && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-950/20 border border-emerald-500/30 text-xs text-black dark:text-white space-y-0.5">
                  <p className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                    New Blind Allotment Activated:
                  </p>
                  <p className="text-black/90 dark:text-white/90 font-medium pl-5">{req.newMentorAllotted}</p>
                  {req.adminNotes && (
                    <p className="text-black/50 dark:text-white/50 text-[11px] pt-1 pl-5">Note: {req.adminNotes}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card p-8 text-center text-black/50 dark:text-white/50 text-sm">
            No reallotment requests matching the selected filter.
          </div>
        )}
      </div>
    </div>
  );
}