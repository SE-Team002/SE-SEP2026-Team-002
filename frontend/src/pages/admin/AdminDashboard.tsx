import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  ShieldCheck,
  Download,
  Calendar,
  Search,
  ChevronDown,
  GraduationCap,
  Link2,
  Sparkles,
} from 'lucide-react';
import {
  adminApi,
  type AdminConnectionRow,
  type AdminParticipant,
  type HeatmapCell,
} from '@/api/admin';

type TermId = 'jan' | 'may' | 'sep';
type YearId = 2024 | 2025 | 2026;
type ContribType = 'all' | 'meetings' | 'messages';
type UserFilter = 'all' | 'mentees' | 'mentors';

const termsConfig: Record<TermId, { label: string; months: [string, string, string, string] }> = {
  jan: { label: 'Jan Term', months: ['Jan', 'Feb', 'Mar', 'Apr'] },
  may: { label: 'May Term', months: ['May', 'Jun', 'Jul', 'Aug'] },
  sep: { label: 'Sep Term', months: ['Sep', 'Oct', 'Nov', 'Dec'] },
};

function getLevelClass(level: number) {
  switch (level) {
    case 4:
      return 'bg-emerald-600 dark:bg-emerald-400 border border-emerald-700 dark:border-emerald-300';
    case 3:
      return 'bg-emerald-500 border border-emerald-600 dark:border-emerald-400';
    case 2:
      return 'bg-emerald-300 dark:bg-emerald-700/80 border border-emerald-400 dark:border-emerald-600/50';
    case 1:
      return 'bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/40';
    default:
      return 'bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5';
  }
}

