import { useState } from 'react';
import {
  Download, TrendingUp, CheckCircle2,
  FileSpreadsheet, FileText, Sparkles, Filter, RefreshCw, GraduationCap
} from 'lucide-react';
import { cn } from '@/utils/cn';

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
  monthlyProgression: [
    { month: 'August', allotments: 28, verifiedConnections: 26 },
    { month: 'September', allotments: 56, verifiedConnections: 54 },
    { month: 'October', allotments: 58, verifiedConnections: 56 },
  ],
};

export default function AdminReports() {
  const [selectedCohort, setSelectedCohort] = useState('sept_2026');
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'csv'>('pdf');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  function handleGenerateReport() {
    setIsExporting(true);
    setTimeout(() => {
      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    }, 700);
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge bg-black text-white text-[10px] font-bold">Tertiary Analytics Portal</span>
            <span className="text-xs text-zinc-500 font-semibold">• IIC & Academic Leadership</span>
          </div>
          <h1 className="text-2xl font-extrabold text-black mt-1">Program Reports & Ecosystem Insights</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Generate and export official institutional reports verifying student-alumni mentoring participation and interaction outcomes.
          </p>
        </div>

        {/* Generate Report Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleGenerateReport}
            disabled={isExporting}
            className="btn-primary text-sm px-5 py-2.5 flex items-center gap-2"
          >
            {selectedFormat === 'pdf' ? <FileText size={16} /> : <FileSpreadsheet size={16} />}
            {isExporting ? 'Generating…' : 'Generate & Export Report'}
          </button>
        </div>
      </div>

      {exportSuccess && (
        <div className="p-4 rounded-2xl flex items-center gap-3 bg-zinc-100 border border-zinc-300 text-black">
          <CheckCircle2 size={18} className="text-black" />
          <p className="text-sm font-semibold">
            Report generated successfully! Download initiated for {mockReportData.cohort}.
          </p>
        </div>
      )}

      {/* Report Controls Card */}
      <div className="card p-6 bg-white border border-zinc-200">
        <h2 className="text-base font-bold text-black mb-4 flex items-center gap-2">
          <Filter size={16} className="text-black" />
          Report Parameters & Scope
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Target Student Cohort</label>
            <select
              value={selectedCohort}
              onChange={(e) => setSelectedCohort(e.target.value)}
              className="input"
            >
              <option value="sept_2026">September 2026 Graduating Cohort</option>
              <option value="may_2026">May 2026 Diploma Level Cohort</option>
              <option value="all_active">All Active Mentorship Cohorts</option>
            </select>
          </div>

          <div>
            <label className="label">Report Scope</label>
            <select className="input">
              <option>Full Ecosystem & Interaction Audit</option>
              <option>Connection Success Rate & Meetings Log</option>
              <option>Skill Matching vs Default Allotment Efficiency</option>
              <option>Mentor Reallotment & Absence Resolution Audit</option>
            </select>
          </div>

          <div>
            <label className="label">Export File Format</label>
            <div className="grid grid-cols-2 gap-2 mt-0.5">
              <button
                type="button"
                onClick={() => setSelectedFormat('pdf')}
                className={cn(
                  'rounded-xl py-2 px-3 text-xs font-bold transition flex items-center justify-center gap-1.5',
                  selectedFormat === 'pdf'
                    ? 'bg-black text-white shadow-sm'
                    : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
                )}
              >
                <FileText size={14} /> PDF Document
              </button>
              <button
                type="button"
                onClick={() => setSelectedFormat('csv')}
                className={cn(
                  'rounded-xl py-2 px-3 text-xs font-bold transition flex items-center justify-center gap-1.5',
                  selectedFormat === 'csv'
                    ? 'bg-black text-white shadow-sm'
                    : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
                )}
              >
                <FileSpreadsheet size={14} /> CSV / Excel
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Primary KPI Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-bold uppercase">
            <span>Allotment Rate</span>
            <Sparkles size={14} className="text-black" />
          </div>
          <p className="text-3xl font-extrabold text-black mt-1">100%</p>
          <p className="text-xs text-zinc-600">{mockReportData.totalAllotted} students paired</p>
          <span className="badge bg-black text-white mt-2 text-[10px]">Zero Unmatched Students</span>
        </div>

        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-bold uppercase">
            <span>Connection Rate</span>
            <CheckCircle2 size={14} className="text-black" />
          </div>
          <p className="text-3xl font-extrabold text-black mt-1">
            {mockReportData.connectionSuccessRate}%
          </p>
          <p className="text-xs text-zinc-600">{mockReportData.successfulInteractions} verified active</p>
          <span className="badge bg-zinc-100 text-black border border-zinc-300 mt-2 text-[10px]">
            Successful Interaction
          </span>
        </div>

        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-bold uppercase">
            <span>Skill Match Ratio</span>
            <TrendingUp size={14} className="text-black" />
          </div>
          <p className="text-3xl font-extrabold text-black mt-1">83.8%</p>
          <p className="text-xs text-zinc-600">{mockReportData.skillMatchCount} direct skill matches</p>
          <span className="badge bg-zinc-100 text-zinc-700 border border-zinc-300 mt-2 text-[10px]">{mockReportData.defaultAllotmentCount} default allotted</span>
        </div>

        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-bold uppercase">
            <span>Reallotment Rate</span>
            <RefreshCw size={14} className="text-black" />
          </div>
          <p className="text-3xl font-extrabold text-black mt-1">
            {mockReportData.reallotmentRate}%
          </p>
          <p className="text-xs text-zinc-600">{mockReportData.reallotmentsHandled} reassigned on request</p>
          <span className="badge bg-zinc-100 text-black border border-zinc-300 mt-2 text-[10px]">Absence / Cadence Handled</span>
        </div>
      </div>

      {/* Two Column Visual Breakdown */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Industry Distribution */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black text-base">Mentoring by Industry Domain</h3>
            <span className="text-xs text-zinc-500">Cohort Distribution</span>
          </div>

          <div className="space-y-3.5">
            {mockReportData.topIndustries.map((item) => (
              <div key={item.industry} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-black">{item.industry}</span>
                  <span className="font-bold text-black">
                    {item.count} pairs ({item.percentage}%)
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden bg-zinc-100 border border-zinc-200">
                  <div
                    className="h-full rounded-full transition-all duration-500 bg-black"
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
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-black text-base">Automated Allotment Breakdown</h3>
            <span className="text-xs text-zinc-500">Algorithm Performance</span>
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-2xl flex items-center justify-between bg-zinc-50 border border-zinc-200">
              <span className="font-bold text-black text-sm">Direct Skill Matches</span>
              <span className="text-base font-extrabold text-black">119 pairs (83.8%)</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-zinc-50 border border-zinc-200">
              <span className="font-bold text-black text-sm">Default Fallback Allotments</span>
              <span className="text-base font-extrabold text-black">23 pairs (16.2%)</span>
            </div>

            <div className="p-4 rounded-2xl flex items-center justify-between bg-zinc-50 border border-zinc-200">
              <span className="font-bold text-black text-sm">Active Connections Verified</span>
              <span className="text-base font-extrabold text-black">136 Connected</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mentor Origin & Pool Breakdown */}
      <div className="card p-6 space-y-4 bg-white border border-zinc-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-black text-base flex items-center gap-2">
              <GraduationCap size={18} className="text-black" />
              Active Mentor Pool Composition & Categories
            </h3>
            <p className="text-xs text-zinc-600 mt-0.5">
              Breakdown of registered mentors by educational and institutional affiliation
            </p>
          </div>
          <span className="badge bg-black text-white text-xs">Total Active Mentors: 142</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1">
            <span className="text-[11px] font-bold text-black uppercase">BS Degree Alumni</span>
            <p className="text-2xl font-extrabold text-black">106</p>
            <p className="text-xs text-black font-semibold">74.6% of Pool</p>
            <p className="text-[11px] text-zinc-500">Primary peer guidance base</p>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1">
            <span className="text-[11px] font-bold text-black uppercase">IITM B.Tech Alumni</span>
            <p className="text-2xl font-extrabold text-black">18</p>
            <p className="text-xs text-black font-semibold">12.7% of Pool</p>
            <p className="text-[11px] text-zinc-500">Core engineering & FAANG</p>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1">
            <span className="text-[11px] font-bold text-black uppercase">IITM MS / Research</span>
            <p className="text-2xl font-extrabold text-black">11</p>
            <p className="text-xs text-black font-semibold">7.7% of Pool</p>
            <p className="text-[11px] text-zinc-500">Higher studies & R&D</p>
          </div>

          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1">
            <span className="text-[11px] font-bold text-black uppercase">IIC / CSR Sponsors</span>
            <p className="text-2xl font-extrabold text-black">7</p>
            <p className="text-xs text-black font-semibold">4.9% of Pool</p>
            <p className="text-[11px] text-zinc-500">Corporate CSR partners</p>
          </div>
        </div>
      </div>
    </div>
  );
}
