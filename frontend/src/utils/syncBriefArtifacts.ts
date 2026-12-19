import type { MentorshipSessionItem, ProgressEntry } from '@/api/mentorships';
import type { DashboardTaskItem } from '@/utils/progressTasks';
import { needsMentorPostSessionFeedback } from '@/utils/sessionStatus';
import {
  normalizeStudentDegree,
  type StudentDegreeProgram,
} from '@/utils/studentPrograms';
import { toSafeExternalUrl } from '@/utils/url';

export const SYNC_PULSE_MILESTONE = 'MENTORLINK_PRE_CALL_PULSE';
export const ARTIFACT_PIN_MILESTONE = 'MENTORLINK_ARTIFACT_PIN';

const ENVELOPE_PREFIX = 'ML_SYNC_V1:';

export type SyncPulseStatus = 'moving' | 'stuck' | 'blocked';

export const SYNC_PULSE_STATUS_META: Record<
  SyncPulseStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  moving: {
    label: 'Going Well',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  },
  stuck: {
    label: 'Need Help',
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30',
  },
  blocked: {
    label: 'Stuck',
    dotClass: 'bg-red-500',
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35',
  },
};

export interface SyncPulseItem {
  id: string;
  status: SyncPulseStatus;
  question: string;
  blockerTask?: string;
  artifactTitle?: string;
  artifactUrl?: string;
  authorRole: 'student' | 'mentor';
  mentorAckNote?: string;
  mentorAckAt?: string | null;
  createdAt: string | null;
}

export interface PinnedArtifactItem {
  id: string;
  kind: 'proof' | 'resource';
  categoryLabel: string;
  title: string;
  url: string | null;
  note?: string;
  addedByRole: 'student' | 'mentor';
  createdAt: string | null;
  reviewed: boolean;
  mentorNote?: string;
  reviewedAt?: string | null;
}

export interface StarterTemplateItem {
  title: string;
  categoryLabel: string;
  url: string;
  note: string;
}

export interface DegreeWorkspaceConfig {
  program: StudentDegreeProgram;
  shortLabel: string;
  proofCategories: readonly string[];
  toolkitCategories: readonly string[];
  urlPlaceholder: string;
  quickPrompts: readonly { label: string; text: string }[];
  starterTemplates: readonly StarterTemplateItem[];
}

