import { useEffect, useState } from 'react';
import { Search, Users, GraduationCap, UserCheck } from 'lucide-react';
import { adminApi, type AdminParticipant } from '@/api/admin';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import type { StudentDetails } from '@/api/students';

type RoleFilter = 'all' | 'student' | 'mentor';

export default function AdminUsers() {
  const [users, setUsers] = useState<AdminParticipant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [profileStudent, setProfileStudent] = useState<StudentDetails | null>(null);

  useEffect(() => {
    adminApi
      .getAllUsers()
      .then((list) => setUsers(list))
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Unable to load users.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter(
    (u) =>
      (u.display_name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase())) &&
      (roleFilter === 'all' || u.role === roleFilter),
  );

  const studentCount = users.filter((u) => u.role === 'student').length;
  const mentorCount = users.filter((u) => u.role === 'mentor').length;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Directory</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Browse registered students, mentors, and admins
        </p>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <GraduationCap size={20} />
          </div>
          <p className="text-2xl font-bold mt-3 font-mono tracking-tight">{studentCount}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Students</p>
        </div>
        <div className="card p-5">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <UserCheck size={20} />
          </div>
          <p className="text-2xl font-bold mt-3 font-mono tracking-tight">{mentorCount}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Mentors</p>
        </div>
        <div className="card p-5">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <Users size={20} />
          </div>
          <p className="text-2xl font-bold mt-3 font-mono tracking-tight">{users.length}</p>
          <p className="text-xs text-black/50 dark:text-white/50">Total Accounts</p>
        </div>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="input pl-9 text-xs"
          />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'student', 'mentor'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={roleFilter === r ? 'btn-primary text-xs px-3 py-1.5' : 'btn-secondary text-xs px-3 py-1.5'}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                {['Name', 'Email', 'Role', 'Status'].map((h) => (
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
                    Loading accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    No accounts match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-black/5 dark:hover:bg-white/5">
                    <td className="px-5 py-3 font-semibold">
                      {u.role === 'student' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setProfileStudent({
                              ...(u.student_profile || {}),
                              id: u.id,
                              display_name: u.display_name,
                              email: u.email,
                            })
                          }
                          className="font-semibold hover:underline text-left"
                        >
                          {u.display_name}
                        </button>
                      ) : (
                        u.display_name
                      )}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px]">{u.email}</td>
                    <td className="px-5 py-3 capitalize">{u.role}</td>
                    <td className="px-5 py-3">
                      <span className={u.account_status === 'active' ? 'badge-emerald' : 'badge-yellow'}>
                        {u.account_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}
    </div>
  );
}
