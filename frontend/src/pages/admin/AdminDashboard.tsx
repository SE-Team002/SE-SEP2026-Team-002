import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserCheck, ShieldCheck, Download,
  Activity, ArrowUpRight, Play, RefreshCw, Calendar,
  Search, ChevronDown, CheckCircle2, MessageSquare, GraduationCap, Link2
} from 'lucide-react';

const userDistribution = [
  { label: 'Total Users', value: '12,846', sub: '+14% this month', icon: Users },
  { label: 'Admins', value: '3,256', sub: 'Tertiary oversight', icon: ShieldCheck },
  { label: 'Mentors', value: '932', sub: 'Alumni pool', icon: UserCheck },
  { label: 'Mentees', value: '466', sub: 'IITM BS Degree', icon: GraduationCap },
  { label: 'Total Pairs', value: '466', sub: '1:1 Strict Invariant', icon: Link2, highlight: true },
];

type TermId = 'jan' | 'may' | 'sep';
type YearId = 2024 | 2025 | 2026;

interface TermMeta {
  id: TermId;
  label: string;
  name: string;
  months: [string, string, string];
  startMonth: number;
}

const termsConfig: Record<TermId, TermMeta> = {
  jan: {
    id: 'jan',
    label: 'Jan Term',
    name: 'January Term',
    months: ['January', 'February', 'March'],
    startMonth: 0,
  },
  may: {
    id: 'may',
    label: 'May Term',
    name: 'May Term',
    months: ['May', 'June', 'July'],
    startMonth: 4,
  },
  sep: {
    id: 'sep',
    label: 'September Term',
    name: 'September Term',
    months: ['September', 'October', 'November'],
    startMonth: 8,
  },
};

interface HeatmapCell {
  dayIndex: number;
  weekIndex: number;
  dayName: string;
  date: string;
  level: number;
  count: number;
}

function generateHeatmapMatrix(
  year: YearId,
  termId: TermId,
  contribType: 'all' | 'messages' | 'meetings',
  userFilter: 'all' | 'mentees' | 'mentors'
): { matrix: HeatmapCell[][]; total: number } {
  const meta = termsConfig[termId];
  const startDt = new Date(year, meta.startMonth, 1);

  const typeMult = contribType === 'all' ? 1.0 : contribType === 'meetings' ? 0.45 : 0.55;
  const roleMult = userFilter === 'all' ? 1.0 : userFilter === 'mentees' ? 0.58 : 0.42;
  const yearMult = year === 2026 ? 1.0 : year === 2025 ? 0.82 : 0.65;
  const termMult = termId === 'sep' ? 1.15 : termId === 'may' ? 1.0 : 0.9;

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const matrix: HeatmapCell[][] = [];
  let total = 0;

  for (let d = 0; d < 7; d++) {
    const row: HeatmapCell[] = [];
    for (let w = 0; w < 13; w++) {
      const seed = Math.abs(Math.sin(year * 1000 + meta.startMonth * 100 + w * 13 + d * 7)) * 10000;
      const randVal = seed - Math.floor(seed);

      const isWeekend = d === 0 || d === 6;
      const isPeakDay = d === 2 || d === 3; // Tue, Wed
      const isMidTerm = w >= 3 && w <= 9;

      let base = Math.floor(randVal * 16) + 1;
      if (isWeekend) {
        base = Math.floor(base * 0.2);
      } else if (isPeakDay) {
        base = Math.floor(base * 1.5);
      }
      if (isMidTerm) {
        base = Math.floor(base * 1.3);
      }

      let count = Math.round(base * typeMult * roleMult * yearMult * termMult);
      if (randVal < 0.12 && !isPeakDay) {
        count = 0;
      }

      let level = 0;
      if (count >= 16) level = 4;
      else if (count >= 10) level = 3;
      else if (count >= 5) level = 2;
      else if (count >= 1) level = 1;
      else level = 0;

      total += count;

      const cellDate = new Date(startDt);
      cellDate.setDate(startDt.getDate() + (w * 7 + d));
      const formattedDate = cellDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      row.push({
        dayIndex: d,
        weekIndex: w,
        dayName: dayNames[d],
        date: formattedDate,
        level,
        count,
      });
    }
    matrix.push(row);
  }

  return { matrix, total };
}

const getLevelClass = (level: number) => {
  switch (level) {
    case 1:
      return 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400';
    case 2:
      return 'bg-emerald-300 dark:bg-emerald-700/80 border border-emerald-400 dark:border-emerald-600/50 hover:border-emerald-400';
    case 3:
      return 'bg-emerald-500 border border-emerald-600 dark:border-emerald-400 shadow-[0_0_8px_rgba(5,150,105,0.35)] hover:scale-110';
    case 4:
      return 'bg-emerald-600 dark:bg-emerald-400 border border-emerald-700 dark:border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.5)] hover:scale-110';
    case 0:
    default:
      return 'bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 hover:border-black/30 dark:hover:border-white/30';
  }
};

