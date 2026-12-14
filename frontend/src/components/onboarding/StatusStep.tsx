import { useId } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { STUDENT_LEVEL_OPTIONS } from '@/utils/studentPrograms';
import type { GoogleAccountSummary, OnboardingStep, Role, StudentLevel } from './types';

interface Props {
  role: Role;
  googleAccount: GoogleAccountSummary;
  studentLevel: StudentLevel;
  setStudentLevel: (level: StudentLevel) => void;
  setStep: (step: OnboardingStep) => void;
}

export default function StatusStep({
  role,
  googleAccount,
  studentLevel,
  setStudentLevel,
  setStep,
}: Props) {
  const levelGroupId = useId();
  const activeOption =
    STUDENT_LEVEL_OPTIONS.find((opt) => opt.value === studentLevel) ?? STUDENT_LEVEL_OPTIONS[2];

  return (
    <div className="hazy-glass-card p-5 sm:p-7 space-y-5 relative z-10">
      <div>
        <h2 className="text-lg sm:text-xl font-semibold hazy-title">Academic Status</h2>
        <p className="text-xs sm:text-sm hazy-subtitle mt-1">
          {role === 'student'
            ? 'Select your current IITM BS program level before continuing'
            : 'Confirm your alumni track before continuing'}
        </p>
      </div>

      <div className="p-4 rounded-2xl hazy-control space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="hazy-subtitle">Google Account</span>
          <span className="font-mono font-semibold hazy-title">{googleAccount.email}</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
          <span className="hazy-subtitle">
            {role === 'student' ? 'Academic Status' : 'Track'}
          </span>
          <span className="badge-emerald text-[11px]">
            {role === 'student' ? activeOption.label : 'IIT Madras BS Alumni'}
          </span>
        </div>
      </div>

      {role === 'student' && (
        <div role="group" aria-labelledby={levelGroupId} className="space-y-2.5">
          <p id={levelGroupId} className="label hazy-label text-xs mb-0">
            Academic Level <span aria-hidden="true">*</span>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {STUDENT_LEVEL_OPTIONS.map((option) => {
              const selected = studentLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setStudentLevel(option.value)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                    selected
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'hazy-control text-black/80 dark:text-white/80'
                  }`}
                >
                  {selected && <Check size={12} aria-hidden="true" />}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs hazy-subtitle">{activeOption.description}</p>
        </div>
      )}

      <div className="flex gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => setStep('role')}
          className="btn-secondary px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Change Role</span>
        </button>
        <button
          type="button"
          onClick={() => setStep('profile')}
          className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <span>Proceed</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="pt-1 text-center">
        <Link to="/login" className="text-xs hazy-subtitle hover:underline">
          Misclicked? Return to Sign In
        </Link>
      </div>
    </div>
  );
}