export const DEGREE_WORKSPACE_CONFIG: Record<StudentDegreeProgram, DegreeWorkspaceConfig> = {
  'BS in Data Science & Applications': {
    program: 'BS in Data Science & Applications',
    shortLabel: 'Data Science & AI',
    proofCategories: [
      'GitHub / Code Link',
      'Colab / Jupyter Notebook',
      'Project / App Link',
      'Personal Website / Portfolio',
      'Report / Notes',
    ],
    toolkitCategories: ['Study Guide', 'Example Project', 'Interview Prep', 'Practice Material'],
    urlPlaceholder: 'https://github.com/... or Google Colab / Drive link',
    quickPrompts: [
      {
        label: 'Check my model results',
        text: 'Can we check my model accuracy and see if there are any mistakes in how I split the data?',
      },
      {
        label: 'Discuss project setup',
        text: 'Please help me structure the database, SQL queries, and code for my project cleanly.',
      },
      {
        label: 'Resume & project tips',
        text: 'How should I explain this project and my results on my resume for interviews?',
      },
    ],
    starterTemplates: [
      {
        title: 'Scikit-Learn Modeling & Practice Guide',
        categoryLabel: 'Practice Material',
        url: 'https://scikit-learn.org/stable/user_guide.html',
        note: 'Clear guide for training, testing, and comparing machine learning models.',
      },
      {
        title: 'Building & Testing Web APIs with FastAPI',
        categoryLabel: 'Study Guide',
        url: 'https://fastapi.tiangolo.com/tutorial/',
        note: 'Step-by-step guide to turn a Python project into a working web service.',
      },
    ],
  },
  'BS in Electronic Systems': {
    program: 'BS in Electronic Systems',
    shortLabel: 'Electronic Systems',
    proofCategories: [
      'Circuit / PCB Design',
      'Verilog / Chip Code',
      'Hardware / Firmware Video',
      'Lab Report / Readings',
      'Personal Website / Portfolio',
    ],
    toolkitCategories: ['Design Checklist', 'Lab Reference', 'Practice Problems', 'Interview Prep'],
    urlPlaceholder: 'https://github.com/... or Google Drive / KiCad link',
    quickPrompts: [
      {
        label: 'Check circuit design',
        text: 'Can we review my circuit schematic and board connections before I finalize the layout?',
      },
      {
        label: 'Help with hardware code',
        text: 'I am having trouble getting my microcontroller code and sensor signals to line up cleanly.',
      },
      {
        label: 'Hardware project resume',
        text: 'How can I show my circuit labs and simulations clearly for electronics roles?',
      },
    ],
    starterTemplates: [
      {
        title: 'KiCad Circuit & PCB Design Guide',
        categoryLabel: 'Design Checklist',
        url: 'https://docs.kicad.org/',
        note: 'Official guide for checking connections, footprints, and PCB layouts.',
      },
      {
        title: 'HDLBits Digital Circuit Practice',
        categoryLabel: 'Practice Problems',
        url: 'https://hdlbits.01xz.net/wiki/Main_Page',
        note: 'Interactive Verilog exercises to practice digital logic and timing.',
      },
    ],
  },
  'BS in Aeronautics & Space Technology': {
    program: 'BS in Aeronautics & Space Technology',
    shortLabel: 'Aeronautics & Space',
    proofCategories: [
      '3D Design / CAD Model',
      'Simulation / ANSYS Report',
      'Flight / Space Simulation',
      'Design Calculations',
      'Report / Research Paper',
    ],
    toolkitCategories: ['Simulation Guide', 'Project Template', 'Design Reference', 'Research Tips'],
    urlPlaceholder: 'https://drive.google.com/... or CAD / GitHub link',
    quickPrompts: [
      {
        label: 'Check simulation setup',
        text: 'Could you check if my airflow mesh size and simulation settings look reliable?',
      },
      {
        label: 'Review design calculations',
        text: 'Can we double-check my weight, fuel, and orbit numbers before I write the report?',
      },
      {
        label: 'Aerospace resume & study',
        text: 'How should I present my aircraft/space simulations for core jobs or master applications?',
      },
    ],
    starterTemplates: [
      {
        title: 'OpenVSP Aircraft Modeling Guide',
        categoryLabel: 'Design Reference',
        url: 'https://openvsp.org/',
        note: 'Easy guide to 3D aircraft modeling and basic aerodynamic checks.',
      },
      {
        title: 'NASA Systems Design Handbook',
        categoryLabel: 'Project Template',
        url: 'https://www.nasa.gov/reference/systems-engineering-handbook/',
        note: 'Reference for planning subsystems, safety margins, and design reviews.',
      },
    ],
  },
  'BS in Management & Data Science': {
    program: 'BS in Management & Data Science',
    shortLabel: 'Management & Analytics',
    proofCategories: [
      'Product Plan / Document',
      'Case Study / Slides',
      'Charts / SQL Dashboard',
      'Finance / Operations Sheet',
      'Personal Website / Portfolio',
    ],
    toolkitCategories: ['Writing Template', 'Case Practice', 'Analytics Guide', 'Interview Prep'],
    urlPlaceholder: 'https://drive.google.com/... or Notion / Google Slides link',
    quickPrompts: [
      {
        label: 'Review product plan',
        text: 'Can we check my product goals, user metrics, and what numbers matter most here?',
      },
      {
        label: 'Practice case interview',
        text: 'Can we do a 15-minute business case or market-sizing practice question together?',
      },
      {
        label: 'Feedback on presentation',
        text: 'Please review the slide flow and business numbers in my case study presentation.',
      },
    ],
    starterTemplates: [
      {
        title: 'Product Management Skills & Roadmap',
        categoryLabel: 'Writing Template',
        url: 'https://roadmap.sh/product-manager',
        note: 'Plain overview of user research, product planning, and measuring results.',
      },
      {
        title: 'SQL & Business Data Tutorial',
        categoryLabel: 'Analytics Guide',
        url: 'https://mode.com/sql-tutorial/',
        note: 'Practical examples for analyzing customer retention, funnels, and KPIs.',
      },
    ],
  },
};

