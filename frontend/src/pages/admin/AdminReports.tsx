import { useEffect, useState } from 'react';
import { Download, BarChart3, Users, Link2, Calendar, CheckCircle2 } from 'lucide-react';
import { adminApi } from '@/api/admin';

export default function AdminReports() {
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getReportsSummary()
      .then((data) => setSummary(data))
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Unable to load reports summary.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleExport() {
    try {
      const blob = await adminApi.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mentorlink_participants.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download CSV export.');
    }
  }

  const participation = (summary?.participation as Record<string, number> | undefined) || {};
  const newUsers = (summary?.new_users as Record<string, number> | undefined) || {};
  const connectionHealth = (summary?.connection_health as Record<string, number> | undefined) || {};
  const sessions = (summary?.sessions as Record<string, number> | undefined) || {};
  const totalUsers = (participation.total_students ?? 0) + (participation.total_mentors ?? 0);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live platform metrics and participant CSV export
          </p>
        </div>
        <button type="button" onClick={handleExport} className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
          <Download size={14} /> Export Participants CSV
        </button>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">Loading report summary...</div>
      ) : summary ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5">
              <Users size={18} className="text-emerald-500" />
              <p className="text-2xl font-bold font-mono mt-2">{totalUsers}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Students &amp; Mentors</p>
            </div>
            <div className="card p-5">
              <Link2 size={18} className="text-emerald-500" />
              <p className="text-2xl font-bold font-mono mt-2">{connectionHealth.active ?? 0}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Active Mentorships</p>
            </div>
            <div className="card p-5">
              <Calendar size={18} className="text-emerald-500" />
              <p className="text-2xl font-bold font-mono mt-2">{sessions.total ?? 0}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Total Sessions</p>
            </div>
            <div className="card p-5">
              <CheckCircle2 size={18} className="text-emerald-500" />
              <p className="text-2xl font-bold font-mono mt-2">{sessions.completed ?? 0}</p>
              <p className="text-xs text-black/50 dark:text-white/50">Completed Sessions</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="card p-5 space-y-3">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <BarChart3 size={15} className="text-emerald-500" /> Participation &amp; New Users
              </h2>
              <div className="space-y-2 text-xs">
                {Object.entries({ ...participation, new_users_total: newUsers.total ?? 0 }).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
                    <span className="capitalize text-black/70 dark:text-white/70">{key.replace(/_/g, ' ')}</span>
                    <span className="font-mono font-bold">{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-5 space-y-3">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <Link2 size={15} className="text-emerald-500" /> Mentorship Lifecycle
              </h2>
              <div className="space-y-2 text-xs">
                {Object.entries(connectionHealth).map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between py-1 border-b border-black/5 dark:border-white/5">
                    <span className="capitalize text-black/70 dark:text-white/70">{key.replace(/_/g, ' ')}</span>
                    <span className="font-mono font-bold">{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
