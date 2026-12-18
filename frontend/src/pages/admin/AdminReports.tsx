import { useEffect, useState } from 'react';
import {
  Download,
  BarChart3,
  Users,
  Link2,
  CalendarCheck,
  ClipboardList,
  UserCheck,
  Gauge,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react';
import { adminApi } from '@/api/admin';
import { downloadCsv } from '@/utils/csv';

type RangeKey = 'all' | 'term' | 'month';
type NumberMap = Record<string, number>;

interface ReportSummary {
  range?: Record<string, unknown>;
  participation?: Record<string, unknown>;
  new_users?: Record<string, unknown>;
  connection_health?: Record<string, unknown>;
  sessions?: Record<string, unknown>;
  progress_reports?: Record<string, unknown>;
  domain_breakdown?: {
    mentor_industries?: Record<string, unknown>;
    student_domains?: Record<string, unknown>;
  };
  generated_at?: string;
}

interface NamedBrief {
  id?: string;
  display_name?: string | null;
  email?: string | null;
}

interface ProgressRow {
  id: string;
  goal_title?: string | null;
  milestone?: string | null;
  progress_percent?: number | null;
  overall_progress?: string | null;
  created_at?: string | null;
  student?: NamedBrief | null;
  mentor?: NamedBrief | null;
}

function toNumber(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toNumberMap(value: unknown): NumberMap {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, toNumber(item)]),
  );
}

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value * 100) / total) : 0;
}

function titleCase(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function shortDate(value?: string | null): string {
  if (!value) return 'No date';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'No date';
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function rangeParams(range: RangeKey): { from?: string; to?: string } {
  if (range === 'all') return {};
  const now = new Date();
  let from: Date;
  if (range === 'month') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    const month = now.getMonth();
    const termStart = month < 4 ? 0 : month < 8 ? 4 : 8;
    from = new Date(now.getFullYear(), termStart, 1);
  }
  return { from: from.toISOString(), to: now.toISOString() };
}

function executiveSummaryFilename(range: RangeKey): string {
  const now = new Date();
  if (range === 'all') return 'executive_summary_all_time.csv';
  if (range === 'month') {
    const month = now.toLocaleString('en-US', { month: 'short' }).toLowerCase();
    return `executive_summary_month_${month}.csv`;
  }
  const month = now.getMonth();
  const term = month < 4 ? 'jan' : month < 8 ? 'may' : 'sept';
  return `executive_summary_${term}_term.csv`;
}

function topEntries(map: NumberMap, limit = 5): Array<[string, number]> {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  sub: string;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-black/60 dark:text-white/60">
        <Icon size={15} className="text-emerald-500" />
        <span className="text-[11px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-2xl font-bold font-mono mt-2">{value}</p>
      <p className="text-[11px] text-black/50 dark:text-white/50 mt-1">{sub}</p>
    </div>
  );
}