export function getDegreeWorkspaceConfig(program?: string | null): DegreeWorkspaceConfig {
  return DEGREE_WORKSPACE_CONFIG[normalizeStudentDegree(program)];
}

export function isWorkspaceSyncEntry(entry?: ProgressEntry | null): boolean {
  if (!entry) return false;
  return (
    entry.milestone === SYNC_PULSE_MILESTONE ||
    entry.milestone === ARTIFACT_PIN_MILESTONE
  );
}

interface RawEnvelope {
  v: 1;
  kind: 'pulse' | 'pulse_ack' | 'artifact_pin' | 'artifact_review';
  id?: string;
  targetId?: string;
  status?: SyncPulseStatus;
  question?: string;
  blockerTask?: string;
  artifactTitle?: string;
  artifactUrl?: string;
  authorRole?: 'student' | 'mentor';
  mentorAckNote?: string;
  pinKind?: 'proof' | 'resource';
  categoryLabel?: string;
  title?: string;
  url?: string;
  note?: string;
  mentorNote?: string;
}

function encodeEnvelope(payload: RawEnvelope): string {
  return `${ENVELOPE_PREFIX}${JSON.stringify(payload)}`;
}

function decodeEnvelope(notes?: string | null): RawEnvelope | null {
  if (!notes || typeof notes !== 'string') return null;
  if (!notes.startsWith(ENVELOPE_PREFIX)) return null;
  try {
    const parsed = JSON.parse(notes.slice(ENVELOPE_PREFIX.length)) as RawEnvelope;
    if (parsed && parsed.v === 1 && parsed.kind) return parsed;
  } catch {
    return null;
  }
  return null;
}

export function buildPreCallPulseSubmission(input: {
  status: SyncPulseStatus;
  question: string;
  blockerTask?: string;
  artifactTitle?: string;
  artifactUrl?: string;
  authorRole: 'student' | 'mentor';
}) {
  const id = `pulse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const safeUrl = toSafeExternalUrl(input.artifactUrl) || undefined;
  const trimmedQ = input.question.trim().slice(0, 700);
  const label =
    input.status === 'blocked'
      ? 'Session Update: Stuck'
      : input.status === 'stuck'
        ? 'Session Update: Need Help'
        : 'Session Update: Going Well';

  return {
    goal_title: label.slice(0, 255),
    milestone: SYNC_PULSE_MILESTONE,
    notes: encodeEnvelope({
      v: 1,
      kind: 'pulse',
      id,
      status: input.status,
      question: trimmedQ,
      blockerTask: input.blockerTask?.trim().slice(0, 180) || undefined,
      artifactTitle: input.artifactTitle?.trim().slice(0, 120) || undefined,
      artifactUrl: safeUrl?.slice(0, 400),
      authorRole: input.authorRole,
    }).slice(0, 1990),
    progress_percent: 0,
    task_completed: false,
  };
}

export function buildPreCallAckSubmission(input: {
  targetPulseId: string;
  mentorAckNote: string;
}) {
  return {
    goal_title: 'Session Note Replied',
    milestone: SYNC_PULSE_MILESTONE,
    notes: encodeEnvelope({
      v: 1,
      kind: 'pulse_ack',
      targetId: input.targetPulseId,
      mentorAckNote: input.mentorAckNote.trim().slice(0, 700),
      authorRole: 'mentor',
    }).slice(0, 1990),
    progress_percent: 0,
    task_completed: false,
  };
}

export function buildArtifactPinSubmission(input: {
  kind: 'proof' | 'resource';
  categoryLabel: string;
  title: string;
  url?: string;
  note?: string;
  addedByRole: 'student' | 'mentor';
}) {
  const id = `art-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const safeUrl = toSafeExternalUrl(input.url) || undefined;
  const prefix = input.kind === 'proof' ? 'Shared Work' : 'Study Guide';
  const cleanTitle = input.title.trim().slice(0, 180);

  return {
    goal_title: `${prefix}: ${cleanTitle}`.slice(0, 255),
    milestone: ARTIFACT_PIN_MILESTONE,
    notes: encodeEnvelope({
      v: 1,
      kind: 'artifact_pin',
      id,
      pinKind: input.kind,
      categoryLabel: input.categoryLabel.trim().slice(0, 80),
      title: cleanTitle,
      url: safeUrl?.slice(0, 500),
      note: input.note?.trim().slice(0, 600) || undefined,
      authorRole: input.addedByRole,
    }).slice(0, 1990),
    progress_percent: 0,
    task_completed: false,
  };
}

