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
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black">Participants Directory</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Registered students and alumni mentors
          </p>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <GraduationCap size={20} className="text-black" />
          <p className="text-2xl font-extrabold text-black mt-1">{studentCount}</p>
          <p className="text-xs font-semibold text-zinc-700">BS Students Approaching Graduation</p>
          <span className="text-[10px] text-zinc-500 mt-0.5">100% System Allotted</span>
        </div>

        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <UserCheck size={20} className="text-black" />
          <p className="text-2xl font-extrabold text-black mt-1">{mentorCount}</p>
          <p className="text-xs font-semibold text-zinc-700">Active Alumni Mentors</p>
          <span className="text-[10px] text-zinc-500 mt-0.5">IIC & External Verified</span>
        </div>

        <div className="stat-card hover-lift bg-white border border-zinc-200">
          <Users size={20} className="text-black" />
          <p className="text-2xl font-extrabold text-black mt-1">{mockUsers.length}</p>
          <p className="text-xs font-semibold text-zinc-700">Total Community Members</p>
          <span className="text-[10px] text-zinc-500 mt-0.5">IITM BS Degree Ecosystem</span>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="card p-4 flex flex-col md:flex-row gap-3 items-center justify-between bg-white border border-zinc-200">
        <div className="relative flex-1 w-full md:w-auto">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search by student name or roll number / email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10 text-xs sm:text-sm"
          />
        </div>

        <div className="flex gap-2 self-start md:self-auto">
          {(['all', 'student', 'mentor'] as RoleFilter[]).map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition-all duration-200 ${
                roleFilter === r
                  ? 'bg-black text-white shadow-sm'
                  : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
              }`}
            >
              {r === 'all' ? 'All Members' : `${r}s`}
            </button>
          ))}
        </div>
      </div>

      {/* User Table */}
      <div className="card overflow-hidden bg-white border border-zinc-200">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-200">
            <tr>
              <th className="text-left px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                User
              </th>
              <th className="text-left px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                Institutional Email
              </th>
              <th className="text-left px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                Ecosystem Role
              </th>
              <th className="text-left px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                Enrolled Date
              </th>
              <th className="text-left px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {filtered.map((user) => (
              <tr key={user.id} className="hover:bg-zinc-50 transition">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 bg-black">
                      {user.name.charAt(0)}
                    </div>
                    <span className="font-bold text-black">{user.name}</span>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-zinc-600 font-mono text-xs">{user.email}</td>
                <td className="px-5 py-3.5">
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold capitalize bg-zinc-100 border border-zinc-300 text-black">
                    {user.role}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-zinc-500 text-xs">{user.createdAt}</td>
                <td className="px-5 py-3.5">
                  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold bg-zinc-100 border border-zinc-300 text-black">
                    Allotted & Active
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="text-center py-10 text-zinc-500">No users found matching search query</div>
        )}
      </div>
    </div>
  );
}
