import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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
  return (
    <div className="hazy-glass-card p-5 sm:p-6 space-y-4 relative z-10">
      <div>
        <h3 className="text-lg font-semibold hazy-title">Academic Status</h3>
        <p className="text-xs hazy-subtitle mt-0.5">
          Confirm your academic level before continuing
        </p>
      </div>

      <div className="p-4 rounded-2xl hazy-control space-y-2.5 text-xs">
        <p className="hazy-subtitle">Google Account: {googleAccount.email}</p>

        {role === 'student' ? (
          <p className="hazy-subtitle">
            Academic Level:{' '}
            {studentLevel === 'degree_approaching_grad'
              ? 'Approaching Graduation (Term 9)'
              : 'Foundation / Diploma Level'}
          </p>
        ) : (
          <p className="hazy-subtitle">IIT Madras BS Alumni</p>
        )}
      </div>

      {/* Demo Toggle */}
      {role === 'student' && (
        <div className="p-3 rounded-xl hazy-control text-xs flex items-center justify-between">
          <span className="hazy-subtitle">Demo Academic Flag:</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setStudentLevel('degree_approaching_grad')}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                studentLevel === 'degree_approaching_grad' ? 'bg-emerald-600 text-white shadow-xs' : 'hazy-subtitle hover:opacity-100'
              }`}
            >
              Graduating
            </button>
            <button
              type="button"
              onClick={() => setStudentLevel('diploma_foundation')}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                studentLevel === 'diploma_foundation' ? 'bg-yellow-400 text-black shadow-xs' : 'hazy-subtitle hover:opacity-100'
              }`}
            >
              Foundation
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-2.5 pt-2">
        <button
          type="button"
          onClick={() => setStep('role')}
          className="btn-secondary px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Change Role</span>
        </button>
        <button
          type="button"
          onClick={() => setStep('profile')}
          className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <span>Proceed</span>
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="pt-2 text-center">
        <Link to="/login" className="text-xs hazy-subtitle hover:underline">
          Misclicked? Return to Sign In
        </Link>
      </div>
    </div>
  );
}