export default function AdminDashboard() {
  const [participants, setParticipants] = useState<AdminParticipant[]>([]);
  const [connections, setConnections] = useState<AdminConnectionRow[]>([]);
  const [health, setHealth] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedYear, setSelectedYear] = useState<YearId>(2026);
  const [selectedTerm, setSelectedTerm] = useState<TermId>('sep');
  const [contribType, setContribType] = useState<ContribType>('all');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [heatmapMatrix, setHeatmapMatrix] = useState<HeatmapCell[][]>([]);
  const [totalContributions, setTotalContributions] = useState(0);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  useEffect(() => {
    Promise.all([
      adminApi.getAllUsers().catch(() => []),
      adminApi.getConnections().catch(() => ({ connections: [], connection_health: {} })),
    ])
      .then(([users, connData]) => {
        setParticipants(users);
        setConnections(connData.connections || []);
        setHealth(connData.connection_health || {});
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    adminApi
      .getDashboardActivity({
        year: selectedYear,
        term: selectedTerm,
        type: contribType,
        role: userFilter,
      })
      .then((res) => {
        setHeatmapMatrix(res.matrix || []);
        setTotalContributions(res.total_contributions || 0);
      })
      .catch(() => {
        setHeatmapMatrix([]);
        setTotalContributions(0);
      });
  }, [selectedYear, selectedTerm, contribType, userFilter]);

  const adminsCount = participants.filter((u) => u.role === 'admin').length;
  // Suspended, rejected and pending mentors are not counted as active mentors.
  const mentorsCount = participants.filter((u) => u.role === 'mentor' && u.account_status === 'active').length;
  const studentsCount = participants.filter((u) => u.role === 'student').length;
  const activePairs = health.active || 0;

  const totalSessions = connections.reduce((acc, c) => acc + (c.session_summary?.total || 0), 0);
  const completedSessions = connections.reduce((acc, c) => acc + (c.session_summary?.completed || 0), 0);
  const sessionCompletionPct = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
  const activeMenteePct = studentsCount > 0 ? Math.min(100, Math.round((activePairs / studentsCount) * 100)) : 0;

  const userDistribution = [
    { label: 'Total Users', value: participants.length.toLocaleString(), sub: 'Live PostgreSQL', icon: Users },
    { label: 'Admins', value: adminsCount.toLocaleString(), sub: 'Program oversight', icon: ShieldCheck },
    { label: 'Mentors', value: mentorsCount.toLocaleString(), sub: 'Active accounts', icon: UserCheck },
    { label: 'Mentees', value: studentsCount.toLocaleString(), sub: 'IITM BS Students', icon: GraduationCap },
    { label: 'Active Pairs', value: activePairs.toLocaleString(), sub: 'Live mentorships', icon: Link2, highlight: true },
  ];

  const filteredRows = connections.filter((row) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      row.student?.display_name || '',
      row.student?.email || '',
      row.mentor?.display_name || '',
      row.mentor?.company || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  async function handleExport() {
    const blob = await adminApi.exportCsv();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mentorlink_participants.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your Analytical Board</h1>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="btn-secondary py-2 px-3 inline-flex items-center gap-1.5 text-xs">
            <Calendar size={14} />
            <span>{termsConfig[selectedTerm].label} {selectedYear}</span>
          </span>
          <button type="button" onClick={handleExport} className="btn-primary py-2 px-3.5 cursor-pointer flex items-center gap-1.5 text-xs">
            <Download size={14} />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      {/* User Distribution */}
      <div className="card-dark p-6 relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-black dark:text-white">User Distribution</h2>
          <Link to="/dashboard/admin/approvals" className="text-xs font-semibold text-emerald-500 flex items-center gap-1">
            <Sparkles size={13} /> Match Review
          </Link>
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
                <p className={`text-2xl font-bold font-mono mt-2 ${item.highlight ? 'text-white' : 'text-black dark:text-white'}`}>
                  {item.value}
                </p>
                <p className={`text-[10px] mt-1 truncate ${item.highlight ? 'text-white/80' : 'text-black/40 dark:text-white/40'}`}>
                  {item.sub}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Contributors Activity Heatmap */}
        <div className="card p-5 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-black dark:text-white text-sm">Contributors Activity</h3>
                <p className="text-xs text-black/60 dark:text-white/50 mt-1">
                  <strong className="text-black dark:text-white font-mono font-bold">
                    {totalContributions.toLocaleString()}
                  </strong>{' '}
                  contributions across 17 weeks (4-month term)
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
                      type="button"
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
                    type="button"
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
                    type="button"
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
                      ? 'meetings'
                      : contribType === 'messages'
                      ? 'messages'
                      : 'contributions'}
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

        {/* User Engagements */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">User Engagements</h3>
              <span className="badge-emerald">Live</span>
            </div>

            <div className="space-y-4 my-2">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Active Mentee Pairing Rate</span>
                  <span className="font-bold text-emerald-500 font-mono">{activeMenteePct}%</span>
                </div>
                <div className="w-full h-5 rounded-lg border border-black/15 dark:border-white/20 overflow-hidden striped-bar">
                  <div className="h-full bg-emerald-600/80" style={{ width: `${activeMenteePct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Session Completion</span>
                  <span className="font-bold text-black dark:text-white font-mono">{sessionCompletionPct}%</span>
                </div>
                <div className="w-full h-5 rounded-lg bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-black dark:bg-white" style={{ width: `${sessionCompletionPct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-black/60 dark:text-white/60">Completed / Total Sessions</span>
                  <span className="font-bold text-yellow-500 font-mono">{completedSessions}/{totalSessions}</span>
                </div>
                <div className="w-full h-5 rounded-lg bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-yellow-400" style={{ width: `${sessionCompletionPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-black/10 dark:border-white/10 flex gap-2">
            <Link to="/dashboard/admin/connections" className="btn-secondary w-full py-2 text-xs text-center">
              View All Connections
            </Link>
          </div>
        </div>
      </div>

      {/* User Insight Table */}
      <div className="card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-black dark:text-white text-sm">User Insight</h3>
            <p className="text-xs text-black/50 dark:text-white/50">Active Pairings &amp; Verified Interactions</p>
          </div>

          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3 text-black/40 dark:text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, mentor, company..."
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
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-black/50 dark:text-white/50">Loading pairings...</td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-black/50 dark:text-white/50">No mentorship pairings found.</td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.relationship.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                    <td className="py-3 font-semibold text-black dark:text-white">
                      <div>
                        <p className="font-bold">{row.student?.display_name || 'Student'}</p>
                        <p className="text-[10px] text-black/40 dark:text-white/40">{row.student?.email}</p>
                      </div>
                    </td>
                    <td className="py-3 text-black/70 dark:text-white/70">{row.student?.program || '—'}</td>
                    <td className="py-3 font-semibold text-black/90 dark:text-white/90">{row.mentor?.display_name || 'Mentor'}</td>
                    <td className="py-3 text-black/60 dark:text-white/60">{row.mentor?.company || '—'}</td>
                    <td className="py-3 font-mono font-bold text-black dark:text-white">
                      {row.session_summary?.completed || 0}/{row.session_summary?.total || 0}
                    </td>
                    <td className="py-3">
                      <span className={row.relationship.status === 'active' ? 'badge-emerald' : 'badge-yellow'}>
                        {row.relationship.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
