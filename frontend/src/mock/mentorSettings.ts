export interface MentorSettings {
  category: string;
  degreeTrack: string;
  graduationYear: number;
  csrPartnerOrg: string;
  currentRole: string;
  company: string;
  industry: string;
  yearsExperience: number;
  specializations: string[];
  skills: string[];
  bio: string;
  linkedinUrl: string;
  isAvailable: boolean;
  maxMentees: number;
  weeklyStudentCap: number;
  availableSlots: string[];
  preferredCommunication: string;
}

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const SLOT_TIMES = ['09:00', '16:00', '18:30', '20:00'] as const;

export function slotId(day: string, time: string) {
  return `${day} ${time}`;
}

const STORAGE_KEY = 'mentorlink_mentor_settings_v1';

const DEFAULT_SETTINGS: MentorSettings = {
  category: 'bs_alumni',
  degreeTrack: 'BS in Data Science & Applications',
  graduationYear: 2021,
  csrPartnerOrg: '',
  currentRole: 'ML Engineer',
  company: 'Google',
  industry: 'Technology',
  yearsExperience: 4,
  specializations: ['Interview Prep', 'System Design', 'Career Transition'],
  skills: ['Machine Learning', 'Python', 'TensorFlow', 'FastAPI'],
  bio: 'BS in Data Science alumnus (2021) working on recommendation systems at Google. Passionate about helping students crack industry tech roles.',
  linkedinUrl: 'https://linkedin.com/in/rahul-verma-google',
  isAvailable: true,
  maxMentees: 1,
  weeklyStudentCap: 2,
  availableSlots: ['Tue 18:30', 'Thu 18:30', 'Sat 09:00'],
  preferredCommunication: 'both',
};

export function getMentorSettings(): MentorSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MentorSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      availableSlots: Array.isArray(parsed.availableSlots) ? parsed.availableSlots : DEFAULT_SETTINGS.availableSlots,
      weeklyStudentCap: Number(parsed.weeklyStudentCap || DEFAULT_SETTINGS.weeklyStudentCap),
      maxMentees: Number(parsed.maxMentees || DEFAULT_SETTINGS.maxMentees),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveMentorSettings(settings: MentorSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Keep the form values for this visit.
  }
}

export function applyMentorOnboarding(input: {
  graduationYear: number;
  currentRole: string;
  company: string;
  maxMentees: number;
  skills: string[];
}) {
  const current = getMentorSettings();
  saveMentorSettings({
    ...current,
    graduationYear: input.graduationYear,
    currentRole: input.currentRole.trim(),
    company: input.company.trim(),
    maxMentees: input.maxMentees,
    skills: input.skills.length > 0 ? input.skills : current.skills,
    specializations: input.skills.length > 0 ? input.skills : current.specializations,
  });
}
