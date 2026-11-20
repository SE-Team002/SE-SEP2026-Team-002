import { useState, useEffect } from 'react';
import {
  CheckCircle2, Search, Sparkles, Download, Clock
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';

interface AllotmentRecord {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  cgpa: number;
  mentorName: string;
  mentorRole: string;
  mentorCompany: string;
  mentorCategory?: 'bs_alumni';
  careerGoal: string;
  allotmentType: 'skill_match' | 'default_allotment';
  matchScore: number;
  matchedSkills: string[];
  interactionStatus: 'interacted_multiple' | 'interacted_once' | 'awaiting_first_meeting';
  meetingsCount: number;
  lastInteractionDate: string;
  reallotmentReason?: string;
  allottedOn: string;
}

type FilterCategory = 'all' | 'interacted' | 'awaiting' | 'skill_match' | 'default_allotment' | 'reallotted';

export default function AdminConnections() {
  const [allotments, setAllotments] = useState<AllotmentRecord[]>([]);
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let isMounted = true;
    async function loadBackendConnections() {
      try {
        const res = await adminApi.getConnections();
        if (Array.isArray(res) && isMounted) {
          const mapped: AllotmentRecord[] = res.map((item: any) => {
            const st = item.student || {};
            const m = item.mentor || {};
            const rel = item.relationship || {};
            const summary = item.session_summary || {};
            const completed = summary.completed || 0;

            let interactionStatus: AllotmentRecord['interactionStatus'] = 'awaiting_first_meeting';
            if (completed > 1) interactionStatus = 'interacted_multiple';
            else if (completed === 1) interactionStatus = 'interacted_once';

            return {
              id: rel.id || 'alt-backend',
              studentName: st.display_name || 'Student Candidate',
              studentRoll: st.email || st.cohort || 'IITM BS',
              degree: st.program ? `${st.program}${st.academic_level ? ' (' + st.academic_level + ')' : ''}` : 'BS Data Science',
              cgpa: 8.8,
              mentorName: m.display_name || 'Mentor',
              mentorRole: m.current_role || 'Staff Engineer',
              mentorCompany: m.company || 'Tech Partner',
              mentorCategory: 'bs_alumni',
              careerGoal: st.career_interests?.join(', ') || 'Technical Career Progression',
              allotmentType: 'skill_match',
              matchScore: 95,
              matchedSkills: st.skills?.length ? st.skills : ['Python', 'DSA', 'System Design'],
              interactionStatus,
              meetingsCount: completed,
              lastInteractionDate: item.last_session_at ? item.last_session_at.split('T')[0] : 'Recent',
              allottedOn: rel.started_at ? rel.started_at.split('T')[0] : '2026-10-15',
            };
          });
          setAllotments(mapped);
        }
      } catch (err) {
        console.warn('Could not load connections from backend', err);
      }
    }
    loadBackendConnections();
    return () => {
      isMounted = false;
    };
  }, []);

  const filtered = allotments.filter((item) => {
    const matchesSearch =
      item.studentName.toLowerCase().includes(search.toLowerCase()) ||
      item.studentRoll.toLowerCase().includes(search.toLowerCase()) ||
      item.mentorName.toLowerCase().includes(search.toLowerCase()) ||
      item.mentorCompany.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;

    if (filter === 'interacted') {
      return item.interactionStatus !== 'awaiting_first_meeting';
    }
    if (filter === 'awaiting') {
      return item.interactionStatus === 'awaiting_first_meeting';
    }
    if (filter === 'skill_match') {
      return item.allotmentType === 'skill_match';
    }
    if (filter === 'default_allotment') {
      return item.allotmentType === 'default_allotment';
    }
    if (filter === 'reallotted') {
      return Boolean(item.reallotmentReason);
    }
    return true;
  });

  function exportCSV() {
    const headers = ['Student Name', 'Roll Number', 'Degree', 'Mentor Name', 'Mentor Company', 'Matched Skills', 'Meetings Count', 'Status'];
    const rows = filtered.map((r) => [
      `"${r.studentName}"`,
      `"${r.studentRoll}"`,
      `"${r.degree}"`,
      `"${r.mentorName}"`,
      `"${r.mentorCompany}"`,
      `"${r.matchedSkills.join(', ')}"`,
      r.meetingsCount,
      `"${r.interactionStatus}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'mentorlink_active_connections.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">
            Connection & Allotment Roster
          </h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Active 1-to-1 pairings • Track verification and mutual session milestones
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={exportCSV}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={13} />
            <span>Export Roster CSV</span>
          </button>
        </div>
      </div>

      {/* ══ Filters & Search ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all' as const, label: 'All Allotments' },
            { id: 'interacted' as const, label: 'Active Meetings' },
            { id: 'awaiting' as const, label: 'Awaiting 1st Sync' },
            { id: 'skill_match' as const, label: 'Skill Match' },
            { id: 'reallotted' as const, label: 'Reallotted' },
          ].map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
                filter === id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={13} className="absolute left-3 top-2.5 text-black/40 dark:text-white/40" />
          <input
            type="text"
            placeholder="Search student, mentor, company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-8 py-1.5 text-xs w-full"
          />
        </div>
      </div>

      {/* ══ Allotment Table ══ */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                {['Student', 'Allotted Mentor', 'Matched Skills', 'Interaction Status', 'Sessions', 'Allotted On'].map((h) => (
                  <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors align-top">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-black dark:text-white">{item.studentName}</p>
                    <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">{item.studentRoll}</p>
                    <p className="text-[10px] text-black/50 dark:text-white/50">{item.degree}</p>
                  </td>

                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-black dark:text-white">{item.mentorName}</p>
                    <p className="text-[10px] text-black/50 dark:text-white/50">{item.mentorRole} &bull; {item.mentorCompany}</p>
                    <span className="badge-emerald text-[9px] mt-0.5 inline-block">IITM BS Alum</span>
                  </td>

                  <td className="px-5 py-3.5 max-w-[200px]">
                    <div className="flex flex-wrap gap-1">
                      {item.matchedSkills.slice(0, 3).map((sk) => (
                        <span key={sk} className="badge-emerald text-[9px] px-1.5 py-0.2">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    {item.interactionStatus === 'interacted_multiple' && (
                      <span className="badge-emerald text-[10px] flex items-center gap-1 font-semibold">
                        <CheckCircle2 size={11} /> Verified Interactions
                      </span>
                    )}
                    {item.interactionStatus === 'interacted_once' && (
                      <span className="badge-yellow text-[10px] flex items-center gap-1 font-semibold">
                        <Clock size={11} /> 1 Session Conducted
                      </span>
                    )}
                    {item.interactionStatus === 'awaiting_first_meeting' && (
                      <span className="badge-black text-[10px] flex items-center gap-1 font-semibold">
                        <Clock size={11} /> Awaiting 1st Sync
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-3.5 font-mono text-xs font-bold">
                    {item.meetingsCount}
                  </td>

                  <td className="px-5 py-3.5 text-black/50 dark:text-white/50 font-mono text-[11px]">
                    {item.allottedOn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <p className="px-5 py-8 text-center text-xs text-black/50 dark:text-white/50">No connections match your filters.</p>
        )}
      </div>
    </div>
  );
}
