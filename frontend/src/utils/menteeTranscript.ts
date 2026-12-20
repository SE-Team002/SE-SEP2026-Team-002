import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SessionPlan,
  type SessionPlanItem,
  type SkillRadarAxis,
} from '@/api/mentorships';
import { aiApi, type TranscriptAnalysis } from '@/api/ai';

export const TRANSCRIPT_MILESTONE = 'MENTEE_TRANSCRIPT_V1';
export const TRANSCRIPT_EVENT = 'mentorlink:transcript-updated';

const TRANSCRIPT_TAG_START = '[TRANSCRIPT_V1]';
const TRANSCRIPT_TAG_END = '[/TRANSCRIPT_V1]';

export interface MenteeTranscriptMilestoneSuggestion {
  title: string;
  domain: string;
  timeframe: string;
  rationale: string;
}

export interface MenteeTranscriptLessonItem {
  title: string;
  focusSkill: string;
  objective: string;
  suggestedDurationMinutes: number;
}

export interface MenteeTranscriptRecord {
  relationshipId: string;
  sourceType: 'academic' | 'meeting' | 'mixed';
  fileName?: string | null;
  updatedAt: string;
  summary: string;
  rawExcerpt: string;
  strongSkills: string[];
  focusGapSkills: string[];
  coursesOrTopics: string[];
  suggestedMilestones: MenteeTranscriptMilestoneSuggestion[];
  customLessons: MenteeTranscriptLessonItem[];
  /** How the record was produced: Claude, or the built-in keyword matcher. */
  analyzedWith?: 'ai' | 'keywords';
}

interface SkillPatternDef {
  label: string;
  patterns: RegExp[];
  defaultDomain: string;
}