function BarRow({
  label,
  value,
  max,
  tone = 'bg-emerald-500',
}: {
  label: string;
  value: number;
  max: number;
  tone?: string;
}) {
  const width = value > 0 ? Math.max(4, percent(value, max)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-black/65 dark:text-white/65">{label}</span>
        <span className="font-mono font-bold">{value.toLocaleString()}</span>
      </div>
      <div className="h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function DomainList({
  title,
  entries,
  emptyText,
}: {
  title: string;
  entries: Array<[string, number]>;
  emptyText: string;
}) {
  const max = entries[0]?.[1] ?? 0;
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold uppercase tracking-wide text-black/60 dark:text-white/60">
        {title}
      </h3>
      {entries.length ? (
        <div className="space-y-2.5">
          {entries.map(([name, count]) => (
            <BarRow key={name} label={titleCase(name)} value={count} max={max} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-black/45 dark:text-white/45">{emptyText}</p>
      )}
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === 'excellent' || status === 'on_track'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
      : status === 'needs_attention'
        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
        : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60 border-black/10 dark:border-white/10';
  return (
    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${tone}`}>
      {titleCase(status || 'Not stated')}
    </span>
  );
}

export default function AdminReports() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [recentReports, setRecentReports] = useState<ProgressRow[]>([]);
  const [range, setRange] = useState<RangeKey>('term');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      adminApi.getReportsSummary(rangeParams(range)),
      adminApi
        .getProgressReports({ per_page: 5 })
        .catch(() => ({ reports: [], session_feedback: [], pagination: {} })),
    ])
      .then(([data, progress]) => {
        if (!active) return;
        setSummary(data as ReportSummary);
        setRecentReports(progress.reports || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || err?.message || 'Unable to load report summary.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range]);

  function handleExport() {
    if (!summary) return;
    const rangeMeta = (summary.range || {}) as Record<string, unknown>;
    const rows: unknown[][] = [
      ['Metric', 'Value'],
      ['Report', 'Executive summary'],
      ['Window', rangeLabel],
      ['From', rangeMeta.from || 'All time'],
      ['To', rangeMeta.to || 'All time'],
      ['Generated at', summary.generated_at || ''],
      ['Participants', totalUsers],
      ['Students', totalStudents],
      ['Mentors', totalMentors],
      ['Students with active mentor', matchedStudents],
      ['Mentors available', mentorsAvailable],
      ['Mentors at capacity', mentorsAtCapacity],
      ['New users', toNumber(newUsers.total)],
      ['New students', toNumber(newUsers.students)],
      ['New mentors', toNumber(newUsers.mentors)],
      ['Active pairs', activePairs],
      ...connectionRows.map((row) => [`Connections: ${row.label}`, row.value]),
      ['Sessions total', totalSessions],
      ['Sessions completed', completedSessions],
      ['Attendance confirmed', confirmedSessions],
      ['Feedback logged', feedbackLogged],
      ['Attendance rate', `${sessionAttendance}%`],
      ['Progress reports', totalProgressReports],
      ['Progress on track', toNumber(progress.on_track)],
      ['Progress needs attention', toNumber(progress.needs_attention)],
      ['Progress excellent', toNumber(progress.excellent)],
      ...topEntries(studentDomains).map(([domain, count]) => [
        `Student domain: ${titleCase(domain)}`,
        count,
      ]),
      ...topEntries(mentorIndustries).map(([industry, count]) => [
        `Mentor industry: ${titleCase(industry)}`,
        count,
      ]),
    ];

    try {
      downloadCsv(executiveSummaryFilename(range), rows);
    } catch {
      setError('Failed to download CSV export.');
    }
  }

  const participation = summary?.participation || {};
  const newUsers = summary?.new_users || {};
  const connectionHealth = summary?.connection_health || {};
  const sessions = summary?.sessions || {};
  const progress = summary?.progress_reports || {};
  const domainBreakdown = summary?.domain_breakdown || {};
  const mentorIndustries = toNumberMap(domainBreakdown.mentor_industries);
  const studentDomains = toNumberMap(domainBreakdown.student_domains);

  const totalStudents = toNumber(participation.total_students);
  const totalMentors = toNumber(participation.total_mentors);
  const totalUsers = totalStudents + totalMentors;
  const activePairs = toNumber(connectionHealth.active);
  const matchedStudents = toNumber(participation.students_with_active_mentor);
  const mentorsAvailable = toNumber(participation.mentors_available);
  const mentorsAtCapacity = toNumber(participation.mentors_at_capacity);
  const totalSessions = toNumber(sessions.total);
  const completedSessions = toNumber(sessions.completed);
  const confirmedSessions = toNumber(sessions.attendance_confirmed);
  const feedbackLogged = toNumber(sessions.feedback_logged);
  const sessionAttendance = toNumber(sessions.attendance_rate);
  const totalProgressReports = toNumber(progress.total);

  const connectionRows = ['pending', 'active', 'completed', 'cancelled', 'paused'].map((key) => ({
    label: titleCase(key),
    value: toNumber(connectionHealth[key]),
  }));
  const connectionMax = Math.max(1, ...connectionRows.map((row) => row.value));

  const supplyKeys = new Set(Object.keys(mentorIndustries).map((key) => key.toLowerCase()));
  const coverageGaps = topEntries(studentDomains, 20)
    .filter(([domain]) => !supplyKeys.has(domain.toLowerCase()))
    .slice(0, 3)
    .map(([domain]) => titleCase(domain));

  const rangeLabel =
    range === 'all' ? 'All time' : range === 'term' ? 'Current term' : 'This month';

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            A live view of participation, delivery and programme risk
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative inline-flex items-center">
            <select
              value={range}
              onChange={(event) => setRange(event.target.value as RangeKey)}
              aria-label="Reporting window"
              className="appearance-none bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 rounded-xl pl-3 pr-7 py-2 text-xs font-semibold text-black dark:text-white cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 focus:outline-none focus:border-emerald-500"
            >
              <option value="all" className="bg-white dark:bg-neutral-900 text-black dark:text-white">All time</option>
              <option value="term" className="bg-white dark:bg-neutral-900 text-black dark:text-white">Current term</option>
              <option value="month" className="bg-white dark:bg-neutral-900 text-black dark:text-white">This month</option>
            </select>
            <ChevronDown size={12} className="absolute right-2 text-black/40 dark:text-white/40 pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0"
          >
            <Download size={14} /> Export summary
          </button>
        </div>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">Loading report summary...</div>
      ) : summary ? (
        <>
          <div className="card-dark p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold">Executive snapshot</h2>
              <p className="text-xs text-black/60 dark:text-white/60 mt-1 max-w-2xl">
                {toNumber(newUsers.total).toLocaleString()} new users in this window.{' '}
                {activePairs.toLocaleString()} active pairs are currently running, with{' '}
                {mentorsAvailable.toLocaleString()} mentors open for new matches.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10">
                {rangeLabel}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10">
                Generated {shortDate(summary.generated_at)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <MetricCard icon={Users} label="Participants" value={totalUsers} sub={`${totalStudents} students, ${totalMentors} mentors`} />
            <MetricCard icon={Link2} label="Active pairs" value={activePairs} sub={`${toNumber(connectionHealth.pending)} pending review`} />
            <MetricCard
              icon={UserCheck}
              label="Students matched"
              value={matchedStudents}
              sub={`${percent(matchedStudents, totalStudents)}% of students`}
            />
            <MetricCard
              icon={Gauge}
              label="Mentor capacity"
              value={`${mentorsAtCapacity}/${totalMentors}`}
              sub="Mentors at capacity"
            />
            <MetricCard
              icon={CalendarCheck}
              label="Attendance"
              value={`${sessionAttendance}%`}
              sub={`${confirmedSessions} of ${completedSessions} sessions confirmed`}
            />
            <MetricCard
              icon={ClipboardList}
              label="Progress logged"
              value={totalProgressReports}
              sub={`${feedbackLogged} session notes recorded`}
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <BarChart3 size={15} className="text-emerald-500" /> Mentorship pipeline
                </h2>
                <span className="text-[10px] text-black/45 dark:text-white/45">All pairs</span>
              </div>
              <div className="space-y-3">
                {connectionRows.map((row) => (
                  <BarRow key={row.label} label={row.label} value={row.value} max={connectionMax} />
                ))}
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <CalendarCheck size={15} className="text-emerald-500" /> Session delivery
                </h2>
                <span className="text-[10px] text-black/45 dark:text-white/45">{totalSessions} total</span>
              </div>
              <div className="space-y-3">
                <BarRow label="Completed" value={completedSessions} max={Math.max(1, totalSessions)} />
                <BarRow label="Attendance confirmed" value={confirmedSessions} max={Math.max(1, totalSessions)} />
                <BarRow label="Feedback logged" value={feedbackLogged} max={Math.max(1, totalSessions)} tone="bg-emerald-400" />
              </div>
              <p className="text-[11px] text-black/50 dark:text-white/50 border-t border-black/5 dark:border-white/5 pt-3">
                {percent(completedSessions, totalSessions)}% of scheduled sessions are complete.
              </p>
            </div>

            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <ClipboardList size={15} className="text-emerald-500" /> Progress signals
                </h2>
                <span className="text-[10px] text-black/45 dark:text-white/45">{totalProgressReports} reports</span>
              </div>
              <div className="space-y-3">
                <BarRow label="On track" value={toNumber(progress.on_track)} max={Math.max(1, totalProgressReports)} />
                <BarRow
                  label="Needs attention"
                  value={toNumber(progress.needs_attention)}
                  max={Math.max(1, totalProgressReports)}
                  tone="bg-amber-500"
                />
                <BarRow label="Excellent" value={toNumber(progress.excellent)} max={Math.max(1, totalProgressReports)} tone="bg-emerald-400" />
              </div>
              <p className="text-[11px] text-black/50 dark:text-white/50 border-t border-black/5 dark:border-white/5 pt-3">
                Mentors own these updates. Admin only reads the signal.
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="card p-5 space-y-5">
              <div>
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <BarChart3 size={15} className="text-emerald-500" /> Demand vs supply
                </h2>
                <p className="text-[11px] text-black/50 dark:text-white/50 mt-1">
                  Where student goals sit against mentor industry coverage
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-6">
                <DomainList
                  title="Student demand"
                  entries={topEntries(studentDomains)}
                  emptyText="No target domains recorded yet."
                />
                <DomainList
                  title="Mentor supply"
                  entries={topEntries(mentorIndustries)}
                  emptyText="No mentor industries recorded yet."
                />
              </div>
              <div className="border-t border-black/5 dark:border-white/5 pt-3">
                <p className="text-[11px] font-semibold text-black/60 dark:text-white/60">Coverage gaps</p>
                {coverageGaps.length ? (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {coverageGaps.map((domain) => (
                      <span
                        key={domain}
                        className="px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"
                      >
                        {domain}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-black/45 dark:text-white/45 mt-2">
                    No clear gaps in the recorded domains.
                  </p>
                )}
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-sm flex items-center gap-2">
                    <ClipboardList size={15} className="text-emerald-500" /> Recent progress reports
                  </h2>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mt-1">
                    Latest five updates from active pairs
                  </p>
                </div>
              </div>
              {recentReports.length ? (
                <div className="space-y-2">
                  {recentReports.map((report) => (
                    <div
                      key={report.id}
                      className="rounded-xl border border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.03] p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {report.goal_title || 'Progress update'}
                          </p>
                          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 truncate">
                            {report.student?.display_name || 'Student'} with{' '}
                            {report.mentor?.display_name || 'Mentor'}
                          </p>
                        </div>
                        <StatusPill status={report.overall_progress || ''} />
                      </div>
                      <div className="flex items-center justify-between gap-3 mt-2 text-[10px] text-black/45 dark:text-white/45">
                        <span>{titleCase(report.milestone || 'milestone')}</span>
                        <span>
                          {report.progress_percent != null ? `${report.progress_percent}%` : 'No score'}
                          {' · '}
                          {shortDate(report.created_at)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-black/10 dark:border-white/10 p-6 text-center">
                  <p className="text-xs text-black/50 dark:text-white/50">No progress reports have been recorded yet.</p>
                  <p className="text-[11px] text-black/40 dark:text-white/40 mt-1">
                    Once mentors submit updates, they will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-black/50 dark:text-white/50">
              Attendance counts only completed sessions confirmed by both sides. Coverage gaps compare student target domains with mentor industries.
            </p>
            <span className="text-[10px] font-mono text-black/40 dark:text-white/40 shrink-0">
              Snapshot {shortDate(summary.generated_at)}
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
