import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import type { OnboardingStep, Role } from './types';

interface Props {
  role: Role;
  step: OnboardingStep;
  setStep: (step: OnboardingStep) => void;
}

const STEP_LABELS: Record<OnboardingStep, string> = {
  role: 'Account',
  verify: 'Status',
  profile: 'Profile',
  schedule: 'Schedule',
  allotment: 'Allot',
};

export default function OnboardingStepper({ role, step, setStep }: Props) {
  const orderedSteps: OnboardingStep[] =
    role === 'mentor'
      ? ['role', 'verify', 'profile', 'schedule', 'allotment']
      : ['role', 'verify', 'profile', 'allotment'];

  const activeIndex = orderedSteps.indexOf(step);

  return (
    <nav aria-label="Onboarding progress" className="pb-1 relative z-10">
      <ol
        role="list"
        className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[11px] font-mono font-bold select-none"
      >
        {orderedSteps.map((stepId, index) => {
          const isCurrent = stepId === step;
          const isCompleted = index < activeIndex;
          const isFuture = index > activeIndex;

          return (
            <Fragment key={stepId}>
              {index > 0 && (
                <li aria-hidden="true" className="inline-flex items-center">
                  <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
                </li>
              )}
              <li>
                <button
                  type="button"
                  aria-current={isCurrent ? 'step' : undefined}
                  disabled={isFuture}
                  onClick={() => {
                    if (isCompleted) setStep(stepId);
                  }}
                  className={`px-2.5 py-1 rounded-full shrink-0 transition-colors ${
                    isCurrent
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : isCompleted
                      ? 'hazy-control text-black dark:text-white cursor-pointer'
                      : 'hazy-control opacity-65 cursor-not-allowed'
                  }`}
                >
                  {index + 1}. {STEP_LABELS[stepId]}
                </button>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