const insightsTable = [
  { id: '1', student: 'Ananya Sharma', email: 'ananya@ds.study.iitm.ac.in', track: 'Data Science & Applications', mentor: 'Rahul Verma', company: 'Google', sessions: 8, status: 'Active' },
  { id: '2', student: 'Rohan Gupta', email: 'rohan@es.study.iitm.ac.in', track: 'Electronic Systems', mentor: 'Priya Sundaram', company: 'Microsoft', sessions: 6, status: 'Active' },
  { id: '3', student: 'Vikram Joshi', email: 'vikram@ds.study.iitm.ac.in', track: 'Data Science & Applications', mentor: 'Aditya Nair', company: 'Amazon', sessions: 2, status: 'Pending Review' },
  { id: '4', student: 'Sneha Patel', email: 'sneha@ds.study.iitm.ac.in', track: 'Data Science & Applications', mentor: 'Kavita Menon', company: 'Stripe', sessions: 11, status: 'Active' },
  { id: '5', student: 'Arun Kumar', email: 'arun@es.study.iitm.ac.in', track: 'Electronic Systems', mentor: 'Deepak Rao', company: 'Qualcomm', sessions: 5, status: 'Active' },
];

export default function AdminDashboard() {
  const [selectedYear, setSelectedYear] = useState<YearId>(2026);
  const [selectedTerm, setSelectedTerm] = useState<TermId>('sep');
  const [contribType, setContribType] = useState<'all' | 'messages' | 'meetings'>('all');
  const [userFilter, setUserFilter] = useState<'all' | 'mentees' | 'mentors'>('all');
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const [filterPeriod, setFilterPeriod] = useState<'today' | 'week' | 'month' | 'all'>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [engineResult, setEngineResult] = useState<string | null>(null);

  const { matrix: heatmapMatrix, total: totalContributions } = useMemo(
    () => generateHeatmapMatrix(selectedYear, selectedTerm, contribType, userFilter),
    [selectedYear, selectedTerm, contribType, userFilter]
  );

  function handleDownloadCSV() {
    const headers = ['Student Name', 'Email', 'Track', 'Mentor Name', 'Company', 'Sessions Completed', 'Status'];
    const rows = insightsTable.map((r) => [
      `"${r.student}"`,
      `"${r.email}"`,
      `"${r.track}"`,
      `"${r.mentor}"`,
      `"${r.company}"`,
      r.sessions,
      `"${r.status}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'mentorlink_analytical_board.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function runEngine() {
    setSimulating(true);
    setTimeout(() => {
      setSimulating(false);
      setEngineResult('Allotment Batch Complete: 142 students paired autonomously with 1:1 invariant verified.');
    }, 600);
  }

  const filteredRows = insightsTable.filter((r) =>
    r.student.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.mentor.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* ══ I-Mentor Header: "Your Analytical Board" + Actions ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            Your Analytical Board
          </h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Strict 1:1 Blind Allotment & Tertiary Oversight
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button className="btn-secondary py-2 px-3">
            <Calendar size={14} />
            <span>Oct 2026</span>
          </button>

          <button onClick={handleDownloadCSV} className="btn-primary py-2 px-3.5 cursor-pointer">
            <Download size={14} />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* ══ I-Mentor Reference 1: "Smart User Distribution" Large Featured Card ══ */}
      <div className="card-dark p-6 relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-black dark:text-white">Smart User Distribution</h2>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              Autonomous 1:1 bipartite allotment pool & verified ecosystem capacity.
            </p>
          </div>
          <span className="badge-emerald font-mono">Live Telemetry</span>
        </div>

        {/* 5 Sub-cards inside the dark card */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4">
          {userDistribution.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={`p-4 rounded-xl border transition-all ${
                  item.highlight
                    ? 'bg-emerald-600 border-white/20 text-white shadow-[0_4px_20px_rgba(5,150,105,0.4)]'
                    : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black dark:text-white backdrop-blur-md hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className={`flex items-center gap-2 ${item.highlight ? 'text-white/90' : 'text-black/70 dark:text-white/70'}`}>
                  <Icon size={14} />
                  <span className="text-xs font-semibold">{item.label}</span>
                </div>
                <p className={`text-2xl font-bold font-mono mt-2 ${item.highlight ? 'text-white' : 'text-black dark:text-white'}`}>{item.value}</p>
                <p className={`text-[10px] mt-1 truncate ${item.highlight ? 'text-white/80' : 'text-black/40 dark:text-white/40'}`}>
                  {item.sub}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ══ I-Mentor Middle Row: Contributors (Heatmap) & User Engagements (Bar Breakdown) ══ */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* I-Mentor Card 1: Contributors Activity Heatmap (2 Columns) */}
        <div className="card p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            {/* Top Controls: Title & Stats + Year & Term Switches */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-black dark:text-white text-sm">Contributors Activity</h3>
                  <span className="badge-emerald text-[10px] font-mono">
                    {termsConfig[selectedTerm].name} {selectedYear}
                  </span>
                </div>
                <p className="text-xs text-black/60 dark:text-white/50 mt-1">
                  <strong className="text-black dark:text-white font-mono font-bold">
                    {totalContributions.toLocaleString()}
                  </strong>{' '}
                  contributions across 13 weeks (3-month trimester)
                </p>
              </div>

              {/* Year & Term Selectors */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Year Selector */}
                <div className="flex bg-black/5 dark:bg-white/5 rounded-xl p-0.5 border border-black/10 dark:border-white/10">
                  {([2026, 2025, 2024] as const).map((yr) => (
                    <button
                      key={yr}
                      onClick={() => setSelectedYear(yr)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                        selectedYear === yr
                          ? 'bg-black text-white dark:bg-white dark:text-black shadow-xs'
                          : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>

                {/* Term Selector */}
                <div className="flex bg-black/5 dark:bg-white/5 rounded-xl p-0.5 border border-black/10 dark:border-white/10">
                  {(['jan', 'may', 'sep'] as const).map((tId) => (
                    <button
                      key={tId}
                      onClick={() => setSelectedTerm(tId)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        selectedTerm === tId
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      {termsConfig[tId].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub-Filters: [All | Meetings | Messages] & [All | Mentees | Mentors] */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-black/10 dark:border-white/10 text-xs">
              <div className="flex items-center gap-1.5">
                {(['all', 'meetings', 'messages'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setContribType(type)}
                    className={`px-2.5 py-1 rounded-lg font-medium capitalize transition-all cursor-pointer ${
                      contribType === type
                        ? 'bg-black/10 dark:bg-white/15 text-black dark:text-white font-bold border border-black/15 dark:border-white/20'
                        : 'text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {type === 'all' ? 'All Contributions' : type}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-black/60 dark:text-white/60">
                {(['all', 'mentees', 'mentors'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setUserFilter(r)}
                    className={`flex items-center gap-1 capitalize transition-colors cursor-pointer ${
                      userFilter === r ? 'text-black dark:text-white font-bold' : 'hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        userFilter === r ? 'bg-emerald-400' : 'bg-black/20 dark:bg-white/20'
                      }`}
                    />
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* GitHub-style Heatmap Months Row (3 months spanned across 13 weeks) */}
            <div className="flex items-center gap-2 mb-1.5 pl-7 sm:pl-8">
              <div
                className="flex-1"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(13, minmax(0, 1fr))', gap: '4px' }}
              >
                <div className="col-span-4 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[0]}
                </div>
                <div className="col-span-4 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[1]}
                </div>
                <div className="col-span-5 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[2]}
                </div>
              </div>
            </div>

            {/* GitHub-style Heatmap Grid (7 rows for Sun..Sat x 13 week columns) */}
            <div className="space-y-1">
              {heatmapMatrix.map((row, rIdx) => {
                // GitHub standard row display: Mon, Wed, Fri
                const dayLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
                return (
                  <div key={rIdx} className="flex items-center gap-2">
                    <span className="w-5 sm:w-6 text-[10px] font-mono text-black/40 dark:text-white/40 text-right shrink-0">
                      {dayLabels[rIdx]}
                    </span>
                    <div
                      className="flex-1"
                      style={{ display: 'grid', gridTemplateColumns: 'repeat(13, minmax(0, 1fr))', gap: '4px' }}
                    >
                      {row.map((cell, cIdx) => (
                        <div
                          key={cIdx}
                          onMouseEnter={() => setHoveredCell(cell)}
                          onMouseLeave={() => setHoveredCell(null)}
                          className={`aspect-square rounded-[3px] transition-all cursor-pointer ${getLevelClass(cell.level)}`}
                          title={`${cell.count} interactions on ${cell.date}`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Info Bar & GitHub-style Legend */}
          <div className="pt-4 mt-4 border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            {/* Interactive cell preview / Term detail */}
            <div className="text-black/60 dark:text-white/60 min-h-[20px] flex items-center">
              {hoveredCell ? (
                <span className="font-mono text-emerald-500 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <strong>
                    {hoveredCell.count}{' '}
                    {contribType === 'meetings'
                      ? 'meetings'
                      : contribType === 'messages'
                      ? 'messages'
                      : 'contributions'}
                  </strong>{' '}
                  on {hoveredCell.date} ({hoveredCell.dayName}, Week {hoveredCell.weekIndex + 1})
                </span>
              ) : (
                <span className="text-[11px] text-black/40 dark:text-white/40">
                  IITM BS 3-Month Trimester ({termsConfig[selectedTerm].months.join(' • ')})
                </span>
              )}
            </div>

            {/* GitHub Legend */}
            <div className="flex items-center gap-1.5 self-end sm:self-auto text-black/40 dark:text-white/40 text-[11px]">
              <span>Less</span>
              <span className="w-3 h-3 rounded-[3px] bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5" />
              <span className="w-3 h-3 rounded-[3px] bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/40" />
              <span className="w-3 h-3 rounded-[3px] bg-emerald-300 dark:bg-emerald-700/80 border border-emerald-400 dark:border-emerald-600/50" />
              <span className="w-3 h-3 rounded-[3px] bg-emerald-500 border border-emerald-600 dark:border-emerald-400" />
              <span className="w-3 h-3 rounded-[3px] bg-emerald-600 dark:bg-emerald-400 border border-emerald-700 dark:border-emerald-300" />
              <span>More</span>
            </div>
          </div>
        </div>

        {/* I-Mentor Card 2: User Engagements & Autonomous Engine Trigger */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">User Engagements</h3>
              <span className="badge-emerald">Mentees</span>
            </div>

            {/* Engagement Bars matching I-Mentor reference */}
            <div className="space-y-4 my-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Returning Mentees</span>
                  <span className="font-bold text-emerald-400 font-mono">94%</span>
                </div>
                {/* Striped Bar */}
                <div
                  className="w-full h-5 rounded-lg border border-black/15 dark:border-white/20 overflow-hidden"
                  style={{
                    backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.1), rgba(255,255,255,0.1) 4px, transparent 4px, transparent 8px)',
                  }}
                >
                  <div className="h-full bg-emerald-600/80" style={{ width: '94%' }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Program Goal Completion</span>
                  <span className="font-bold text-black dark:text-white font-mono">76%</span>
                </div>
                <div className="w-full h-5 rounded-lg bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-black dark:bg-white" style={{ width: '76%' }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Session Slot Duration</span>
                  <span className="font-bold text-yellow-400 font-mono">76% (45m avg)</span>
                </div>
                <div className="w-full h-5 rounded-lg bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-yellow-400" style={{ width: '76%' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Autonomous Engine Batch Action */}
          <div className="pt-4 border-t border-black/10 dark:border-white/10">
            <button
              onClick={runEngine}
              disabled={simulating}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play size={13} className="fill-white" />
              <span>{simulating ? 'Executing Bipartite Match...' : 'Run Allotment Batch'}</span>
            </button>
            {engineResult && (
              <p className="mt-2 text-[11px] text-emerald-400 font-medium text-center">
                {engineResult}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ══ I-Mentor Bottom Section: "User Insight" Table ══ */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-black dark:text-white text-sm">User Insight</h3>
            <p className="text-xs text-black/50 dark:text-white/50">Active 1:1 Pairings & Verified Interactions</p>
          </div>

          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3 text-black/40 dark:text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search data, reports..."
              className="input pl-8 pr-3 py-1.5 text-xs w-56"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/10 dark:border-white/10 text-black/40 dark:text-white/40 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5">Name</th>
                <th className="py-2.5">Degree Track</th>
                <th className="py-2.5">Allotted Mentor</th>
                <th className="py-2.5">Affiliation</th>
                <th className="py-2.5">Sessions</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                  <td className="py-3 font-semibold text-black dark:text-white">
                    <div>
                      <p className="font-bold">{row.student}</p>
                      <p className="text-[10px] text-black/40 dark:text-white/40">{row.email}</p>
                    </div>
                  </td>
                  <td className="py-3 text-black/70 dark:text-white/70">{row.track}</td>
                  <td className="py-3 font-semibold text-black/90 dark:text-white/90">{row.mentor}</td>
                  <td className="py-3 text-black/60 dark:text-white/60">{row.company}</td>
                  <td className="py-3 font-mono font-bold text-black dark:text-white">{row.sessions} hrs</td>
                  <td className="py-3">
                    <span
                      className={`badge ${
                        row.status === 'Active' ? 'badge-emerald' : 'badge-yellow'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}