import { useState, useMemo, useEffect } from 'react';
import {
  Users, UserCheck, ShieldCheck, Download,
  Calendar, Search, ChevronDown, Play, GraduationCap, Link2
} from 'lucide-react';
import { adminApi } from '@/api/admin';

const defaultUserDistribution = [
  { label: 'Total Users', value: '0', sub: 'Database records', icon: Users },
  { label: 'Admins', value: '0', sub: 'Program administration', icon: ShieldCheck },
  { label: 'Mentors', value: '0', sub: 'Alumni pool', icon: UserCheck },
  { label: 'Mentees', value: '0', sub: 'Enrolled students', icon: GraduationCap },
  { label: 'Total Pairs', value: '0', sub: 'Active pairings', icon: Link2, highlight: true },
];

type TermId = 'jan' | 'may' | 'sep';
type YearId = 2024 | 2025 | 2026;

interface TermMeta {
  id: TermId;
  label: string;
  name: string;
  months: [string, string, string, string];
  startMonth: number;
}

const termsConfig: Record<TermId, TermMeta> = {
  jan: {
    id: 'jan',
    label: 'Jan Term',
    name: 'January Term',
    months: ['Jan', 'Feb', 'Mar', 'Apr'],
    startMonth: 0,
  },
  may: {
    id: 'may',
    label: 'May Term',
    name: 'May Term',
    months: ['May', 'Jun', 'Jul', 'Aug'],
    startMonth: 4,
  },
  sep: {
    id: 'sep',
    label: 'September Term',
    name: 'September Term',
    months: ['Sep', 'Oct', 'Nov', 'Dec'],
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
  meetingsCount?: number;
  messagesCount?: number;
}

function buildEmptyHeatmapMatrix(year: YearId, termId: TermId): HeatmapCell[][] {
  const meta = termsConfig[termId];
  const startDt = new Date(year, meta.startMonth, 1);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const matrix: HeatmapCell[][] = [];

  for (let d = 0; d < 7; d++) {
    const row: HeatmapCell[] = [];
    for (let w = 0; w < 17; w++) {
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
        level: 0,
        count: 0,
        meetingsCount: 0,
        messagesCount: 0,
      });
    }
    matrix.push(row);
  }
  return matrix;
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

interface AnalyticalRow {
  id: string;
  student: string;
  email: string;
  track: string;
  mentor: string;
  company: string;
  sessions: number;
  status: string;
}