const KNOWN_SKILL_CATALOG: SkillPatternDef[] = [
  { label: 'Python', patterns: [/\bpython\b/i], defaultDomain: 'Programming' },
  { label: 'SQL', patterns: [/\b(sql|postgresql|postgres|mysql|sqlite|dbms)\b/i], defaultDomain: 'Databases' },
  { label: 'Statistics', patterns: [/\b(statistics|stats|probability|hypothesis testing)\b/i], defaultDomain: 'Data Science' },
  { label: 'Mathematics', patterns: [/\b(linear algebra|calculus|discrete math|mathematics)\b/i], defaultDomain: 'Foundations' },
  { label: 'Machine Learning', patterns: [/\b(machine learning|ml\b|scikit-learn|sklearn|ml foundations|ml techniques|ml practice)\b/i], defaultDomain: 'Machine Learning' },
  { label: 'Deep Learning', patterns: [/\b(deep learning|neural network|cnn|rnn|transformer|pytorch|tensorflow)\b/i], defaultDomain: 'AI / Deep Learning' },
  { label: 'NLP', patterns: [/\b(nlp|natural language|llm|rag|embeddings)\b/i], defaultDomain: 'AI / NLP' },
  { label: 'Computer Vision', patterns: [/\b(computer vision|opencv|image segmentation|object detection)\b/i], defaultDomain: 'AI / Vision' },
  { label: 'Data Structures', patterns: [/\b(data structures|dsa|algorithms|pdsa|graph algorithms)\b/i], defaultDomain: 'Algorithms' },
  { label: 'System Design', patterns: [/\b(system design|architecture|caching|redis|scalability|microservices|distributed)\b/i], defaultDomain: 'System Design' },
  { label: 'FastAPI', patterns: [/\b(fastapi|rest api|backend api|flask|django)\b/i], defaultDomain: 'Backend Engineering' },
  { label: 'React', patterns: [/\b(react|frontend|vue|next\.?js|typescript|javascript)\b/i], defaultDomain: 'Frontend Engineering' },
  { label: 'Docker', patterns: [/\b(docker|containers?|containerization|compose)\b/i], defaultDomain: 'MLOps & DevOps' },
  { label: 'Kubernetes', patterns: [/\b(kubernetes|k8s|helm|pods)\b/i], defaultDomain: 'MLOps & Cloud' },
  { label: 'MLOps', patterns: [/\b(mlops|ci\/cd|model serving|prometheus|monitoring|deployment)\b/i], defaultDomain: 'MLOps & Cloud' },
  { label: 'Cloud Infrastructure', patterns: [/\b(aws|gcp|azure|cloud|terraform)\b/i], defaultDomain: 'Cloud Infrastructure' },
  { label: 'Data Analytics', patterns: [/\b(business analytics|data analytics|bdm|pandas|tableau|power bi|excel)\b/i], defaultDomain: 'Analytics' },
  { label: 'Product Management', patterns: [/\b(product management|roadmap|prd|user research|go-to-market|gtm)\b/i], defaultDomain: 'Management' },
  { label: 'Finance', patterns: [/\b(financial|finance|valuation|accounting|corporate finance|budget)\b/i], defaultDomain: 'Management & Finance' },
  { label: 'Marketing', patterns: [/\b(marketing|growth strategy|positioning|seo|brand)\b/i], defaultDomain: 'Marketing' },
  { label: 'Supply Chain', patterns: [/\b(supply chain|operations research|logistics|inventory)\b/i], defaultDomain: 'Operations' },
  { label: 'Embedded C', patterns: [/\b(embedded c|firmware|rtos|esp32|stm32|arduino)\b/i], defaultDomain: 'Embedded Systems' },
  { label: 'Verilog & VLSI', patterns: [/\b(verilog|vlsi|fpga|rtl|digital design|vhdl)\b/i], defaultDomain: 'Electronic Systems' },
  { label: 'Circuit Design', patterns: [/\b(circuit design|pcb|analog|signals and systems|spice|kicad)\b/i], defaultDomain: 'Electronic Systems' },
  { label: 'Control Systems', patterns: [/\b(control systems|pid|avionics|telemetry|sensor fusion)\b/i], defaultDomain: 'Systems & Controls' },
  { label: 'Aerodynamics', patterns: [/\b(aerodynamics|cfd|airfoil|lift|drag|flight dynamics|propulsion)\b/i], defaultDomain: 'Aeronautics' },
  { label: 'Communication', patterns: [/\b(communication|storytelling|presentation|interview prep|mock interview)\b/i], defaultDomain: 'Interview & Career Prep' },
];

const POSITIVE_SEGMENT_RE =
  /\b(grade\s*[:=-]?\s*(?:s|a\+?)|completed|passed|cleared|mastered|strong|proficient|comfortable|confident|built|implemented|deployed|good grasp|solid|excellent|9\.?\d?\/10|10\/10)\b|\(\s*(?:S|A\+?|[89]\d%?|100%?)\s*\)/i;
const GAP_SEGMENT_RE =
  /\b(gap|need(?:s)?\s+(?:to|work|help|practice|review)|weak|struggl\w*|pending|todo|revisit|backlog|improve|learn|focus|upcoming|next\s+step|action\s*(?:item)?|homework|follow[- ]?up|not\s+(?:completed|taken|started)|blocked|blocker|unfamiliar|beginner|grade\s*[:=-]?\s*(?:c|d|e|u|fail))\b|\(\s*(?:B-|C\+?|[CDU]|pending|todo|in\s*progress|gap)\s*\)/i;
const ACADEMIC_RE =
  /\b(transcript|cgpa|gpa|grade|semester|term|credit|coursework|foundation|diploma|degree|marks|scorecard)\b|\(\s*[SABCDU]\+?\s*\)/i;
const MEETING_RE =
  /\b(mentor|mentee|student|speaker|kickoff|call|meeting|sync|discussed|agenda|action item|next step)\s*:/i;

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function cleanExcerpt(raw: string): string {
  return raw
    .replace(/\r/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 260);
}

