import { type DiscoveryMentor } from '@/mock/mentorshipFlow';

export type FitLabel = 'Strong' | 'Partial' | 'Stretch';

export interface MentorMatch {
  mentor: DiscoveryMentor;
  fit: FitLabel;
  sharedSkills: string[];
  reason: string;
  open: boolean;
}

interface ScoredMatch extends MentorMatch {
  score: number;
}

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'want', 'into', 'your',
  'role', 'help', 'need', 'have', 'working', 'become', 'based', 'about', 'what',
]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+# ]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
}

function unique(skills: string[]): string[] {
  const seen = new Set<string>();
  return skills.filter((skill) => {
    const key = skill.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function mentionedSkills(goal: string, skills: string[]): string[] {
  const haystack = goal.toLowerCase();
  return skills.filter((skill) => {
    const label = skill.toLowerCase();
    if (haystack.includes(label)) return true;
    const tokens = words(label);
    return tokens.length > 0 && tokens.every((token) => haystack.includes(token));
  });
}

function backgroundSkills(studentSkills: string[], mentorSkills: string[], already: string[]): string[] {
  const owned = new Set(studentSkills.map((skill) => skill.toLowerCase()));
  const skip = new Set(already.map((skill) => skill.toLowerCase()));
  return mentorSkills.filter((skill) => owned.has(skill.toLowerCase()) && !skip.has(skill.toLowerCase()));
}

function rolePoints(goal: string, role: string): number {
  const haystack = goal.toLowerCase();
  const label = role.toLowerCase();
  if (haystack.includes(label)) return 30;
  const roleTokens = words(label);
  if (roleTokens.length === 0) return 0;
  const goalTokens = new Set(words(goal));
  const hits = roleTokens.filter((token) => goalTokens.has(token));
  if (hits.length === roleTokens.length) return 30;
  if (roleTokens.length >= 2 && hits.length >= 2) return 30;
  return 0;
}

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function article(phrase: string): 'a' | 'an' {
  return /^(ml\b|[aeiou])/i.test(phrase.trim()) ? 'an' : 'a';
}

function reasonFor(mentor: DiscoveryMentor, fit: FitLabel, shared: string[], open: boolean): string {
  const place = `${mentor.role} at ${mentor.company}`;
  const titled = `${article(mentor.role)} ${place}`;
  if (!open) {
    return `${mentor.name} is ${titled} and is not taking new mentees.`;
  }
  if (fit === 'Strong' && shared.length > 0) {
    return `Shares ${list(shared.slice(0, 3))}, and works as ${titled}.`;
  }
  if (fit === 'Strong') {
    return `Works as ${titled}, which matches this goal.`;
  }
  if (fit === 'Partial' && shared.length > 0) {
    return `Shares ${list(shared.slice(0, 3))}. ${place} covers part of this goal.`;
  }
  if (fit === 'Partial') {
    return `${place} is close to this goal, with little overlap on your current skills.`;
  }
  return `${place} is a stretch from your current skills.`;
}

function scoreMentor(mentor: DiscoveryMentor, goal: string, skills: string[]): ScoredMatch {
  const open = mentor.isAvailable && mentor.activeMenteeCount < mentor.maxMentees;
  const fromGoal = mentionedSkills(goal, mentor.skills);
  const fromProfile = backgroundSkills(skills, mentor.skills, fromGoal);
  const sharedSkills = unique([...fromGoal, ...fromProfile]);
  const aligned = rolePoints(goal, mentor.role);
  const companyHit = goal.toLowerCase().includes(mentor.company.toLowerCase()) ? 8 : 0;
  const score = fromGoal.length * 18 + Math.min(fromProfile.length, 3) * 6 + aligned + companyHit + (open ? 12 : -36);

  let fit: FitLabel = 'Stretch';
  if (open && (aligned >= 30 || fromGoal.length >= 2)) fit = 'Strong';
  else if (open && (fromGoal.length >= 1 || fromProfile.length >= 1)) fit = 'Partial';

  return {
    mentor,
    fit,
    sharedSkills,
    reason: reasonFor(mentor, fit, sharedSkills, open),
    open,
    score,
  };
}

export function rankMentors(goal: string, skills: string[], pool: DiscoveryMentor[] = []): MentorMatch[] {
  return pool
    .map((mentor) => scoreMentor(mentor, goal.trim(), skills))
    .sort((a, b) => b.score - a.score || a.mentor.name.localeCompare(b.mentor.name))
    .map(({ score: _score, ...match }) => match);
}

export function topMentorMatches(
  goal: string,
  skills: string[],
  limit = 3,
  pool: DiscoveryMentor[] = []
): MentorMatch[] {
  return rankMentors(goal, skills, pool).slice(0, limit);
}