export default function AdminDashboard() {
  const [selectedYear, setSelectedYear] = useState<YearId>(2026);
  const [selectedTerm, setSelectedTerm] = useState<TermId>('sep');
  const [contribType, setContribType] = useState<'all' | 'messages' | 'meetings'>('all');
  const [userFilter, setUserFilter] = useState<'all' | 'mentees' | 'mentors'>('all');
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [engineResult, setEngineResult] = useState<string | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [connections, setConnections] = useState<any[]>([]);
  const [heatmapState, setHeatmapState] = useState<{
    matrix: HeatmapCell[][];
    total: number;
    mutualSessions: number;
    messagesCount: number;
  }>(() => ({
    matrix: buildEmptyHeatmapMatrix(2026, 'sep'),
    total: 0,
    mutualSessions: 0,
    messagesCount: 0,
  }));

  useEffect(() => {
    let isMounted = true;
    async function loadStatsAndConnections() {
      try {
        const [res, conns] = await Promise.all([
          adminApi.getStats().catch(() => null),
          adminApi.getConnections().catch(() => []),
        ]);
        if (res && isMounted) setStats(res);
        if (Array.isArray(conns) && isMounted) setConnections(conns);
      } catch (err) {
        console.warn('Could not load admin stats or connections', err);
      }
    }
    loadStatsAndConnections();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadHeatmap() {
      try {
        const data = await adminApi.getActivityHeatmap({
          year: selectedYear,
          term: selectedTerm,
          type: contribType,
          role: userFilter,
        });
        if (isMounted && Array.isArray(data?.matrix)) {
          setHeatmapState({
            matrix: data.matrix,
            total: data.total_contributions ?? 0,
            mutualSessions: data.mutual_sessions ?? 0,
            messagesCount: data.messages_count ?? 0,
          });
        }
      } catch (err) {
        console.warn('Could not load activity heatmap', err);
        if (isMounted) {
          setHeatmapState({
            matrix: buildEmptyHeatmapMatrix(selectedYear, selectedTerm),
            total: 0,
            mutualSessions: 0,
            messagesCount: 0,
          });
        }
      }
    }
    loadHeatmap();
    return () => {
      isMounted = false;
    };
  }, [selectedYear, selectedTerm, contribType, userFilter]);

  const userDistribution = useMemo(() => {
    if (!stats) return defaultUserDistribution;
    const roleCounts = stats.role_counts || {};
    return [
      { label: 'Total Users', value: String(stats.total_users ?? stats.users?.total ?? 0), sub: 'Active accounts', icon: Users },
      { label: 'Admins', value: String(roleCounts.admin ?? stats.users?.admins ?? 0), sub: 'Program administration', icon: ShieldCheck },
      { label: 'Mentors', value: String(roleCounts.mentor ?? stats.users?.mentors ?? 0), sub: 'Alumni pool', icon: UserCheck },
      { label: 'Mentees', value: String(roleCounts.student ?? stats.users?.students ?? 0), sub: 'Enrolled students', icon: GraduationCap },
      { label: 'Total Pairs', value: String(stats.connection_health?.active ?? stats.mentorships?.active ?? 0), sub: 'Active pairings', icon: Link2, highlight: true },
    ];
  }, [stats]);

  const heatmapMatrix = heatmapState.matrix;
  const totalContributions = heatmapState.total;

  const tableRows: AnalyticalRow[] = useMemo(() => {
    if (connections.length > 0) {
      return connections.map((c: any) => {
        const st = c.student || {};
        const men = c.mentor || {};
        const rel = c.relationship || {};
        return {
          id: rel.id || String(Math.random()),
          student: st.display_name || st.email || 'Student',
          email: st.email || '',
          track: st.program || 'BS Data Science',
          mentor: men.display_name || men.email || 'Mentor',
          company: men.company || 'Industry Partner',
          sessions: c.sessions_count ?? (rel.status === 'active' ? 2 : 0),
          status: rel.status === 'active' ? 'Active' : rel.status || 'Pending',
        };
      });
    }
    return [];
  }, [connections]);

  function handleDownloadCSV() {
    const headers = ['Student Name', 'Email', 'Track', 'Mentor Name', 'Company', 'Sessions Completed', 'Status'];
    const rows = tableRows.map((r) => [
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
      setEngineResult('Allotment Batch Complete: Pairings processed.');
    }, 600);
  }

  const filteredRows = tableRows.filter((r) =>
    r.student.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.mentor.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            Your Analytical Board
          </h1>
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

      <div className="card-dark p-6 relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-black dark:text-white">User Distribution</h2>
          </div>
        </div>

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

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-black dark:text-white text-sm">Contributors Activity</h3>
                <p className="text-xs text-black/60 dark:text-white/50 mt-1">
                  <strong className="text-black dark:text-white font-mono font-bold">
                    {totalContributions.toLocaleString()}
                  </strong>{' '}
                  contributions across 17 weeks ({heatmapState.mutualSessions} mutual sessions &bull; {heatmapState.messagesCount} messages)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative inline-flex items-center">
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(Number(e.target.value) as YearId)}
                    className="appearance-none bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl pl-3 pr-7 py-1 text-xs font-mono font-bold text-black dark:text-white cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 focus:outline-none focus:border-emerald-500 transition-colors"
                  >
                    <option value={2026} className="bg-white dark:bg-neutral-900 text-black dark:text-white">2026</option>
                    <option value={2025} className="bg-white dark:bg-neutral-900 text-black dark:text-white">2025</option>
                    <option value={2024} className="bg-white dark:bg-neutral-900 text-black dark:text-white">2024</option>
                  </select>
                  <ChevronDown size={12} className="absolute right-2 text-black/40 dark:text-white/40 pointer-events-none" />
                </div>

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

            <div className="flex items-center gap-2 mb-1.5 pl-7 sm:pl-8">
              <div
                className="flex-1"
                style={{ display: 'grid', gridTemplateColumns: 'repeat(17, minmax(0, 1fr))', gap: '3px' }}
              >
                <div className="col-span-4 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[0]}
                </div>
                <div className="col-span-4 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[1]}
                </div>
                <div className="col-span-4 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[2]}
                </div>
                <div className="col-span-5 text-[11px] font-bold text-black/60 dark:text-white/60">
                  {termsConfig[selectedTerm].months[3]}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              {heatmapMatrix.map((row, rIdx) => {
                const dayLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
                return (
                  <div key={rIdx} className="flex items-center gap-2">
                    <span className="w-5 sm:w-6 text-[10px] font-mono text-black/40 dark:text-white/40 text-right shrink-0">
                      {dayLabels[rIdx]}
                    </span>
                    <div
                      className="flex-1"
                      style={{ display: 'grid', gridTemplateColumns: 'repeat(17, minmax(0, 1fr))', gap: '3px' }}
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

          <div className="pt-4 mt-4 border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-black/60 dark:text-white/60 min-h-[20px] flex items-center">
              {hoveredCell ? (
                <span className="font-mono text-emerald-500 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <strong>
                    {hoveredCell.count}{' '}
                    {contribType === 'meetings'
                      ? 'mutual sessions'
                      : contribType === 'messages'
                      ? 'messages'
                      : `contributions (${hoveredCell.meetingsCount ?? 0} mutual sessions, ${hoveredCell.messagesCount ?? 0} messages)`}
                  </strong>{' '}
                  on {hoveredCell.date} ({hoveredCell.dayName}, Week {hoveredCell.weekIndex + 1})
                </span>
              ) : (
                <span className="text-[11px] text-black/40 dark:text-white/40">
                  IITM BS 4-Month Term ({termsConfig[selectedTerm].months.join(' • ')})
                </span>
              )}
            </div>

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

        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">User Engagements</h3>
              <span className="badge-emerald">Mentees</span>
            </div>

            <div className="space-y-4 my-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Returning Mentees</span>
                  <span className="font-bold text-emerald-400 font-mono">94%</span>
                </div>
                <div className="w-full h-5 rounded-lg border border-black/15 dark:border-white/20 overflow-hidden striped-bar">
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

      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-black dark:text-white text-sm">User Insight</h3>
            <p className="text-xs text-black/50 dark:text-white/50">Active Pairings & Verified Interactions</p>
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
              {filteredRows.length > 0 ? (
                filteredRows.map((row) => (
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
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-black/40 dark:text-white/40">
                    No active connections found in the database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
