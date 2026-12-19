import { useAuth } from '@/context/AuthContext';

export default function AdminProfile() {
  const { user } = useAuth();
  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">Administrator Profile</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Program administration account for the IITM mentoring ecosystem
        </p>
      </div>

      <div className="card p-4 sm:p-6 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white font-bold text-xl flex items-center justify-center shrink-0 shadow-md">
          {user?.name?.charAt(0).toUpperCase() || 'A'}
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-black dark:text-white text-base truncate">{user?.name}</h2>
          <p className="text-xs text-black/50 dark:text-white/50 truncate">{user?.email}</p>
        </div>
      </div>

      <div className="card p-4 sm:p-6 space-y-4">
        <h2 className="font-bold text-black dark:text-white text-base">Account</h2>
        <dl className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <dt className="text-black/50 dark:text-white/50">Role</dt>
            <dd className="font-semibold text-black dark:text-white mt-0.5">Program Administrator</dd>
          </div>
          <div>
            <dt className="text-black/50 dark:text-white/50">Member since</dt>
            <dd className="font-semibold text-black dark:text-white mt-0.5">{joined}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-black/50 dark:text-white/50">Institutional email</dt>
            <dd className="font-semibold text-black dark:text-white mt-0.5">{user?.email}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
