export type OnboardingStep = 'role' | 'verify' | 'profile' | 'allotment';
export type Role = 'student' | 'mentor';
export type StudentLevel = 'degree_approaching_grad' | 'diploma_foundation';

export const stepIndexMap: Record<OnboardingStep, number> = {
  role: 1,
  verify: 2,
  profile: 3,
  allotment: 4,
};

export interface GoogleAccountSummary {
  name: string;
  email: string;
}
