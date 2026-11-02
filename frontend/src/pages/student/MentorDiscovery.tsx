import { Link } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';

export default function MentorDiscovery() {
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6 text-black dark:text-white text-center py-16">
      <div className="card p-8 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-[0_4px_20px_rgba(5,150,105,0.4)]">
          <ShieldCheck size={32} />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
          Blind 1:1 Allotment Protocol
        </h1>

        <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto leading-relaxed">
          Per IIT Madras BS Program guidelines, mentor allotment is performed blindly and autonomously by the matching algorithm based on academic progression, skills, and declared career goals. Individual mentor directory browsing is restricted.
        </p>

        <div className="pt-4 flex justify-center">
          <Link to="/student/mentorship" className="btn-primary py-2.5 px-5 flex items-center gap-2 text-xs font-bold shadow-lg">
            <span>Go to My 1:1 Mentorship Workspace</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}