export function buildArtifactReviewSubmission(input: {
  artifactId: string;
  title: string;
  mentorNote?: string;
}) {
  return {
    goal_title: `Checked Work: ${input.title.trim().slice(0, 180)}`.slice(0, 255),
    milestone: ARTIFACT_PIN_MILESTONE,
    notes: encodeEnvelope({
      v: 1,
      kind: 'artifact_review',
      targetId: input.artifactId,
      mentorNote: input.mentorNote?.trim().slice(0, 600) || 'Checked by mentor',
      authorRole: 'mentor',
    }).slice(0, 1990),
    progress_percent: 0,
    task_completed: false,
  };
}

export interface ParsedSyncWorkspace {
  latestPulse: SyncPulseItem | null;
  pulses: SyncPulseItem[];
  artifacts: PinnedArtifactItem[];
  proofArtifacts: PinnedArtifactItem[];
  toolkitArtifacts: PinnedArtifactItem[];
  unreviewedProofCount: number;
}

export function parseSyncWorkspaceEntries(entries: ProgressEntry[]): ParsedSyncWorkspace {
  const orderedAsc = entries
    .filter(isWorkspaceSyncEntry)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime(),
    );

  const pulseMap = new Map<string, SyncPulseItem>();
  const artifactMap = new Map<string, PinnedArtifactItem>();

  for (const entry of orderedAsc) {
    const env = decodeEnvelope(entry.notes);
    if (!env) continue;

    if (env.kind === 'pulse') {
      const id = env.id || entry.id;
      pulseMap.set(id, {
        id,
        status: env.status || 'moving',
        question: env.question || '',
        blockerTask: env.blockerTask,
        artifactTitle: env.artifactTitle,
        artifactUrl: toSafeExternalUrl(env.artifactUrl) || undefined,
        authorRole: env.authorRole || 'student',
        createdAt: entry.created_at ?? null,
      });
    } else if (env.kind === 'pulse_ack' && env.targetId) {
      const existing = pulseMap.get(env.targetId);
      if (existing) {
        existing.mentorAckNote = env.mentorAckNote || 'Noted';
        existing.mentorAckAt = entry.created_at ?? null;
      }
    } else if (env.kind === 'artifact_pin') {
      const id = env.id || entry.id;
      artifactMap.set(id, {
        id,
        kind: env.pinKind === 'resource' ? 'resource' : 'proof',
        categoryLabel: env.categoryLabel || 'Shared Link',
        title: env.title || entry.goal_title,
        url: toSafeExternalUrl(env.url),
        note: env.note,
        addedByRole: env.authorRole || (env.pinKind === 'resource' ? 'mentor' : 'student'),
        createdAt: entry.created_at ?? null,
        reviewed: false,
      });
    } else if (env.kind === 'artifact_review' && env.targetId) {
      const existing = artifactMap.get(env.targetId);
      if (existing) {
        existing.reviewed = true;
        existing.mentorNote = env.mentorNote || 'Checked';
        existing.reviewedAt = entry.created_at ?? null;
      }
    }
  }

  const pulses = Array.from(pulseMap.values()).reverse();
  const artifacts = Array.from(artifactMap.values()).reverse();
  const proofArtifacts = artifacts.filter((a) => a.kind === 'proof');
  const toolkitArtifacts = artifacts.filter((a) => a.kind === 'resource');
  const unreviewedProofCount = proofArtifacts.filter((a) => !a.reviewed).length;

  return {
    latestPulse: pulses[0] || null,
    pulses,
    artifacts,
    proofArtifacts,
    toolkitArtifacts,
    unreviewedProofCount,
  };
}

export type MenteeAttentionLevel =
  | 'blocked'
  | 'unreviewed'
  | 'stuck'
  | 'feedback_due'
  | 'silent'
  | 'on_track';

