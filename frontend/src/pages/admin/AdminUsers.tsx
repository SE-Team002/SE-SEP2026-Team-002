import { useState } from 'react';
import { Search, Users, GraduationCap, UserCheck } from 'lucide-react';

const mockUsers = [
  { id: '1', name: 'Aman Sagar', email: '23f3001369@ds.study.iitm.ac.in', role: 'student', createdAt: '2026-09-01', status: 'allotted_active' },
  { id: '2', name: 'Priya Singh', email: '23f2001200@ds.study.iitm.ac.in', role: 'student', createdAt: '2026-09-02', status: 'allotted_active' },
  { id: '3', name: 'Rohan Das', email: '22f3000111@ds.study.iitm.ac.in', role: 'student', createdAt: '2026-09-03', status: 'allotted_active' },
  { id: '4', name: 'Rahul Verma', email: 'rahul.verma@alumni.iitm.ac.in', role: 'mentor', createdAt: '2026-08-15', status: 'allotted_active' },
  { id: '5', name: 'Priya Nair', email: 'priya.nair@alumni.iitm.ac.in', role: 'mentor', createdAt: '2026-08-20', status: 'allotted_active' },
  { id: '6', name: 'Arjun Mehta', email: 'arjun.mehta@alumni.iitm.ac.in', role: 'mentor', createdAt: '2026-08-22', status: 'capacity_full' },
];

type RoleFilter = 'all' | 'student' | 'mentor';

export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const filtered = mockUsers.filter(
    (u) =>
      (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())) &&
      (roleFilter === 'all' || u.role === roleFilter)
  );

  const studentCount = mockUsers.filter((u) => u.role === 'student').length;
  const mentorCount = mockUsers.filter((u) => u.role === 'mentor').length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Participants Directory</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Registered students and alumni mentors in the IITM ecosystem (Class Diagram User Entity)
          </p>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="card p-5 hover-lift">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
            <GraduationCap size={20} />
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-3 font-mono tracking-tight">{studentCount}</p>
          <p className="text-xs font-semibold text-black dark:text-white mt-0.5">BS Students Approaching Graduation</p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold">100% Blindly Allotted</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-yellow-500 dark:text-yellow-400 border border-yellow-500/30 flex items-center justify-center">
            <UserCheck size={20} />
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-3 font-mono tracking-tight">{mentorCount}</p>
          <p className="text-xs font-semibold text-black dark:text-white mt-0.5">Active Alumni Mentors</p>
          <span className="text-[10px] text-yellow-600 dark:text-yellow-400 font-mono font-semibold">IIC & Alumni Association Verified</span>
        </div>

        <div className="card p-5 hover-lift">
          <div className="w-9 h-9 rounded-xl bg-black/5 dark:bg-white/5 text-black dark:text-white border border-black/10 dark:border-white/10 flex items-center justify-center">
            <Users size={20} />
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-3 font-mono tracking-tight">{mockUsers.length}</p>
          <p className="text-xs font-semibold text-black dark:text-white mt-0.5">Total Community Members</p>
          <span className="text-[10px] text-black/50 dark:text-white/50 font-mono">IITM BS Degree Ecosystem</span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full md:w-auto">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            type="text"
            placeholder="Search by student name or roll number / email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10 text-xs"
          />
        </div>

        <div className="flex gap-1.5 self-start md:self-auto">
          {(['all', 'student', 'mentor'] as RoleFilter[]).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-all duration-150 cursor-pointer ${
                roleFilter === r
                  ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                  : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
              }`}
            >
              {r === 'all' ? 'All Members' : `${r}s`}
            </button>
          ))}
        </div>
      </div>

      {/* User Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  User
                </th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  Institutional Email
                </th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  Ecosystem Role
                </th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  Enrolled Date
                </th>
                <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {filtered.map((user) => (
                <tr key={user.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-xs ${
                        user.role === 'student'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-yellow-400 text-black'
                      }`}>
                        {user.name.charAt(0)}
                      </div>
                      <span className="font-bold text-black dark:text-white">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-black/50 dark:text-white/50 font-mono text-xs">{user.email}</td>
                  <td className="px-5 py-3.5">
                    <span className={user.role === 'student' ? 'badge-emerald text-xs font-bold capitalize' : 'badge-yellow text-xs font-bold capitalize'}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-black/50 dark:text-white/50 font-mono text-xs">{user.createdAt}</td>
                  <td className="px-5 py-3.5">
                    <span className="badge-emerald text-xs font-semibold">
                      Allotted & Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}