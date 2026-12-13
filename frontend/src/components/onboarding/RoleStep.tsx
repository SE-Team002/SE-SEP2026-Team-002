import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, GraduationCap } from 'lucide-react';
import type { GoogleAccountSummary, OnboardingStep, Role } from './types';

interface Props {
  role: Role;
  googleAccount: GoogleAccountSummary;
  handleSelectRole: (role: Role) => void;
  setStep: (step: OnboardingStep) => void;
}

export default function RoleStep({ role, googleAccount, handleSelectRole, setStep }: Props) {
  return (
    <div className="hazy-glass-card p-5 sm:p-6 space-y-4 relative z-10">
      <div>
        <h3 className="text-lg font-semibold hazy-title">Choose Your Role</h3>
        <p className="text-xs hazy-subtitle mt-0.5">
          Select your account type to proceed
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleSelectRole('student')}
          className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
            role === 'student'
              ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-500/40'
              : 'hazy-control border-black/10 dark:border-white/10'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center mb-2 shadow-xs">
            <GraduationCap size={18} />
          </div>
          <p className="font-semibold text-sm hazy-title">Student</p>
          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
            @study.iitm.ac.in
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectRole('mentor')}
          className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
            role === 'mentor'
              ? 'border-yellow-500 bg-yellow-50 dark:bg-yellow-400/15 ring-1 ring-yellow-500/40'
              : 'hazy-control border-black/10 dark:border-white/10'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-yellow-400 text-black flex items-center justify-center mb-2 font-bold shadow-xs">
            <Briefcase size={18} />
          </div>
          <p className="font-semibold text-sm hazy-title">BS Alumni</p>
          <span className="text-[10px] font-mono text-yellow-700 dark:text-yellow-400 font-semibold">
            @alumni.iitm.ac.in
          </span>
        </button>
      </div>

      <div className="p-3.5 rounded-2xl hazy-control flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold hazy-title">{googleAccount.name}</p>
          <p className="text-[10px] hazy-subtitle font-mono">{googleAccount.email}</p>
        </div>
        <span className="badge-emerald text-[9px] font-mono">Account</span>
      </div>

      <button
        onClick={() => setStep('verify')}
        className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
      >
        <span>Continue</span>
        <ArrowRight size={14} />
      </button>

      <div className="pt-2 text-center">
        <Link to="/login" className="text-xs hazy-subtitle hover:underline">
          Already registered? Return to Sign In
        </Link>
      </div>
    </div>
  );
}
