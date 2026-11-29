import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, UserCheck, GraduationCap, Link2, Sparkles, Download } from 'lucide-react';
import { adminApi, type AdminConnectionRow, type AdminParticipant } from '@/api/admin';

export default function AdminDashboard() {
  const [participants, setParticipants] = useState<AdminParticipant[]>([]);
  const [connections, setConnections] = useState<AdminConnectionRow[]>([]);
  const [health, setHealth] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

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

  const mentorsCount = participants.filter((u) => u.role === 'mentor').length;
  const studentsCount = participants.filter((u) => u.role === 'student').length;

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
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Oversight Dashboard</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live metrics from PostgreSQL (`mentorlink_db`)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleExport} className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <Download size={14} /> Export CSV
          </button>
          <Link to="/dashboard/admin/approvals" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
            <Sparkles size={14} /> Auto-Allotment
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <Users size={18} className="text-emerald-500" />
          <p className="text-2xl font-bold mt-2 font-mono">{participants.length}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Total Users</p>
        </div>
        <div className="card p-5">
          <UserCheck size={18} className="text-emerald-500" />
          <p className="text-2xl font-bold mt-2 font-mono">{mentorsCount}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Mentors</p>
        </div>
        <div className="card p-5">
          <GraduationCap size={18} className="text-emerald-500" />
          <p className="text-2xl font-bold mt-2 font-mono">{studentsCount}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Students</p>
        </div>
        <div className="card p-5">
          <Link2 size={18} className="text-emerald-500" />
          <p className="text-2xl font-bold mt-2 font-mono">{health.active || 0}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Active Pairings</p>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base">Recent Connections</h2>
          <Link to="/dashboard/admin/connections" className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            View all
          </Link>
        </div>

        {loading ? (
          <p className="text-xs text-black/50 dark:text-white/50">Loading...</p>
        ) : connections.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No active connections yet.</p>
        ) : (
          <div className="space-y-2">
            {connections.slice(0, 5).map((row) => (
              <div key={row.relationship.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between text-xs">
                <span>
                  <strong>{row.student?.display_name}</strong> → <strong>{row.mentor?.display_name}</strong>
                </span>
                <span className="badge-emerald text-[10px]">{row.relationship.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
