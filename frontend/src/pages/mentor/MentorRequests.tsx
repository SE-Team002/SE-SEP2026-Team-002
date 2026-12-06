import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';

export default function MentorRequests() {
  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Allotment Inbox</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Assigned students matched to your technical domain
        </p>
      </div>

      <IncomingRequestsPanel />

      <div className="card p-6 text-xs text-black/50 dark:text-white/50">
        No mentor requests right now.
      </div>
    </div>
  );
}
