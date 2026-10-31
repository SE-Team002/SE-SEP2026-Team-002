import { useState } from 'react';
import {
  CheckCircle2, Search, Sparkles, Download
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface AllotmentRecord {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  cgpa: number;
  mentorName: string;
  mentorRole: string;
  mentorCompany: string;
  mentorCategory?: 'bs_alumni' | 'btech_alumni' | 'ms_alumni' | 'iic_csr_sponsor';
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

const mockAllotments: AllotmentRecord[] = [
  {
    id: 'alt-1',
    studentName: 'Aman Sagar',
    studentRoll: '23F3001369',
    degree: 'BS Data Science, Level 3',
    cgpa: 8.7,
    mentorName: 'Rahul Verma',
    mentorRole: 'ML Engineer',
    mentorCompany: 'Google',
    mentorCategory: 'bs_alumni',
    careerGoal: 'ML Engineer at a top product company',
    allotmentType: 'skill_match',
    matchScore: 96,
    matchedSkills: ['Machine Learning', 'Python', 'TensorFlow', 'Data Engineering'],
    interactionStatus: 'interacted_multiple',
    meetingsCount: 4,
    lastInteractionDate: '2026-10-30',
    allottedOn: '2026-10-15',
  },
  {
    id: 'alt-2',
    studentName: 'Priya Singh',
    studentRoll: '23F2001200',
    degree: 'BS Data Science, Level 3',
    cgpa: 9.1,
    mentorName: 'Sneha Kulkarni',
    mentorRole: 'SWE II',
    mentorCompany: 'Microsoft',
    mentorCategory: 'btech_alumni',
    careerGoal: 'Software Engineer specializing in Distributed Systems',
    allotmentType: 'skill_match',
    matchScore: 91,
    matchedSkills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
    interactionStatus: 'interacted_multiple',
    meetingsCount: 2,
    lastInteractionDate: '2026-10-29',
    allottedOn: '2026-10-18',
  },
  {
    id: 'alt-3',
    studentName: 'Rohan Das',
    studentRoll: '22F3000111',
    degree: 'BS Data Science, Level 3',
    cgpa: 7.9,
    mentorName: 'Arjun Mehta',
    mentorRole: 'Data Scientist',
    mentorCompany: 'PhonePe',
    mentorCategory: 'bs_alumni',
    careerGoal: 'Data Engineer / MLE at a high-growth startup',
    allotmentType: 'default_allotment',
    matchScore: 74,
    matchedSkills: ['SQL', 'Python'],
    interactionStatus: 'interacted_once',
    meetingsCount: 1,
    lastInteractionDate: '2026-10-28',
    allottedOn: '2026-10-20',
  },
  {
    id: 'alt-4',
    studentName: 'Meena Rajan',
    studentRoll: '23F1001500',
    degree: 'BS Data Science, Level 2',
    cgpa: 8.2,
    mentorName: 'Priya Nair',
    mentorRole: 'Product Manager',
    mentorCompany: 'Swiggy',
    mentorCategory: 'bs_alumni',
    careerGoal: 'Transition from coding to Associate Product Manager',
    allotmentType: 'skill_match',
    matchScore: 89,
    matchedSkills: ['Product Strategy', 'Agile', 'Data Analysis'],
    interactionStatus: 'awaiting_first_meeting',
    meetingsCount: 0,
    lastInteractionDate: 'Allotted recently (First meeting scheduled)',
    allottedOn: '2026-10-29',
  },
  {
    id: 'alt-5',
    studentName: 'Vijay Kumar',
    studentRoll: '22F2000900',
    degree: 'BS Data Science, Level 3',
    cgpa: 7.5,
    mentorName: 'Kiran Sharma',
    mentorRole: 'Quant Analyst',
    mentorCompany: 'Goldman Sachs',
    mentorCategory: 'bs_alumni',
    careerGoal: 'Quantitative Financial Analyst',
    allotmentType: 'default_allotment',
    matchScore: 68,
    matchedSkills: ['Statistics', 'Python'],
    interactionStatus: 'interacted_multiple',
    meetingsCount: 3,
    lastInteractionDate: '2026-10-27',
    reallotmentReason: 'Auto-Reallotted: Prior mentor on leave / infrequent guidance',
    allottedOn: '2026-10-12',
  },
  {
    id: 'alt-6',
    studentName: 'Vivek Sharma',
    studentRoll: '22F3002306',
    degree: 'BS Data Science, Level 3',
    cgpa: 8.5,
    mentorName: 'Vikram Seth',
    mentorRole: 'VP Technical Lead',
    mentorCompany: 'TCS Innovation Labs',
    mentorCategory: 'iic_csr_sponsor',
    careerGoal: 'Enterprise Cloud Architecture & Distributed Systems',
    allotmentType: 'skill_match',
    matchScore: 84,
    matchedSkills: ['Cloud Architecture', 'Enterprise Solutions'],
    interactionStatus: 'interacted_multiple',
    meetingsCount: 3,
    lastInteractionDate: '2026-10-29',
    allottedOn: '2026-10-10',
  },
];

type FilterCategory = 'all' | 'interacted' | 'awaiting' | 'skill_match' | 'default_allotment' | 'reallotted';

export default function AdminConnections() {
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [search, setSearch] = useState('');

  const filtered = mockAllotments.filter((item) => {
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

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge bg-black text-white text-[10px] font-bold">Automated System Allotment</span>
            <span className="text-xs text-zinc-500 font-semibold">• No Manual Approval Needed</span>
          </div>
          <h1 className="text-2xl font-extrabold text-black mt-1">Connections & Allotment Tracker</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Real-time oversight tracking automated matches, algorithm allotment basis, and verified mentor-mentee interactions.
          </p>
        </div>

        <button className="btn-secondary text-sm px-4 py-2 flex items-center gap-2 self-start sm:self-auto shrink-0">
          <Download size={15} /> Export Allotment Roster
        </button>
      </div>

      {/* Search & Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-center justify-between bg-white border border-zinc-200">
        <div className="relative flex-1 w-full md:w-auto">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student, roll number, mentor, or company…"
            className="input pl-10 text-xs sm:text-sm"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap self-start md:self-auto">
          {[
            { id: 'all', label: 'All Allotments' },
            { id: 'interacted', label: 'Connected & Interacted' },
            { id: 'awaiting', label: 'Awaiting 1st Meeting' },
            { id: 'skill_match', label: 'Skill Match' },
            { id: 'default_allotment', label: 'Default Allotted' },
            { id: 'reallotted', label: 'Reallotted' },
          ].map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setFilter(id as FilterCategory)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200',
                filter === id
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-zinc-50 border border-zinc-200 text-zinc-700 hover:text-black hover:bg-zinc-100'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* List of Allotment Records */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const isInteracted = item.interactionStatus !== 'awaiting_first_meeting';
          return (
            <div key={item.id} className="card p-5 hover-lift bg-white border border-zinc-200">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  {/* Pair Header */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-black text-base">{item.studentName}</span>
                    <span className="text-xs text-zinc-500 font-mono">({item.studentRoll})</span>
                    <span className="text-zinc-400 font-bold px-1">⟷</span>
                    <span className="font-extrabold text-black text-base">{item.mentorName}</span>
                    <span className="text-xs text-zinc-600">
                      ({item.mentorRole} at {item.mentorCompany})
                    </span>
                    {item.mentorCategory === 'bs_alumni' && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-zinc-100 text-zinc-900 border border-zinc-300">
                        BS Alum
                      </span>
                    )}
                    {item.mentorCategory === 'btech_alumni' && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-zinc-100 text-zinc-900 border border-zinc-300">
                        IITM B.Tech
                      </span>
                    )}
                    {item.mentorCategory === 'iic_csr_sponsor' && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold bg-zinc-100 text-zinc-900 border border-zinc-300">
                        CSR Sponsor
                      </span>
                    )}
                  </div>

                  {/* Goal */}
                  <p className="text-xs text-zinc-600">
                    <strong className="text-black">Mentorship Objective:</strong> {item.careerGoal}
                  </p>

                  {/* Allotment & Match Details */}
                  <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                    <span className="text-zinc-500 font-semibold">Match Basis:</span>
                    {item.allotmentType === 'skill_match' ? (
                      <span className="badge bg-black text-white flex items-center gap-1 font-bold">
                        <Sparkles size={11} /> Skill-Matched ({item.matchScore}% overlap)
                      </span>
                    ) : (
                      <span className="badge bg-zinc-100 text-zinc-800 border border-zinc-300 flex items-center gap-1 font-bold">
                        Default Fallback Allotment
                      </span>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap ml-1">
                      {item.matchedSkills.map((sk) => (
                        <span
                          key={sk}
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-800"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Status Column */}
                <div className="shrink-0 sm:text-right space-y-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-200">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold bg-zinc-100 border border-zinc-300 text-black">
                      <CheckCircle2 size={12} className="text-black" />
                      {isInteracted
                        ? `Connection Verified • ${item.meetingsCount} Session${item.meetingsCount > 1 ? 's' : ''}`
                        : 'Allotted • Awaiting 1st Session'}
                    </span>
                  </div>

                  <p className="text-[11px] text-zinc-400">Last update: {item.lastInteractionDate}</p>

                  {item.reallotmentReason && (
                    <div className="flex sm:justify-end items-center gap-1 text-[11px] text-zinc-600 font-semibold">
                      <Sparkles size={11} className="text-black" />
                      {item.reallotmentReason}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card p-12 text-center text-zinc-500 bg-white border border-zinc-200">
            <CheckCircle2 size={40} className="mx-auto mb-3 text-zinc-400" />
            <p className="font-semibold text-black">No records found matching current filter</p>
          </div>
        )}
      </div>
    </div>
  );
}
