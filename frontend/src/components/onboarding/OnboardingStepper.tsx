import { ChevronRight } from 'lucide-react';
import type { OnboardingStep } from './types';

interface Props {
  step: OnboardingStep;
  setStep: (step: OnboardingStep) => void;
}

export default function OnboardingStepper({ step, setStep }: Props) {
  return (
    <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] font-mono font-bold select-none pb-1 relative z-10">
      <button
        type="button"
        onClick={() => step !== 'role' && setStep('role')}
        disabled={step === 'role'}
        className={`px-2.5 py-1 rounded-full shrink-0 ${
          step === 'role'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'hazy-control text-black dark:text-white cursor-pointer'
        }`}
      >
        1. Account
      </button>
      <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
      <button
        type="button"
        onClick={() => (step === 'profile' || step === 'allotment') && setStep('verify')}
        disabled={step === 'role' || step === 'verify'}
        className={`px-2.5 py-1 rounded-full shrink-0 ${
          step === 'verify'
            ? 'bg-emerald-600 text-white shadow-xs'
            : step === 'profile' || step === 'allotment'
            ? 'hazy-control text-black dark:text-white cursor-pointer'
            : 'hazy-control opacity-70 cursor-not-allowed'
        }`}
      >
        2. Status
      </button>
      <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
      <button
        type="button"
        onClick={() => step === 'allotment' && setStep('profile')}
        disabled={step !== 'allotment'}
        className={`px-2.5 py-1 rounded-full shrink-0 ${
          step === 'profile'
            ? 'bg-emerald-600 text-white shadow-xs'
            : step === 'allotment'
            ? 'hazy-control text-black dark:text-white cursor-pointer'
            : 'hazy-control opacity-70 cursor-not-allowed'
        }`}
      >
        3. Profile
      </button>
      <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
      <span
        className={`px-2.5 py-1 rounded-full shrink-0 ${
          step === 'allotment'
            ? 'bg-emerald-600 text-white shadow-xs'
            : 'hazy-control opacity-70'
        }`}
      >
        4. Allot
      </span>
    </div>
  );
}
