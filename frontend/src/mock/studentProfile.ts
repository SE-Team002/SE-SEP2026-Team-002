import { useEffect, useState } from 'react';

export interface StudentProfileForm {
  rollNumber: string;
  degree: string;
  level: string;
  cgpa: string;
  careerGoal: string;
  mentoringNeeds: string;
  targetRoles: string[];
  targetIndustries: string[];
  skills: string[];
  interests: string[];
  bio: string;
  linkedinUrl: string;
  githubUrl: string;
}

const STORAGE_KEY = 'mentorlink_student_profile_v1';
const EVENT_NAME = 'mentorlink-student-profile';

export const INTEREST_TO_SKILL: Record<string, string> = {
  'Machine Learning & AI': 'Machine Learning',
  'Software Engineering': 'Software Engineering',
  'System Design': 'System Design',
  'Data Engineering': 'Data Engineering',
  'Product Management': 'Product Management',
  'Cloud Architecture': 'Cloud Architecture',
};

const DEFAULT_PROFILE: StudentProfileForm = {
  rollNumber: '23F3001369',
  degree: 'BS in Data Science and Applications',
  level: 'Level 3 (Degree)',
  cgpa: '8.5',
  careerGoal: 'I want to become an ML Engineer at a product-based tech company, working on large-scale recommendation or inference pipelines.',
  mentoringNeeds: 'Guidance on production model deployment, latency optimization, and mock technical system design interviews.',
  targetRoles: ['ML Engineer', 'Data Scientist'],
  targetIndustries: ['Technology', 'Research'],
  skills: ['Python', 'Machine Learning', 'SQL', 'TensorFlow'],
  interests: ['Machine Learning & AI', 'System Design'],
  bio: 'Final-year IITM BS student with coursework in machine learning, algorithms, and applied statistics.',
  linkedinUrl: 'https://linkedin.com/in/aman-sagar-iitm',
  githubUrl: 'https://github.com/amansagar',
};

function readProfile(): StudentProfileForm {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function getStudentProfile(): StudentProfileForm {
  return readProfile();
}

export function saveStudentProfile(profile: StudentProfileForm) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // The in-memory form still reflects the edit for this visit.
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function applyStudentOnboarding(input: {
  degree: string;
  level: 'degree_approaching_grad' | 'diploma_foundation';
  careerGoal: string;
  interests: string[];
  needs: string[];
}) {
  const current = readProfile();
  const skills = input.interests.map((interest) => INTEREST_TO_SKILL[interest] || interest);
  const degree = input.degree.includes('Electronic')
    ? 'BS Electronic Systems'
    : input.degree.includes('Programming')
      ? 'BS Programming and Data Science'
      : 'BS Data Science';

  saveStudentProfile({
    ...current,
    degree,
    level: input.level === 'degree_approaching_grad' ? 'Level 3 (Degree)' : 'Level 1 (Foundation)',
    careerGoal: input.careerGoal.trim(),
    mentoringNeeds: input.needs.join(', '),
    interests: input.interests,
    skills: skills.length > 0 ? skills : current.skills,
  });
}

export function useStudentProfile(): StudentProfileForm {
  const [profile, setProfile] = useState<StudentProfileForm>(() => readProfile());

  useEffect(() => {
    const sync = () => setProfile(readProfile());
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return profile;
}

export function sharedSkillCount(mentorSkills: string[], studentSkills: string[]): number {
  const owned = new Set(studentSkills.map((skill) => skill.toLowerCase()));
  return mentorSkills.filter((skill) => owned.has(skill.toLowerCase())).length;
}
