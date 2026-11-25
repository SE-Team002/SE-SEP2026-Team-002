import { useState, useEffect } from 'react';
import {
  TrendingUp, CheckCircle2,
  FileSpreadsheet, FileText, Sparkles, Filter, RefreshCw, GraduationCap, ClipboardCheck
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';

interface IndustrySlice {
  industry: string;
  count: number;
  percentage: number;
}

interface ReportMetrics {
  cohort: string;
  generatedOn: string;
  totalStudents: number;
  pairedStudents: number;
  activeConnections: number;
  connectionSuccessRate: number;
  totalMeetingsLogged: number;
  feedbackLoggedSessions: number;
  reallotmentsHandled: number;
  progressReportsTotal: number;
  progressOnTrack: number;
  progressNeedsAttention: number;
  progressExcellent: number;
  mentorPoolTotal: number;
  mentorCategories: {
    bs_alumni: number;
    btech_alumni: number;
    ms_alumni: number;
    iic_csr_sponsor: number;
  };
  topIndustries: IndustrySlice[];
}

const emptyReportData: ReportMetrics = {
  cohort: 'Active IITM BS Cohort',
  generatedOn: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
  totalStudents: 0,
  pairedStudents: 0,
  activeConnections: 0,
  connectionSuccessRate: 0,
  totalMeetingsLogged: 0,
  feedbackLoggedSessions: 0,
  reallotmentsHandled: 0,
  progressReportsTotal: 0,
  progressOnTrack: 0,
  progressNeedsAttention: 0,
  progressExcellent: 0,
  mentorPoolTotal: 0,
  mentorCategories: {
    bs_alumni: 0,
    btech_alumni: 0,
    ms_alumni: 0,
    iic_csr_sponsor: 0,
  },
  topIndustries: [],
};

export default function AdminReports() {
  const [selectedCohort, setSelectedCohort] = useState('sept_2026');
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'csv'>('csv');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [reportData, setReportData] = useState<ReportMetrics>(emptyReportData);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [sessionFeedback, setSessionFeedback] = useState<any[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function fetchSummary() {
      try {
        const [summary, stats, mentors, reallots, progRes] = await Promise.all([
          adminApi.getReportsSummary().catch(() => null),
          adminApi.getStats().catch(() => null),
          adminApi.getAllMentors().catch(() => []),
          adminApi.getReallotmentRequests().catch(() => []),
          adminApi.getProgressReports().catch(() => null),
        ]);

        if (!isMounted) return;

        const participation = summary?.participation || {};
        const connHealth = summary?.connection_health || {};
        const sess = summary?.sessions || {};
        const prog = summary?.progress_reports || {};
        const indMap: Record<string, number> = summary?.domain_breakdown?.mentor_industries || {};
        const totalIndCount = Object.values(indMap).reduce((sum, n) => sum + Number(n || 0), 0);
        const topIndustries: IndustrySlice[] = Object.entries(indMap).map(([industry, count]) => ({
          industry,
          count: Number(count || 0),
          percentage: totalIndCount > 0 ? Math.round((Number(count || 0) / totalIndCount) * 1000) / 10 : 0,
        }));

        const mentorList = Array.isArray(mentors) ? mentors : [];
        const cats = { bs_alumni: 0, btech_alumni: 0, ms_alumni: 0, iic_csr_sponsor: 0 };
        for (const m of mentorList) {
          const c = (m.category || 'bs_alumni') as keyof typeof cats;
          if (c in cats) cats[c] += 1;
        }

        const totalRel =
          (connHealth.active || 0) +
          (connHealth.completed || 0) +
          (connHealth.pending || 0) +
          (connHealth.paused || 0) +
          (connHealth.cancelled || 0);
        const activeCount = connHealth.active || 0;
        const successRate = totalRel > 0 ? Math.round(((activeCount + (connHealth.completed || 0)) / totalRel) * 1000) / 10 : 0;

        setReportData({
          cohort: 'Active IITM BS Cohort',
          generatedOn: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
          totalStudents: participation.total_students || stats?.role_counts?.student || 0,
          pairedStudents: participation.students_with_active_mentor || 0,
          activeConnections: activeCount,
          connectionSuccessRate: successRate,
          totalMeetingsLogged: sess.total || stats?.sessions?.total || 0,
          feedbackLoggedSessions: sess.feedback_logged || 0,
          reallotmentsHandled: Array.isArray(reallots) ? reallots.length : 0,
          progressReportsTotal: prog.total || 0,
          progressOnTrack: prog.on_track || 0,
          progressNeedsAttention: prog.needs_attention || 0,
          progressExcellent: prog.excellent || 0,
          mentorPoolTotal: participation.total_mentors || mentorList.length,
          mentorCategories: cats,
          topIndustries,
        });

        if (progRes) {
          setRecentReports(Array.isArray(progRes.reports) ? progRes.reports : []);
          setSessionFeedback(Array.isArray(progRes.session_feedback) ? progRes.session_feedback : []);
        }
      } catch (err) {
        console.warn('Could not load report summary from backend', err);
      }
    }
    fetchSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleGenerateReport() {
    setIsExporting(true);
    try {
      const csvData = await adminApi.exportReportCsv();
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mentorlink_institutional_report_${selectedCohort}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (err) {
      console.warn('Could not export CSV report from backend', err);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge-emerald text-[10px] font-bold">Tertiary Analytics Portal</span>
            <span className="text-xs text-black/50 dark:text-white/50 font-medium">• IIC & Academic Leadership</span>
          </div>
          <h1 id="executive-summary" className="text-2xl font-bold text-black dark:text-white mt-1 tracking-tight">Executive Summary</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Generate and export official institutional reports verifying student-alumni mentoring participation and interaction outcomes.
          </p>
        </div>

        {/* Generate Report Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleGenerateReport}
            disabled={isExporting}
            className="btn-primary text-xs px-5 py-2.5 flex items-center gap-2 shadow-xs cursor-pointer"
          >
            {selectedFormat === 'pdf' ? <FileText size={15} /> : <FileSpreadsheet size={15} />}
            <span>{isExporting ? 'Generating…' : 'Generate & Export Report'}</span>
          </button>
        </div>
      </div>

      {exportSuccess && (
        <div className="card p-4 flex items-center gap-3 border border-emerald-500/40 text-black dark:text-white animate-in fade-in">
          <CheckCircle2 size={18} className="text-emerald-500" />
          <p className="text-xs font-semibold">
            Report generated successfully! Download initiated for {reportData.cohort}.
          </p>
        </div>
      )}

      {/* ══ Report Controls Card ══ */}
      <div className="card p-6">
        <h2 className="text-base font-bold text-black dark:text-white mb-4 flex items-center gap-2">
          <Filter size={16} className="text-emerald-500" />
          <span>Report Parameters & Scope</span>
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Target Student Cohort</label>
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className="input text-xs"
            >
              <option value="sept_2026" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">September 2026 Graduating Cohort</option>
              <option value="may_2026" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">May 2026 Diploma Level Cohort</option>
              <option value="all_active" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">All Active Mentorship Cohorts</option>
            </select>
          </div>

          <div>
            <label className="label">Report Scope</label>
            <select className="input text-xs">
              <option className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Full Ecosystem & Interaction Audit</option>
              <option className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Connection Success Rate & Meetings Log</option>
              <option className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Skill Matching vs Default Allotment Efficiency</option>
              <option className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Mentor Reallotment & Absence Resolution Audit</option>
            </select>
          </div>

          <div>
            <label className="label">Export File Format</label>
            <div className="grid grid-cols-2 gap-2 mt-0.5">
              <button
                type="button"
                onClick={() => setSelectedFormat('pdf')}
                className={cn(
                  'rounded-xl py-2 px-3 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer',
                  selectedFormat === 'pdf'
                    ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                    : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
                )}
              >
                <FileText size={14} /> PDF Document
              </button>
              <button
                type="button"
                onClick={() => setSelectedFormat('csv')}
                className={cn(
                  'rounded-xl py-2 px-3 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer',
                  selectedFormat === 'csv'
                    ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                    : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
                )}
              >
                <FileSpreadsheet size={14} /> CSV / Excel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Primary KPI Highlights ══ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Paired Students</span>
            <Sparkles size={14} className="text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{reportData.pairedStudents}</p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">of {reportData.totalStudents} registered</p>
          <span className="badge-emerald mt-2.5 text-[10px]">Live Backend Count</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Connection Rate</span>
            <CheckCircle2 size={14} className="text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">
            {reportData.connectionSuccessRate}%
          </p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.activeConnections} active matches</p>
          <span className="badge-emerald mt-2.5 text-[10px]">Verified Pairings</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Sessions Logged</span>
            <TrendingUp size={14} className="text-yellow-500 dark:text-yellow-400" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{reportData.totalMeetingsLogged}</p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.feedbackLoggedSessions} with mentor feedback</p>
          <span className="badge-yellow mt-2.5 text-[10px]">{reportData.progressReportsTotal} progress reports</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Reallotments</span>
            <RefreshCw size={14} className="text-yellow-500 dark:text-yellow-400" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">
            {reportData.reallotmentsHandled}
          </p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">requests submitted</p>
          <span className="badge-black mt-2.5 text-[10px]">Admin Monitored</span>
        </div>
      </div>

      {/* ══ Two Column Visual Breakdown ══ */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Industry Distribution */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black dark:text-white text-base">Mentoring by Industry Domain</h3>
            <span className="text-xs text-black/50 dark:text-white/50">Live Distribution</span>
          </div>

          <div className="space-y-3.5">
            {reportData.topIndustries.length === 0 ? (
              <p className="text-xs text-black/50 dark:text-white/50 py-4">No mentor industry records logged yet.</p>
            ) : (
              reportData.topIndustries.map((item) => (
                <div key={item.industry} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-black dark:text-white">{item.industry}</span>
                    <span className="font-bold text-black dark:text-white font-mono">
                      {item.count} mentors ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500 bg-emerald-500"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Qualitative Progress Breakdown (Phase 4) */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black dark:text-white text-base">Qualitative Progress Summary</h3>
            <span className="text-xs text-black/50 dark:text-white/50">Non-Rating Policy</span>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">Excellent Progress</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">{reportData.progressExcellent}</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">On Track</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">{reportData.progressOnTrack}</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">Needs Attention</span>
              <span className="text-base font-bold text-yellow-600 dark:text-yellow-400 font-mono">{reportData.progressNeedsAttention}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Qualitative Progress Reports & Feedback Logs (Phase 4) ══ */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-black dark:text-white text-base flex items-center gap-2">
            <ClipboardCheck size={17} className="text-emerald-500" />
            <span>Recent Qualitative Progress Reports &amp; Session Feedback</span>
          </h3>
          <span className="badge-emerald text-[10px] font-mono">{recentReports.length} Reports</span>
        </div>

        {recentReports.length === 0 && sessionFeedback.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50 py-4">No mentor progress reports or session feedback recorded yet.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {recentReports.slice(0, 6).map((rep) => (
              <div key={rep.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-black dark:text-white">
                    {rep.student?.display_name || 'Student'} &larr; {rep.mentor?.display_name || 'Mentor'}
                  </span>
                  <span className={rep.overall_progress === 'needs_attention' ? 'badge-yellow text-[10px]' : 'badge-emerald text-[10px]'}>
                    {(rep.overall_progress || 'on_track').replace('_', ' ')}
                  </span>
                </div>
                <p className="text-black/80 dark:text-white/80"><strong>Goals Achieved:</strong> {rep.goals_achieved}</p>
                <p className="text-black/65 dark:text-white/65"><strong>Recommendation:</strong> {rep.recommendation}</p>
              </div>
            ))}
            {sessionFeedback.slice(0, 4).map((sess) => (
              <div key={sess.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-yellow-500/20 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-black dark:text-white">
                    Session: {sess.topic}
                  </span>
                  <span className="badge-black text-[10px]">Feedback</span>
                </div>
                <p className="text-black/60 dark:text-white/60 text-[11px]">
                  {sess.mentor?.display_name || 'Mentor'} &rarr; {sess.student?.display_name || 'Student'}
                </p>
                <p className="text-black/80 dark:text-white/80">{sess.mentor_feedback}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ══ Mentor Origin & Pool Breakdown ══ */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-black dark:text-white text-base flex items-center gap-2">
              <GraduationCap size={18} className="text-emerald-500" />
              <span>Active Mentor Pool Composition &amp; Categories</span>
            </h3>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              Live registered mentors by educational and institutional affiliation
            </p>
          </div>
          <span className="badge-black text-xs font-mono">Total Active Mentors: {reportData.mentorPoolTotal}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          {[
            { label: 'BS Degree Alumni', key: 'bs_alumni' as const, note: 'Primary peer guidance base', cls: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400' },
            { label: 'IITM B.Tech Alumni', key: 'btech_alumni' as const, note: 'Core engineering mentors', cls: 'border-yellow-500/30 text-yellow-600 dark:text-yellow-400' },
            { label: 'IITM MS / Research', key: 'ms_alumni' as const, note: 'Higher studies & R&D', cls: 'border-yellow-500/30 text-yellow-600 dark:text-yellow-400' },
            { label: 'IIC / CSR Sponsors', key: 'iic_csr_sponsor' as const, note: 'Corporate CSR partners', cls: 'border-black/10 dark:border-white/10 text-black/80 dark:text-white/80' },
          ].map((item) => {
            const count = reportData.mentorCategories[item.key];
            const pct = reportData.mentorPoolTotal > 0 ? ((count / reportData.mentorPoolTotal) * 100).toFixed(1) : '0.0';
            return (
              <div key={item.key} className={`p-4 rounded-2xl bg-black/5 dark:bg-white/5 border ${item.cls.split(' ')[0]} space-y-1`}>
                <span className={`text-[11px] font-bold uppercase ${item.cls.split(' ').slice(1).join(' ')}`}>{item.label}</span>
                <p className="text-2xl font-bold text-black dark:text-white font-mono">{count}</p>
                <p className={`text-xs font-semibold ${item.cls.split(' ').slice(1).join(' ')}`}>{pct}% of Pool</p>
                <p className="text-[11px] text-black/50 dark:text-white/50">{item.note}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}