import { useEffect, useState } from 'react';
import { Download, BarChart3 } from 'lucide-react';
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

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live backend summary from `/api/v1/admin/reports/summary`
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
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-sm flex items-center gap-2">
            <BarChart3 size={16} className="text-emerald-500" /> Platform Summary
          </h2>
          <pre className="text-xs font-mono bg-black/5 dark:bg-white/5 p-4 rounded-xl overflow-x-auto">
            {JSON.stringify(summary, null, 2)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