function stripSubtitleTimestamps(text: string): string {
  return text
    .replace(/^WEBVTT.*$/gim, '')
    .replace(/^\d+\s*$/gm, '')
    .replace(/^\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->.*$/gm, '')
    .replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractReadablePdfStrings(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let rawAscii = '';
  for (let i = 0; i < Math.min(bytes.length, 600_000); i += 1) {
    const b = bytes[i];
    if (b === 10 || b === 13 || (b >= 32 && b <= 126)) {
      rawAscii += String.fromCharCode(b);
    } else {
      rawAscii += ' ';
    }
  }
  const chunks: string[] = [];
  const tjMatches = rawAscii.matchAll(/\(([^()]{3,200})\)\s*Tj/g);
  for (const m of tjMatches) {
    const cleaned = m[1].replace(/\\([()\\])/g, '$1').trim();
    if (cleaned && /[a-zA-Z]{2,}/.test(cleaned)) {
      chunks.push(cleaned);
    }
  }
  if (chunks.length >= 6) {
    return chunks.join(' ');
  }
  const plainLines = rawAscii
    .split(/\s{2,}/)
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9 ,.:;()\-_/+'&%]{8,}$/.test(s) && !/^(obj|endobj|stream|endstream|xref|trailer)/i.test(s));
  return plainLines.slice(0, 120).join('\n');
}

export async function extractTextFromTranscriptFile(file: File): Promise<{
  text: string;
  warning?: string;
}> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) {
    const buf = await file.arrayBuffer();
    const extracted = extractReadablePdfStrings(buf);
    const wordCount = extracted.split(/\s+/).filter((w) => /[a-zA-Z]{2,}/.test(w)).length;
    if (wordCount < 12) {
      return {
        text: extracted.trim(),
        warning:
          'This PDF appears compressed or scanned. Please paste the transcript text below or upload a .txt, .md, .vtt, .srt, or .csv file.',
      };
    }
    return { text: extracted.trim() };
  }

  const raw = await file.text();
  if (lower.endsWith('.vtt') || lower.endsWith('.srt')) {
    return { text: stripSubtitleTimestamps(raw) };
  }
  if (lower.endsWith('.json')) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed === 'string') return { text: parsed };
      if (Array.isArray(parsed)) {
        const joined = parsed
          .map((item) =>
            typeof item === 'string'
              ? item
              : typeof item === 'object' && item !== null
                ? Object.values(item as Record<string, unknown>)
                    .filter((v) => typeof v === 'string' || typeof v === 'number')
                    .join(': ')
                : '',
          )
          .filter(Boolean)
          .join('\n');
        return { text: joined };
      }
      if (typeof parsed === 'object' && parsed !== null) {
        return {
          text: Object.entries(parsed as Record<string, unknown>)
            .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
            .join('\n'),
        };
      }
    } catch {
      return { text: raw };
    }
  }
  return { text: stripSubtitleTimestamps(raw) };
}

export function isNewlyAllottedMentee(
  sessions: MentorshipSessionItem[] = [],
  summary?: { total?: number; completed?: number } | null,
): boolean {
  const nonCancelled = sessions.filter(
    (s) => s.status !== 'cancelled' && s.status !== 'no_show',
  );
  if (nonCancelled.length > 0) return false;
  if (summary && (summary.total ?? 0) > 0) return false;
  return true;
}

export function isTranscriptProgressEntry(entry?: ProgressEntry | null): boolean {
  if (!entry) return false;
  return (
    entry.milestone === TRANSCRIPT_MILESTONE ||
    entry.goal_title === 'Mentee Transcript Context' ||
    (entry.notes || '').includes(TRANSCRIPT_TAG_START)
  );
}

