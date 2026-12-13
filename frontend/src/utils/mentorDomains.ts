export interface DomainGroup {
  label: string;
  options: string[];
}

export const MENTOR_DOMAIN_GROUPS: DomainGroup[] = [
  {
    label: 'Engineering & AI',
    options: [
      'System Design',
      'Production ML',
      'Machine Learning & AI',
      'Deep Learning & NLP',
      'Backend Engineering',
      'Full-Stack Development',
      'Mobile App Development',
      'Open Source Software',
    ],
  },
  {
    label: 'Data, Cloud & Security',
    options: [
      'Data Science & Analytics',
      'Data Engineering',
      'Statistics & Modeling',
      'Cloud Infrastructure',
      'DevOps & SRE',
      'Cybersecurity',
    ],
  },
  {
    label: 'Product, Business & Research',
    options: [
      'Product Management',
      'UI/UX Design',
      'Business Analytics',
      'Quantitative Finance',
      'Management Consulting',
      'Research & Publications',
      'Entrepreneurship & Startups',
    ],
  },
  {
    label: 'Career & Academics',
    options: [
      'Interview Prep',
      'Resume & Portfolio Review',
      'Career Transition',
      'Higher Studies (MS/PhD)',
      'Leadership & Communication',
    ],
  },
];

export const QUICK_DOMAIN_SUGGESTIONS: string[] = [
  'System Design',
  'Production ML',
  'Interview Prep',
  'Data Science & Analytics',
  'Cloud Infrastructure',
  'Career Transition',
  'Product Management',
  'Higher Studies (MS/PhD)',
];

export const ALL_CURATED_DOMAINS: string[] = Array.from(
  new Set(MENTOR_DOMAIN_GROUPS.flatMap((group) => group.options)),
);
