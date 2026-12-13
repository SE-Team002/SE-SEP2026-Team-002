import type { StudentLevel } from '@/components/onboarding/types';

export const STUDENT_DEGREE_PROGRAMS = [
  'BS in Data Science & Applications',
  'BS in Electronic Systems',
  'BS in Aeronautics & Space Technology',
  'BS in Management & Data Science',
] as const;

export type StudentDegreeProgram = (typeof STUDENT_DEGREE_PROGRAMS)[number];

export interface StudentLevelOption {
  value: StudentLevel;
  label: string;
  badge: string;
  description: string;
}

export const STUDENT_LEVEL_OPTIONS: readonly StudentLevelOption[] = [
  {
    value: 'Foundation',
    label: 'Foundation Level',
    badge: 'Foundation',
    description: 'Core fundamentals & early coursework',
  },
  {
    value: 'Diploma',
    label: 'Diploma Level',
    badge: 'Diploma',
    description: 'Applied projects & diploma specialization',
  },
  {
    value: 'Degree',
    label: 'Degree Level',
    badge: 'Degree',
    description: 'Advanced BSc / BS degree track',
  },
];

export interface DegreeDomainConfig {
  domains: readonly string[];
  mentorshipNeeds: readonly string[];
  defaultGoal: string;
  goalPlaceholder: string;
  helperLabel: string;
}

export const DEGREE_DOMAIN_CONFIG: Record<StudentDegreeProgram, DegreeDomainConfig> = {
  'BS in Data Science & Applications': {
    domains: [
      'Machine Learning & AI',
      'Data Science & Analytics',
      'Software Engineering',
      'Data Engineering',
      'System Design',
      'Cloud Architecture',
      'Deep Learning & NLP',
      'MLOps & Deployment',
    ],
    mentorshipNeeds: [
      'Resume Review',
      'Mock Technical Interviews',
      'Career Transition',
      'System Design Guidance',
    ],
    defaultGoal: 'Transition from BS coursework into an industry ML Engineering role.',
    goalPlaceholder: 'e.g. Prepare for ML engineer or software engineering roles and mock interviews.',
    helperLabel: 'AI/ML, Data Science & Software Engineering specialities',
  },
  'BS in Electronic Systems': {
    domains: [
      'Embedded Systems',
      'VLSI & Chip Design',
      'PCB & Hardware Design',
      'Signal Processing',
      'IoT & Robotics',
      'Control Systems',
      'Firmware Engineering',
      'Semiconductor Verification',
    ],
    mentorshipNeeds: [
      'Resume Review',
      'Mock Technical Interviews',
      'Hardware & Lab Portfolio',
      'Higher Studies / Research',
    ],
    defaultGoal: 'Build embedded and VLSI project depth for semiconductor or hardware engineering roles.',
    goalPlaceholder: 'e.g. Build embedded/VLSI lab projects and prepare for semiconductor roles.',
    helperLabel: 'Embedded, VLSI, Signal Processing & Hardware specialities',
  },
  'BS in Aeronautics & Space Technology': {
    domains: [
      'Aerodynamics & CFD',
      'Propulsion Systems',
      'Flight Mechanics & Control',
      'Orbital & Space Mechanics',
      'Avionics & Telemetry',
      'Aerospace Structures & CAD',
      'UAV & Drone Systems',
      'Satellite & Mission Design',
    ],
    mentorshipNeeds: [
      'Resume Review',
      'Simulation & Design Review',
      'Higher Studies / Research',
      'Core Aerospace Career Prep',
    ],
    defaultGoal: 'Gain simulation and aerospace systems guidance for core R&D or graduate research.',
    goalPlaceholder: 'e.g. Prepare for propulsion/CFD roles, space systems projects, or MS/PhD.',
    helperLabel: 'Aerodynamics, Propulsion, Avionics & Space Systems specialities',
  },
  'BS in Management & Data Science': {
    domains: [
      'Product Management',
      'Business Analytics',
      'Management Consulting',
      'Financial & Risk Analytics',
      'Supply Chain & Operations',
      'Growth & Marketing Analytics',
      'Decision Science & BI',
      'Entrepreneurship & Ventures',
    ],
    mentorshipNeeds: [
      'Resume Review',
      'Case & Strategy Prep',
      'Product Sense Interviews',
      'Career Transition',
    ],
    defaultGoal: 'Combine analytics with strategy to step into Product Management or Consulting roles.',
    goalPlaceholder: 'e.g. Prepare for Product Management, consulting case rounds, or business analytics.',
    helperLabel: 'Product, Strategy, Operations & Business Analytics specialities',
  },
};

export function normalizeStudentDegree(raw?: string | null): StudentDegreeProgram {
  const value = (raw || '').toLowerCase();
  if (value.includes('electronic')) return 'BS in Electronic Systems';
  if (value.includes('aeronautic') || value.includes('aerospace') || value.includes('space')) {
    return 'BS in Aeronautics & Space Technology';
  }
  if (value.includes('management')) return 'BS in Management & Data Science';
  return 'BS in Data Science & Applications';
}

export function normalizeStudentLevel(raw?: string | null): StudentLevel {
  const value = (raw || '').toLowerCase();
  if (value.includes('foundation')) return 'Foundation';
  if (value.includes('diploma')) return 'Diploma';
  return 'Degree';
}

export function getDegreeDomainConfig(program?: string | null): DegreeDomainConfig {
  return DEGREE_DOMAIN_CONFIG[normalizeStudentDegree(program)];
}

export function isDefaultStudentGoal(goal: string): boolean {
  const trimmed = goal.trim();
  if (!trimmed) return true;
  return Object.values(DEGREE_DOMAIN_CONFIG).some((cfg) => cfg.defaultGoal === trimmed);
}