function splitSegments(text: string): string[] {
  const stripped = stripSubtitleTimestamps(text);
  const coarse = stripped
    .split(/[\n.;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const fine: string[] = [];
  for (const seg of coarse) {
    // Split grade-annotated comma lists like "Python (S), SQL (A), Kubernetes (pending)"
    if (seg.includes(',') && /\(\s*[A-Za-z0-9+%]+\s*\)/.test(seg)) {
      const subParts = seg
        .split(/,\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      fine.push(...subParts);
    } else {
      fine.push(seg);
    }
  }
  return fine;
}

function extractExplicitActionPhrases(segments: string[]): string[] {
  const phrases: string[] = [];
  const actionPrefixRe =
    /^(?:[-*]\s*(?:\[\s*\])?\s*)?(?:action(?:\s*item)?|milestone|next\s*step|todo|homework|follow[- ]?up|focus|learn|gap)\s*[:-]\s*(.+)$/i;

  for (const seg of segments) {
    const match = seg.match(actionPrefixRe);
    if (match && match[1]) {
      const clean = match[1].trim().replace(/\s+/g, ' ');
      if (clean.length >= 6) {
        phrases.push(clean.slice(0, 90));
      }
      continue;
    }
    const needMatch = seg.match(
      /\b(?:need(?:s)?\s+to|should|struggling\s+with|want(?:s)?\s+to\s+learn|next\s+milestone\s+is)\s+([^,.;]{5,75})/i,
    );
    if (needMatch && needMatch[1]) {
      const candidate = needMatch[1].trim();
      if (candidate.length >= 6) {
        phrases.push(candidate.slice(0, 90));
      }
    }
  }
  return dedupeStrings(phrases).slice(0, 4);
}

export function analyzeTranscriptText(
  rawText: string,
  options?: {
    relationshipId?: string;
    studentName?: string;
    targetRole?: string;
    guidanceDomains?: string[];
    existingAxes?: SkillRadarAxis[];
    fileName?: string | null;
    isNewMentee?: boolean;
  },
): MenteeTranscriptRecord {
  const cleanedRaw = stripSubtitleTimestamps(rawText);
  const segments = splitSegments(cleanedRaw);
  const hasAcademic = ACADEMIC_RE.test(cleanedRaw);
  const hasMeeting = MEETING_RE.test(cleanedRaw);
  const sourceType: MenteeTranscriptRecord['sourceType'] =
    hasAcademic && hasMeeting ? 'mixed' : hasAcademic ? 'academic' : 'meeting';

  const strongSkills: string[] = [];
  const focusGapSkills: string[] = [];
  const allDetectedSkills: { label: string; domain: string }[] = [];

  for (const seg of segments) {
    const isPos = POSITIVE_SEGMENT_RE.test(seg);
    const isGap = GAP_SEGMENT_RE.test(seg);

    for (const def of KNOWN_SKILL_CATALOG) {
      if (def.patterns.some((re) => re.test(seg))) {
        allDetectedSkills.push({ label: def.label, domain: def.defaultDomain });
        if (isGap) {
          focusGapSkills.push(def.label);
        } else if (isPos) {
          strongSkills.push(def.label);
        }
      }
    }
  }

  // Also check custom axis skills / guidance domains mentioned directly
  const customTerms = [
    ...(options?.existingAxes || []).map((a) => a.skill),
    ...(options?.guidanceDomains || []),
  ].filter(Boolean);

  for (const seg of segments) {
    const isPos = POSITIVE_SEGMENT_RE.test(seg);
    const isGap = GAP_SEGMENT_RE.test(seg);
    for (const term of customTerms) {
      const escaped = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!escaped || escaped.length < 2) continue;
      const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      if (re.test(seg)) {
        allDetectedSkills.push({ label: term.trim(), domain: term.trim() });
        if (isGap) {
          focusGapSkills.push(term.trim());
        } else if (isPos) {
          strongSkills.push(term.trim());
        }
      }
    }
  }

  const dedupedGaps = dedupeStrings(focusGapSkills);
  const dedupedStrong = dedupeStrings(strongSkills).filter(
    (s) => !dedupedGaps.some((g) => g.toLowerCase() === s.toLowerCase()),
  );

  // Any detected skill without explicit positive/gap tag acts as an exploratory focus topic
  const untaggedDetected = dedupeStrings(allDetectedSkills.map((d) => d.label)).filter(
    (s) =>
      !dedupedStrong.some((st) => st.toLowerCase() === s.toLowerCase()) &&
      !dedupedGaps.some((g) => g.toLowerCase() === s.toLowerCase()),
  );

  const finalStrong = dedupedStrong.slice(0, 6);
  const finalGaps = dedupeStrings([...dedupedGaps, ...untaggedDetected]).slice(0, 6);
  const coursesOrTopics = dedupeStrings([...finalStrong, ...finalGaps]).slice(0, 8);

  const explicitActions = extractExplicitActionPhrases(segments);
  const defaultDomain = options?.guidanceDomains?.[0] || 'Skill Growth';

  const suggestedMilestones: MenteeTranscriptMilestoneSuggestion[] = [];
  const seenMilestoneTitles = new Set<string>();

  for (const gapSkill of finalGaps.slice(0, 3)) {
    const defDomain =
      KNOWN_SKILL_CATALOG.find((d) => d.label.toLowerCase() === gapSkill.toLowerCase())
        ?.defaultDomain || defaultDomain;
    const title = `Build & verify hands-on ${gapSkill} exercise`;
    if (!seenMilestoneTitles.has(title.toLowerCase())) {
      seenMilestoneTitles.add(title.toLowerCase());
      suggestedMilestones.push({
        title,
        domain: defDomain,
        timeframe: suggestedMilestones.length === 0 ? '3-5 days' : '1 week',
        rationale: `Flagged in transcript as a focus area for ${options?.targetRole || 'mentorship goals'}.`,
      });
    }
  }

  for (const phrase of explicitActions) {
    if (suggestedMilestones.length >= 4) break;
    const capitalized = phrase.charAt(0).toUpperCase() + phrase.slice(1);
    if (!seenMilestoneTitles.has(capitalized.toLowerCase())) {
      seenMilestoneTitles.add(capitalized.toLowerCase());
      suggestedMilestones.push({
        title: capitalized,
        domain: defaultDomain,
        timeframe: '5-7 days',
        rationale: 'Extracted directly from transcript action item / focus note.',
      });
    }
  }

  if (suggestedMilestones.length === 0) {
    suggestedMilestones.push({
      title: `Share starter artifact & align goals for ${options?.targetRole || 'track'}`,
      domain: defaultDomain,
      timeframe: '3-5 days',
      rationale: 'Calibrated from uploaded transcript context.',
    });
  }

  const customLessons: MenteeTranscriptLessonItem[] = [];
  const lessonFocusPool = finalGaps.length > 0 ? finalGaps : explicitActions;
  for (const item of lessonFocusPool.slice(0, 3)) {
    const isShortSkill = item.length <= 28;
    const title = isShortSkill ? `${item}: Guided Deep-Dive` : item.slice(0, 64);
    customLessons.push({
      title,
      focusSkill: item,
      objective:
        finalStrong.length > 0
          ? `Leverage transcript strengths (${finalStrong.slice(0, 2).join(', ')}) to bridge ${item}.`
          : `Custom lesson synthesized from mentee transcript focusing on ${item}.`,
      suggestedDurationMinutes: 45,
    });
  }

  if (options?.isNewMentee && customLessons.length > 0) {
    const firstSkill = customLessons[0].focusSkill;
    const alreadyKickoff = customLessons.some((l) => /kickoff|intro|roadmap/i.test(l.title));
    if (!alreadyKickoff) {
      customLessons.unshift({
        title: `Kickoff & Custom Roadmap: ${firstSkill}`,
        focusSkill: firstSkill,
        objective: `Review transcript background${
          finalStrong.length ? ` (${finalStrong.slice(0, 2).join(', ')})` : ''
        } and schedule target milestones.`,
        suggestedDurationMinutes: 45,
      });
    }
  }

  const firstName = (options?.studentName || 'mentee').split(' ')[0];
  const summaryParts: string[] = [];
  if (finalStrong.length > 0) {
    summaryParts.push(`Verified strengths: ${finalStrong.slice(0, 3).join(', ')}.`);
  }
  if (finalGaps.length > 0) {
    summaryParts.push(`Priority gaps: ${finalGaps.slice(0, 3).join(', ')}.`);
  }
  if (summaryParts.length === 0) {
    summaryParts.push(`Transcript saved for ${firstName} with ${suggestedMilestones.length} upcoming milestone suggestion(s).`);
  }

  return {
    relationshipId: options?.relationshipId || '',
    sourceType,
    fileName: options?.fileName || null,
    updatedAt: new Date().toISOString(),
    summary: summaryParts.join(' '),
    rawExcerpt: cleanExcerpt(cleanedRaw),
    strongSkills: finalStrong,
    focusGapSkills: finalGaps,
    coursesOrTopics,
    suggestedMilestones: suggestedMilestones.slice(0, 3),
    customLessons: customLessons.slice(0, 3),
    analyzedWith: 'keywords',
  };
}

/** Turn the backend's AI analysis into a transcript record (same shape as the keyword one). */
export function recordFromAiAnalysis(
  analysis: TranscriptAnalysis,
  fallback: MenteeTranscriptRecord,
): MenteeTranscriptRecord {
  const strongSkills = analysis.strong_skills.slice(0, 6);
  const focusGapSkills = analysis.focus_gap_skills.slice(0, 6);
  const topics = analysis.topics.length
    ? analysis.topics
    : dedupeStrings([...strongSkills, ...focusGapSkills]);
  return {
    ...fallback,
    sourceType: analysis.source_type || fallback.sourceType,
    summary: analysis.summary || fallback.summary,
    strongSkills,
    focusGapSkills,
    coursesOrTopics: topics.slice(0, 8),
    suggestedMilestones: analysis.milestones.length
      ? analysis.milestones.slice(0, 3)
      : fallback.suggestedMilestones,
    customLessons: analysis.lessons.length
      ? analysis.lessons.slice(0, 3).map((l) => ({
          title: l.title,
          focusSkill: l.focus_skill,
          objective: l.objective,
          suggestedDurationMinutes: l.minutes || 45,
        }))
      : fallback.customLessons,
    analyzedWith: 'ai',
  };
}

export function encodeTranscriptNotes(record: MenteeTranscriptRecord): string {
  const compactPayload = {
    st: record.sourceType,
    fn: record.fileName ? record.fileName.slice(0, 60) : null,
    ua: record.updatedAt,
    sm: record.summary.slice(0, 240),
    ex: record.rawExcerpt.slice(0, 180),
    ss: record.strongSkills.slice(0, 5).map((s) => s.slice(0, 32)),
    fg: record.focusGapSkills.slice(0, 5).map((s) => s.slice(0, 32)),
    ct: record.coursesOrTopics.slice(0, 6).map((s) => s.slice(0, 32)),
    ml: record.suggestedMilestones.slice(0, 3).map((m) => ({
      t: m.title.slice(0, 72),
      d: m.domain.slice(0, 32),
      tf: m.timeframe.slice(0, 24),
      r: m.rationale.slice(0, 96),
    })),
    cl: record.customLessons.slice(0, 3).map((l) => ({
      t: l.title.slice(0, 72),
      f: l.focusSkill.slice(0, 32),
      o: l.objective.slice(0, 110),
      m: l.suggestedDurationMinutes,
    })),
    aw: record.analyzedWith === 'ai' ? 'ai' : undefined,
  };

  let serialized = `${TRANSCRIPT_TAG_START}${JSON.stringify(compactPayload)}${TRANSCRIPT_TAG_END}`;
  if (serialized.length > 1850) {
    compactPayload.ex = '';
    compactPayload.ml = compactPayload.ml.slice(0, 2);
    compactPayload.cl = compactPayload.cl.slice(0, 2);
    serialized = `${TRANSCRIPT_TAG_START}${JSON.stringify(compactPayload)}${TRANSCRIPT_TAG_END}`;
  }
  return serialized.slice(0, 1950);
}

export function decodeTranscriptNotes(
  raw?: string | null,
  relationshipId = '',
  createdAt?: string | null,
): MenteeTranscriptRecord | null {
  if (!raw) return null;
  const start = raw.indexOf(TRANSCRIPT_TAG_START);
  const end = start >= 0 ? raw.indexOf(TRANSCRIPT_TAG_END, start) : -1;
  if (start === -1 || end === -1) return null;

  try {
    const parsed = JSON.parse(raw.slice(start + TRANSCRIPT_TAG_START.length, end)) as {
      st?: 'academic' | 'meeting' | 'mixed';
      fn?: string | null;
      ua?: string;
      sm?: string;
      ex?: string;
      ss?: string[];
      fg?: string[];
      ct?: string[];
      ml?: Array<{ t?: string; d?: string; tf?: string; r?: string }>;
      cl?: Array<{ t?: string; f?: string; o?: string; m?: number }>;
      aw?: 'ai';
    };

    return {
      relationshipId,
      sourceType: parsed.st || 'mixed',
      fileName: parsed.fn || null,
      updatedAt: parsed.ua || createdAt || new Date().toISOString(),
      summary: parsed.sm || 'Transcript analyzed for mentee personalization.',
      rawExcerpt: parsed.ex || '',
      strongSkills: Array.isArray(parsed.ss) ? parsed.ss : [],
      focusGapSkills: Array.isArray(parsed.fg) ? parsed.fg : [],
      coursesOrTopics: Array.isArray(parsed.ct) ? parsed.ct : [],
      suggestedMilestones: Array.isArray(parsed.ml)
        ? parsed.ml
            .filter((m) => Boolean(m?.t))
            .map((m) => ({
              title: String(m.t),
              domain: String(m.d || 'General'),
              timeframe: String(m.tf || '1 week'),
              rationale: String(m.r || 'Suggested from transcript.'),
            }))
        : [],
      customLessons: Array.isArray(parsed.cl)
        ? parsed.cl
            .filter((l) => Boolean(l?.t))
            .map((l) => ({
              title: String(l.t),
              focusSkill: String(l.f || 'Skill Focus'),
              objective: String(l.o || 'Custom session calibrated from transcript.'),
              suggestedDurationMinutes: Number(l.m) || 45,
            }))
        : [],
      analyzedWith: parsed.aw === 'ai' ? 'ai' : 'keywords',
    };
  } catch {
    return null;
  }
}

const STORAGE_PREFIX = 'ml_mentee_transcript_v1_';

export function saveTranscriptToStorage(record: MenteeTranscriptRecord): void {
  if (!record.relationshipId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${record.relationshipId}`, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTranscriptFromStorage(relationshipId?: string | null): MenteeTranscriptRecord | null {
  if (!relationshipId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${relationshipId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MenteeTranscriptRecord;
    if (!parsed || typeof parsed.summary !== 'string') return null;
    return { ...parsed, relationshipId };
  } catch {
    return null;
  }
}

export function extractLatestTranscript(
  progressEntries: ProgressEntry[] = [],
  relationshipId?: string | null,
): MenteeTranscriptRecord | null {
  const sorted = progressEntries
    .filter(isTranscriptProgressEntry)
    .slice()
    .sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
    );

  for (const entry of sorted) {
    const decoded = decodeTranscriptNotes(
      entry.notes,
      relationshipId || entry.relationship_id,
      entry.created_at,
    );
    if (decoded) return decoded;
  }
  return loadTranscriptFromStorage(relationshipId);
}

export async function saveTranscriptRecord(
  relationshipId: string,
  rawText: string,
  options?: {
    studentName?: string;
    targetRole?: string;
    guidanceDomains?: string[];
    existingAxes?: SkillRadarAxis[];
    fileName?: string | null;
    isNewMentee?: boolean;
  },
): Promise<{ record: MenteeTranscriptRecord; syncedToBackend: boolean }> {
  const keywordRecord = analyzeTranscriptText(rawText, {
    ...options,
    relationshipId,
  });

  // Prefer the AI reading; keep the keyword one if AI is off or fails.
  let record = keywordRecord;
  try {
    const analysis = await aiApi.analyzeTranscript(relationshipId, {
      text: stripSubtitleTimestamps(rawText),
      is_new_mentee: Boolean(options?.isNewMentee),
    });
    record = recordFromAiAnalysis(analysis, keywordRecord);
  } catch {
    // AI unavailable: keyword analysis stands
  }

  saveTranscriptToStorage(record);

  let syncedToBackend = false;
  try {
    await mentorshipsApi.submitProgressUpdate(relationshipId, {
      goal_title: 'Mentee Transcript Context',
      milestone: TRANSCRIPT_MILESTONE,
      notes: encodeTranscriptNotes(record),
      progress_percent: 0,
      task_completed: false,
    });
    syncedToBackend = true;
  } catch {
    // Local transcript cache remains active if backend progress call fails
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TRANSCRIPT_EVENT, { detail: { relationshipId, record } }),
    );
  }

  return { record, syncedToBackend };
}

export function applyTranscriptToSessionPlan(
  plan: SessionPlan,
  transcript: MenteeTranscriptRecord | null,
): SessionPlan {
  if (!transcript || transcript.customLessons.length === 0) return plan;

  const existingTitleBlob = plan.items.map((i) => i.title.toLowerCase()).join(' ');
  const existingFocusSet = new Set(
    plan.items.map((i) => (i.focus_skill || '').trim().toLowerCase()).filter(Boolean),
  );

  const additions: SessionPlanItem[] = [];
  for (const lesson of transcript.customLessons) {
    const focusKey = lesson.focusSkill.trim().toLowerCase();
    const titleWords = lesson.title.toLowerCase();
    if (existingFocusSet.has(focusKey) || existingTitleBlob.includes(titleWords)) {
      continue;
    }
    const slug = focusKey.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    additions.push({
      key: `transcript:${slug}`,
      order: 0,
      title: lesson.title,
      focus_skill: lesson.focusSkill,
      objective: `From transcript: ${lesson.objective}`,
      status: 'suggested',
      suggested_duration_minutes: lesson.suggestedDurationMinutes || 45,
      ai_title: lesson.title,
      ai_objective: lesson.objective,
      ai_duration_minutes: lesson.suggestedDurationMinutes || 45,
    });
  }

  if (additions.length === 0) return plan;

  const preservedDoneOrScheduled = plan.items.filter(
    (item) => item.status === 'done' || item.status === 'scheduled',
  );
  const existingSuggested = plan.items.filter((item) => item.status === 'suggested');
  const merged = [...preservedDoneOrScheduled, ...additions, ...existingSuggested].map(
    (item, idx) => ({
      ...item,
      order: idx + 1,
    }),
  );

  const remainingSuggestions = merged.filter((item) => item.status === 'suggested').length;
  return {
    ...plan,
    total_sessions: Math.max(plan.total_sessions, merged.length),
    remaining_suggestions: remainingSuggestions,
    next_suggested: merged.find((item) => item.status === 'suggested') || plan.next_suggested,
    items: merged,
  };
}