export interface MenteeAttentionSummary {
  id: string;
  studentName: string;
  level: MenteeAttentionLevel;
  badgeText: string;
  detailText: string;
  daysSinceActivity: number | null;
  unreviewedProofs: number;
  latestPulse: SyncPulseItem | null;
}

export function computeMenteeAttentionStatus(
  mentee: {
    id: string;
    studentName: string;
    tasks: DashboardTaskItem[];
    sessions: MentorshipSessionItem[];
    rawProgress: ProgressEntry[];
  },
  nowMs = Date.now(),
): MenteeAttentionSummary {
  const workspace = parseSyncWorkspaceEntries(mentee.rawProgress);
  const latestPulse = workspace.latestPulse;
  const unreviewedProofs = workspace.unreviewedProofCount;
  const feedbackDueCount = mentee.sessions.filter((s) =>
    needsMentorPostSessionFeedback(s),
  ).length;

  const activityTimestamps: number[] = [];
  for (const p of mentee.rawProgress) {
    if (p.created_at) {
      const ts = new Date(p.created_at).getTime();
      if (!Number.isNaN(ts)) activityTimestamps.push(ts);
    }
  }
  for (const s of mentee.sessions) {
    if (s.status === 'cancelled') continue;
    const raw = s.completed_at || s.mentor_confirmed_at || s.student_confirmed_at || s.scheduled_at;
    if (raw) {
      const ts = new Date(raw).getTime();
      if (!Number.isNaN(ts) && ts <= nowMs) activityTimestamps.push(ts);
    }
  }

  const latestActivityMs = activityTimestamps.length > 0 ? Math.max(...activityTimestamps) : null;
  const daysSinceActivity =
    latestActivityMs !== null
      ? Math.max(0, Math.floor((nowMs - latestActivityMs) / (24 * 60 * 60 * 1000)))
      : null;

  if (latestPulse?.status === 'blocked' && !latestPulse.mentorAckNote) {
    return {
      id: mentee.id,
      studentName: mentee.studentName,
      level: 'blocked',
      badgeText: 'Stuck',
      detailText: latestPulse.blockerTask
        ? `Stuck on ${latestPulse.blockerTask}`
        : 'Flagged as stuck before the next session',
      daysSinceActivity,
      unreviewedProofs,
      latestPulse,
    };
  }

  if (unreviewedProofs > 0) {
    return {
      id: mentee.id,
      studentName: mentee.studentName,
      level: 'unreviewed',
      badgeText: `${unreviewedProofs} To Check`,
      detailText: `${unreviewedProofs} shared link${unreviewedProofs === 1 ? '' : 's'} to check`,
      daysSinceActivity,
      unreviewedProofs,
      latestPulse,
    };
  }

  if (latestPulse?.status === 'stuck' && !latestPulse.mentorAckNote) {
    return {
      id: mentee.id,
      studentName: mentee.studentName,
      level: 'stuck',
      badgeText: 'Needs Help',
      detailText: latestPulse.question || 'Asked a question for the next session',
      daysSinceActivity,
      unreviewedProofs,
      latestPulse,
    };
  }

  if (feedbackDueCount > 0) {
    return {
      id: mentee.id,
      studentName: mentee.studentName,
      level: 'feedback_due',
      badgeText: `${feedbackDueCount} Feedback Due`,
      detailText: `${feedbackDueCount} past session waiting for feedback`,
      daysSinceActivity,
      unreviewedProofs,
      latestPulse,
    };
  }

  if (daysSinceActivity !== null && daysSinceActivity >= 7) {
    return {
      id: mentee.id,
      studentName: mentee.studentName,
      level: 'silent',
      badgeText: `No update (${daysSinceActivity}d)`,
      detailText: `No updates or sessions in the last ${daysSinceActivity} days`,
      daysSinceActivity,
      unreviewedProofs,
      latestPulse,
    };
  }

  return {
    id: mentee.id,
    studentName: mentee.studentName,
    level: 'on_track',
    badgeText: 'Active',
    detailText: latestPulse?.question
      ? `Next topic: ${latestPulse.question}`
      : 'Going well',
    daysSinceActivity,
    unreviewedProofs,
    latestPulse,
  };
}
