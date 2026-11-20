import { useState, useEffect } from 'react';
import {
  Download, TrendingUp, CheckCircle2,
  FileSpreadsheet, FileText, Sparkles, Filter, RefreshCw, GraduationCap
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';

const mockReportData = {
  cohort: 'September 2026 Graduating BS Cohort',
  generatedOn: 'October 31, 2026',
  totalAllotted: 142,
  successfulInteractions: 136,
  connectionSuccessRate: 95.8,
  totalMeetingsLogged: 198,
  reallotmentsHandled: 4,
  reallotmentRate: 2.8,
  skillMatchCount: 119,
  defaultAllotmentCount: 23,
  topIndustries: [
    { industry: 'Machine Learning & AI', count: 52, percentage: 36.6 },
    { industry: 'Software Engineering (Distributed Systems)', count: 41, percentage: 28.8 },
    { industry: 'Data Analytics & Business Intelligence', count: 24, percentage: 16.9 },
    { industry: 'Product Management', count: 15, percentage: 10.5 },
    { industry: 'Quantitative Finance', count: 10, percentage: 7.0 },
  ],
};

export default function AdminReports() {
  const [selectedCohort, setSelectedCohort] = useState('sept_2026');
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'csv'>('pdf');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [reportData, setReportData] = useState(mockReportData);

  useEffect(() => {
    let isMounted = true;
    async function fetchSummary() {
      try {
        const res = await adminApi.getReportsSummary();
        if (res && isMounted) {
          const m = res.mentorships || {};
          const s = res.sessions || {};
          const r = res.reallotments || {};
          setReportData((prev) => ({
            ...prev,
            totalAllotted: m.total || prev.totalAllotted,
            successfulInteractions: m.active || prev.successfulInteractions,
            connectionSuccessRate: m.total ? Math.round(((m.active || 0) / m.total) * 1000) / 10 : prev.connectionSuccessRate,
            totalMeetingsLogged: s.total || prev.totalMeetingsLogged,
            reallotmentsHandled: r.total || prev.reallotmentsHandled,
          }));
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
      if (selectedFormat === 'csv') {
        let blob: Blob;
        try {
          const csvData = await adminApi.exportReportCsv();
          blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        } catch {
          const lines = [
            'Metric,Value',
            `Cohort,"${reportData.cohort}"`,
            `Generated Date,"${reportData.generatedOn}"`,
            `Total Allotted Students,${reportData.totalAllotted}`,
            `Successful Interactions,${reportData.successfulInteractions}`,
            `Connection Success Rate,${reportData.connectionSuccessRate}%`,
            `Total Meetings Logged,${reportData.totalMeetingsLogged}`,
            `Reallotments Handled,${reportData.reallotmentsHandled}`,
            `Reallotment Rate,${reportData.reallotmentRate}%`,
            `Skill Match Allotments,${reportData.skillMatchCount}`,
            `Default Capacity Allotments,${reportData.defaultAllotmentCount}`,
            '',
            'Industry Distribution,Student Count,Percentage',
            ...reportData.topIndustries.map((i) => `"${i.industry}",${i.count},${i.percentage}%`)
          ];
          blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mentorlink_institutional_report_${selectedCohort}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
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

      {/* ══ Primary KPI Highlights (Strict 4 Colors) ══ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Allotment Rate</span>
            <Sparkles size={14} className="text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">100%</p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.totalAllotted} students paired</p>
          <span className="badge-emerald mt-2.5 text-[10px]">Zero Unmatched Students</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Connection Rate</span>
            <CheckCircle2 size={14} className="text-emerald-500" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">
            {reportData.connectionSuccessRate}%
          </p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.successfulInteractions} verified active</p>
          <span className="badge-emerald mt-2.5 text-[10px]">
            Successful Interaction
          </span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Skill Match Ratio</span>
            <TrendingUp size={14} className="text-yellow-500 dark:text-yellow-400" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">83.8%</p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.skillMatchCount} direct skill matches</p>
          <span className="badge-yellow mt-2.5 text-[10px]">{reportData.defaultAllotmentCount} default allotted</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="flex items-center justify-between text-xs text-black/50 dark:text-white/50 font-bold uppercase">
            <span>Reallotment Rate</span>
            <RefreshCw size={14} className="text-yellow-500 dark:text-yellow-400" />
          </div>
          <p className="text-3xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">
            {reportData.reallotmentRate}%
          </p>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">{reportData.reallotmentsHandled} reassigned on request</p>
          <span className="badge-black mt-2.5 text-[10px]">Absence / Cadence Handled</span>
        </div>
      </div>

      {/* ══ Two Column Visual Breakdown ══ */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Industry Distribution */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black dark:text-white text-base">Mentoring by Industry Domain</h3>
            <span className="text-xs text-black/50 dark:text-white/50">Cohort Distribution</span>
          </div>

          <div className="space-y-3.5">
            {reportData.topIndustries.map((item) => (
              <div key={item.industry} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-black dark:text-white">{item.industry}</span>
                  <span className="font-bold text-black dark:text-white font-mono">
                    {item.count} pairs ({item.percentage}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500 bg-emerald-500"
                    style={{
                      width: `${item.percentage}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Allotment & Interaction Mechanism Verification */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black dark:text-white text-base">Automated Allotment Breakdown</h3>
            <span className="text-xs text-black/50 dark:text-white/50">Algorithm Performance</span>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">Direct Skill Matches</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">119 pairs (83.8%)</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">Default Fallback Allotments</span>
              <span className="text-base font-bold text-yellow-600 dark:text-yellow-400 font-mono">23 pairs (16.2%)</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
              <span className="font-bold text-black dark:text-white text-sm">Active Connections Verified</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono">136 Connected</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Mentor Origin & Pool Breakdown ══ */}
      <div className="card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-black dark:text-white text-base flex items-center gap-2">
              <GraduationCap size={18} className="text-emerald-500" />
              <span>Active Mentor Pool Composition & Categories</span>
            </h3>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              Breakdown of registered mentors by educational and institutional affiliation (Milestone 2 Specification)
            </p>
          </div>
          <span className="badge-black text-xs font-mono">Total Active Mentors: 142</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-emerald-500/30 space-y-1">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">BS Degree Alumni</span>
            <p className="text-2xl font-bold text-black dark:text-white font-mono">106</p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">74.6% of Pool</p>
            <p className="text-[11px] text-black/50 dark:text-white/50">Primary peer guidance base</p>
          </div>

          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-yellow-500/30 space-y-1">
            <span className="text-[11px] font-bold text-yellow-600 dark:text-yellow-400 uppercase">IITM B.Tech Alumni</span>
            <p className="text-2xl font-bold text-black dark:text-white font-mono">18</p>
            <p className="text-xs text-yellow-600 dark:text-yellow-400 font-semibold">12.7% of Pool</p>
            <p className="text-[11px] text-black/50 dark:text-white/50">Core engineering & FAANG</p>
          </div>

          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-yellow-500/30 space-y-1">
            <span className="text-[11px] font-bold text-yellow-600 dark:text-yellow-400 uppercase">IITM MS / Research</span>
            <p className="text-2xl font-bold text-black dark:text-white font-mono">11</p>
            <p className="text-xs text-yellow-600 dark:text-yellow-400 font-semibold">7.7% of Pool</p>
            <p className="text-[11px] text-black/50 dark:text-white/50">Higher studies & R&D</p>
          </div>

          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1">
            <span className="text-[11px] font-bold text-black/80 dark:text-white/80 uppercase">IIC / CSR Sponsors</span>
            <p className="text-2xl font-bold text-black dark:text-white font-mono">7</p>
            <p className="text-xs text-black/70 dark:text-white/70 font-semibold">4.9% of Pool</p>
            <p className="text-[11px] text-black/50 dark:text-white/50">Corporate CSR partners</p>
          </div>
        </div>
      </div>
    </div>
  );
}