import { useState, useEffect } from 'react';
import {
  CheckCircle2, XCircle, Clock, ShieldCheck,
  ChevronDown, ChevronUp, AlertCircle, Sparkles
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';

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
  isBackend?: boolean;
}

export default function AdminRequests() {
  const [requests, setRequests] = useState<ReallotmentRequest[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'approved_reallotted' | 'declined'>('pending_review');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState<{ [id: string]: string }>({});

  useEffect(() => {
    let isMounted = true;
    async function loadReallotments() {
      try {
        const res = await adminApi.getReallotmentRequests();
        if (Array.isArray(res) && isMounted) {
          const mapped: ReallotmentRequest[] = res.map((r: any) => {
            let status: ReallotmentRequest['status'] = 'pending_review';
            if (r.status === 'approved') status = 'approved_reallotted';
            else if (r.status === 'declined') status = 'declined';

            return {
              id: r.id,
              studentName: r.student?.display_name || 'Student Candidate',
              studentRoll: r.student?.email || r.student?.cohort || 'IITM BS',
              degree: r.student?.program || 'BS Data Science',
              cgpa: '8.8',
              currentMentorName: r.current_mentor?.display_name || 'Current Mentor',
              currentMentorCompany: r.current_mentor?.company || 'Industry Partner',
              currentMentorRole: r.current_mentor?.current_role || 'Mentor',
              allottedOn: 'Recent',
              reasonCategory: r.reason_category || 'Other',
              detailedReason: r.detailed_justification || 'No justification text provided.',
              status,
              submittedAt: r.created_at ? r.created_at.split('T')[0] : 'Recent',
              adminNotes: r.admin_notes,
              newMentorAllotted: r.status === 'approved' ? 'Assigned in Next Allotment Batch' : undefined,
              isBackend: true,
            };
          });
          setRequests(mapped);
          if (mapped.length > 0) {
            setExpandedId(mapped[0].id);
          }
        }
      } catch (err) {
        console.warn('Could not load reallotment requests from backend', err);
      }
    }
    loadReallotments();
    return () => {
      isMounted = false;
    };
  }, []);

  const pendingCount = requests.filter((r) => r.status === 'pending_review').length;
  const approvedCount = requests.filter((r) => r.status === 'approved_reallotted').length;

  async function handleApproveReallotment(id: string) {
    const note = adminNoteInput[id] || 'Approved by Program Administration. Triggered reallotment.';
    const target = requests.find((r) => r.id === id);

    if (target?.isBackend) {
      try {
        await adminApi.approveReallotment(id, note);
      } catch (err) {
        console.error('Failed to approve reallotment on backend', err);
      }
    }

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

  async function handleDeclineReallotment(id: string) {
    const note = adminNoteInput[id] || 'Mentorship coordinator facilitated dialogue with current mentor.';
    const target = requests.find((r) => r.id === id);

    if (target?.isBackend) {
      try {
        await adminApi.declineReallotment(id, note);
      } catch (err) {
        console.error('Failed to decline reallotment on backend', err);
      }
    }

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

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 font-mono text-xs">
          <span className="badge-yellow">
            {pendingCount} Pending
          </span>
          <span className="badge-emerald">
            {approvedCount} Reallotted
          </span>
        </div>
      </div>

      {/* ══ Filter Tabs ══ */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'pending_review' as const, label: 'Pending Review', count: pendingCount },
          { id: 'approved_reallotted' as const, label: 'Approved & Reallotted', count: approvedCount },
          { id: 'declined' as const, label: 'Declined', count: requests.filter((r) => r.status === 'declined').length },
          { id: 'all' as const, label: 'All Requests', count: requests.length },
        ].map(({ id, label, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2',
              filter === id
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10'
            )}
          >
            <span>{label}</span>
            <span className={cn('text-[10px] px-1.5 py-0.2 rounded-full font-mono', filter === id ? 'bg-white/20 text-white' : 'bg-black/10 dark:bg-white/10')}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {/* ══ Requests List ══ */}
      <div className="space-y-4">
        {filtered.map((req) => {
          const isExpanded = expandedId === req.id;
          const isPending = req.status === 'pending_review';

          return (
            <div key={req.id} className="card p-5 space-y-4 hover-lift">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-black dark:text-white text-base tracking-tight">{req.studentName}</h3>
                    <span className="text-xs text-black/50 dark:text-white/50 font-mono">({req.studentRoll})</span>
                    <span className="badge-black text-[10px]">{req.degree}</span>
                  </div>
                  <p className="text-xs text-black/60 dark:text-white/60">
                    Current Mentor: <strong className="text-black dark:text-white">{req.currentMentorName}</strong> ({req.currentMentorRole} at {req.currentMentorCompany})
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {req.status === 'approved_reallotted' && (
                    <span className="badge-emerald text-xs">
                      <CheckCircle2 size={12} className="inline mr-1" /> Approved & Reallotted
                    </span>
                  )}
                  {req.status === 'declined' && (
                    <span className="badge-black text-xs">
                      <XCircle size={12} className="inline mr-1" /> Declined
                    </span>
                  )}
                  {req.status === 'pending_review' && (
                    <span className="badge-yellow text-xs">
                      <Clock size={12} className="inline mr-1" /> Pending Review
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                    className="p-1 rounded-lg text-black/50 dark:text-white/50 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>

              {/* Reason Snippet */}
              <div className="p-3.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} className="text-yellow-600 dark:text-yellow-400 shrink-0" />
                  <span className="font-bold text-yellow-600 dark:text-yellow-400">Reason: {req.reasonCategory}</span>
                </div>
                <p className="text-black/80 dark:text-white/80 leading-relaxed italic">
                  &ldquo;{req.detailedReason}&rdquo;
                </p>
              </div>

              {/* Expanded Action Panel */}
              {isExpanded && (
                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-3 animate-fade-in text-xs">
                  {req.newMentorAllotted && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                      <Sparkles size={14} className="shrink-0" />
                      <span><strong>New Mentor Allotted:</strong> {req.newMentorAllotted}</span>
                    </div>
                  )}

                  {req.adminNotes && (
                    <p className="text-black/60 dark:text-white/60">
                      <strong>Admin Resolution Note:</strong> {req.adminNotes}
                    </p>
                  )}

                  {isPending && (
                    <div className="space-y-2 pt-1">
                      <label className="label">Admin Resolution Notes / Reallotment Justification</label>
                      <input
                        type="text"
                        placeholder="Add formal administrative reasoning for audit trail..."
                        value={adminNoteInput[req.id] || ''}
                        onChange={(e) => setAdminNoteInput({ ...adminNoteInput, [req.id]: e.target.value })}
                        className="input text-xs"
                      />

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApproveReallotment(req.id)}
                          className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 size={13} /> Approve & Trigger Reallotment
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineReallotment(req.id)}
                          className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle size={13} /> Decline Request
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-10 text-black/50 dark:text-white/50 text-xs">
            No reallotment requests matching this filter.
          </div>
        )}
      </div>
    </div>
  );
}
