import { useEffect, useState } from 'react';
import { CheckCircle2, Search, Download } from 'lucide-react';
import { adminApi, type AdminConnectionRow } from '@/api/admin';
import { downloadCsv } from '@/utils/csv';

export default function AdminConnections() {
  const [connections, setConnections] = useState<AdminConnectionRow[]>([]);
  const [health, setHealth] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getConnections()
      .then((res) => {
        setConnections(res.connections || []);
        setHealth(res.connection_health || {});
      })
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Unable to load connections.'))
      .finally(() => setLoading(false));
  }, []);

  function handleExportCsv() {
    const rows: unknown[][] = [
      [
        'relationship_id',
        'student',
        'student_email',
        'mentor',
        'mentor_email',
        'status',
        'sessions_total',
        'sessions_completed',
        'last_session_at',
      ],
      ...connections.map((row) => [
        row.relationship.id,
        row.student?.display_name || '',
        row.student?.email || '',
        row.mentor?.display_name || '',
        row.mentor?.email || '',
        row.relationship.status,
        row.session_summary?.total || 0,
        row.session_summary?.completed || 0,
        row.last_session_at || '',
      ]),
    ];

    try {
      downloadCsv('allotments.csv', rows);
    } catch {
      setError('Failed to export CSV.');
    }
  }

  const visible = connections.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [
      c.student?.display_name || '',
      c.student?.email || '',
      c.mentor?.display_name || '',
      c.mentor?.email || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentorship Connections</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Active: {health.active || 0} · Completed: {health.completed || 0} · Paused: {health.paused || 0}
          </p>
        </div>
        <button type="button" onClick={handleExportCsv} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 shrink-0">
          <Download size={14} /> Export CSV
        </button>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      <div className="card p-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student or mentor..."
            className="input pl-9 text-xs"
          />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                {['Student', 'Mentor', 'Sessions', 'Status'].map((h) => (
                  <th key={h} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    Loading connections...
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    No mentorship connections found.
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr key={row.relationship.id} className="hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="px-5 py-3.5">
                      <p className="font-bold">{row.student?.display_name || 'Student'}</p>
                      <p className="text-[11px] text-black/50 dark:text-white/50 font-mono">{row.student?.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold">{row.mentor?.display_name || 'Mentor'}</p>
                      <p className="text-[11px] text-black/50 dark:text-white/50">
                        {row.mentor?.current_role} {row.mentor?.company ? `· ${row.mentor.company}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-mono">
                      {row.session_summary.completed}/{row.session_summary.total}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="badge-emerald text-[10px] inline-flex items-center gap-1">
                        <CheckCircle2 size={11} /> {row.relationship.status}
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
