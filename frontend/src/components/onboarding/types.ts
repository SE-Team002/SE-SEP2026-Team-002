export type OnboardingStep = 'role' | 'verify' | 'profile' | 'schedule' | 'allotment';
export type Role = 'student' | 'mentor';
export type StudentLevel = 'Foundation' | 'Diploma' | 'Degree';

export const STUDENT_STEPS: readonly OnboardingStep[] = ['role', 'verify', 'profile', 'allotment'];
export const MENTOR_STEPS: readonly OnboardingStep[] = ['role', 'verify', 'profile', 'schedule', 'allotment'];

export function getOnboardingSteps(role: Role): readonly OnboardingStep[] {
  return role === 'mentor' ? MENTOR_STEPS : STUDENT_STEPS;
}

export function getStepProgress(role: Role, step: OnboardingStep): { current: number; total: number } {
  const steps = getOnboardingSteps(role);
  const idx = steps.indexOf(step);
  return {
    current: idx >= 0 ? idx + 1 : 1,
    total: steps.length,
  };
}

export interface GoogleAccountSummary {
  name: string;
  email: string;
}
