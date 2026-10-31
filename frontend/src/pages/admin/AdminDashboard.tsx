import { Link } from 'react-router-dom';
import {
  Users, CheckCircle2, TrendingUp, MessageSquare, ArrowRight, Download, RefreshCw
} from 'lucide-react';

const mockOverview = {
  totalStudents: 142,
  totalMentors: 38,
  totalAllotments: 142,
  successfulConnections: 136,
  totalMeetingsLogged: 198,
  activeEngagementRate: 97.2,
  reallotmentsHandled: 4,
  skillMatchedPercentage: 84,
  defaultAllottedPercentage: 16,
};

const recentConnections = [
  {
    id: '1',
    student: 'Aman Sagar (23F3001369)',
    mentor: 'Rahul Verma (ML Engineer, Google)',
    allotmentType: 'Skill Matched (96%)',
    interactionStatus: 'verified_active',
    lastSync: 'Oct 30, 2026',
    statusLabel: 'Connection Active • 4 Sessions Held',
  },
  {
    id: '2',
    student: 'Priya Singh (23F2001200)',
    mentor: 'Sneha Kulkarni (SWE II, Microsoft)',
    allotmentType: 'Skill Matched (91%)',
    interactionStatus: 'verified_active',
    lastSync: 'Oct 29, 2026',
    statusLabel: 'Connection Active • 2 Sessions Held',
  },
  {
    id: '3',
    student: 'Rohan Das (22F3000111)',
    mentor: 'Arjun Mehta (Data Scientist, PhonePe)',
    allotmentType: 'Default Allotted',
    interactionStatus: 'verified_active',
    lastSync: 'Oct 28, 2026',
    statusLabel: 'Connection Active • 1 Session Held',
  },
  {
    id: '4',
    student: 'Meena Rajan (23F1001500)',
    mentor: 'Priya Nair (PM, Swiggy)',
    allotmentType: 'Skill Matched (89%)',
    interactionStatus: 'awaiting_first_meeting',
    lastSync: 'Allotted recently',
    statusLabel: 'Session 1 Scheduled',
  },
];

export default function AdminDashboard() {
  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black">Ecosystem Monitor</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            1:1 Mentorship Operations • IITM BS Degree
          </p>
        </div>

        <Link
          to="/admin/reports"
          className="btn-primary text-sm px-4 py-2 flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <Download size={15} /> Export Reports
        </Link>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          {
            icon: Users,
            label: 'Allotted Students',
            value: mockOverview.totalStudents,
            sub: '100% paired',
          },
          {
            icon: CheckCircle2,
            label: 'Active Connections',
            value: mockOverview.successfulConnections,
            sub: 'Verified interaction',
          },
          {
            icon: MessageSquare,
            label: 'Sessions Logged',
            value: mockOverview.totalMeetingsLogged,
            sub: 'Across cohorts',
          },
          {
            icon: TrendingUp,
            label: 'Engagement Rate',
            value: `${mockOverview.activeEngagementRate}%`,
            sub: `${mockOverview.reallotmentsHandled} reallotments`,
          },
        ].map(({ icon: Icon, label, value, sub }) => (
          <div key={label} className="stat-card hover-lift bg-white border border-zinc-200">
            <div className="flex items-center justify-between">
              <Icon size={18} className="text-black" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Live</span>
            </div>
            <p className="text-2xl font-extrabold text-black mt-2">{value}</p>
            <p className="text-xs font-semibold text-zinc-700">{label}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Reallotment Requests Action Alert */}
      <div className="p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50 border border-zinc-300">
        <div className="flex items-center gap-3">
          <RefreshCw size={18} className="text-black shrink-0" />
          <div>
            <h3 className="font-bold text-black text-sm">
              2 Student Reallotment Requests Pending Review
            </h3>
            <p className="text-xs text-zinc-600">
              Students have cited reasons requesting a change of mentor.
            </p>
          </div>
        </div>

        <Link
          to="/admin/requests"
          className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0 self-start sm:self-auto font-bold"
        >
          Review Requests <ArrowRight size={13} />
        </Link>
      </div>

      {/* Recent Connections & Interaction Verification */}
      <div className="card p-6 bg-white border border-zinc-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-black">Live Allotment Tracker</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Recent pairings and interaction health
            </p>
          </div>
          <Link
            to="/admin/connections"
            className="text-xs font-bold text-black underline hover:text-zinc-600 flex items-center gap-1 transition"
          >
            View All <ArrowRight size={13} />
          </Link>
        </div>

        <div className="space-y-3">
          {recentConnections.map((conn) => {
            const isInteracted = conn.interactionStatus === 'verified_active';
            return (
              <div
                key={conn.id}
                className="p-3.5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 transition bg-zinc-50 border border-zinc-200"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-sm">
                    <span className="font-bold text-black">{conn.student}</span>
                    <span className="text-zinc-400 font-bold">⟷</span>
                    <span className="font-bold text-black">{conn.mentor}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <span className="badge bg-black text-white text-[10px]">{conn.allotmentType}</span>
                    <span>•</span>
                    <span>Last sync: {conn.lastSync}</span>
                  </div>
                </div>

                <span className="rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5 shrink-0 self-start md:self-auto bg-zinc-100 border border-zinc-300 text-black">
                  <CheckCircle2 size={12} className="text-black" />
                  {conn.statusLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
