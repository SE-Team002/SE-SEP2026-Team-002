import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { useOptionalAuth } from '@/context/AuthContext';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import { mentorshipsApi } from '@/api/mentorships';
import {
  studentsApi,
  type MeStudentProfile,
  type SuggestedMentorItem,
} from '@/api/students';
import {
  extractLatestTranscript,
  isNewlyAllottedMentee,
  type MenteeTranscriptRecord,
} from '@/utils/menteeTranscript';

interface RankedMentorSuggestion {
  id: string;
  name: string;
  role: string;
  company: string;
  fit: 'Strong' | 'Partial' | 'Explore';
  reason: string;
}

interface ChatActionLink {
  label: string;
  to: string;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  matches?: RankedMentorSuggestion[];
  links?: ChatActionLink[];
}

const STUDENT_PROMPTS = [
  'Who fits my goal?',
  'I want to become a product manager',
  'How does approval work?',
];

const MENTOR_PROMPTS = [
  'Who are my mentees?',
  'Custom plan from transcript',
  'How do I allot a task?',
  'How does attendance work?',
];

function fitClass(fit: RankedMentorSuggestion['fit']) {
  if (fit === 'Strong') return 'text-emerald-700 dark:text-emerald-300';
  if (fit === 'Partial') return 'text-amber-700 dark:text-amber-200';
  return 'text-[#143026]/55 dark:text-white/55';
}

function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['want', 'become', 'with', 'mentor', 'fits', 'goal', 'help', 'looking', 'find'].includes(w));
}

function rankMentorsForQuery(
  query: string,
  mentors: SuggestedMentorItem[],
  profile: MeStudentProfile | null,
): RankedMentorSuggestion[] {
  const isSavedGoalQuery = /who fits|my goal|suggest|best/i.test(query);
  const queryTokens = isSavedGoalQuery
    ? [
        ...(profile?.target_roles || []),
        ...(profile?.career_interests || []),
        ...(profile?.preferred_domains || []),
        ...(profile?.skills || []),
      ]
        .join(' ')
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 2)
    : tokenizeQuery(query);

  const scored = mentors
    .filter((m) => m.is_available && !m.is_inbox_frozen)
    .map((m) => {
      const haystack = [
        m.display_name,
        m.current_role,
        m.company,
        m.industry,
        ...(m.skills || []),
        ...(m.specializations || []),
        m.bio,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchedTerms = Array.from(
        new Set(queryTokens.filter((tok) => haystack.includes(tok))),
      );
      const baseScore = m.match_percent || 0;
      const score = matchedTerms.length * 25 + baseScore;

      let fit: RankedMentorSuggestion['fit'] = 'Explore';
      if (matchedTerms.length >= 2 || baseScore >= 70) fit = 'Strong';
      else if (matchedTerms.length >= 1 || baseScore >= 40) fit = 'Partial';

      const shared = m.shared_skills?.slice(0, 3) || [];
      const reasonParts: string[] = [];
      if (matchedTerms.length > 0) {
        reasonParts.push(`Matches ${matchedTerms.slice(0, 3).join(', ')}`);
      }
      if (shared.length > 0) {
        reasonParts.push(`shared skills in ${shared.join(', ')}`);
      }
      if (m.remaining_request_slots > 0) {
        reasonParts.push(`${m.remaining_request_slots} open slot(s)`);
      }

      return {
        score,
        item: {
          id: m.id,
          name: m.display_name || 'Alumni Mentor',
          role: m.current_role || 'Mentor',
          company: m.company || m.industry || 'MentorLink',
          fit,
          reason:
            reasonParts.length > 0
              ? `${reasonParts.join(' · ')}.`
              : m.bio?.slice(0, 90) || 'Available to mentor students in this track.',
        },
      };
    });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);
}

export default function MentorAssistant({
  role,
  activeMenteeId,
}: {
  role?: 'student' | 'mentor';
  activeMenteeId?: string;
} = {}) {
  const auth = useOptionalAuth();
  const isMentor = (role || auth?.user?.role) === 'mentor';

  const prompts = isMentor ? MENTOR_PROMPTS : STUDENT_PROMPTS;
  const openingText = isMentor
    ? 'Ask about your active mentees, uploaded transcripts, custom lesson plans, upcoming milestones, or Skill-Bridge planning.'
    : 'Ask who fits your saved goal, or describe the role you want. I rank open alumni mentors in MentorLink.';

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'opening', role: 'assistant', text: openingText },
  ]);

  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([{ id: 'opening', role: 'assistant', text: openingText }]);
  }, [openingText]);

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const latest = node.querySelector('[data-latest="true"]');
    if (latest instanceof HTMLElement) {
      const top =
        latest.getBoundingClientRect().top -
        node.getBoundingClientRect().top +
        node.scrollTop;
      node.scrollTop = Math.max(0, top - 8);
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [messages, pending, open]);

  async function askStudent(text: string): Promise<ChatMessage> {
    if (/approv|request|allot/i.test(text)) {
      return {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: 'Choose a mentor from Mentor Discovery and submit your mentorship request. Mentors review your profile and availability slots before accepting, and active allotments appear on your dashboard immediately.',
        links: [
          { label: 'Browse Mentors', to: '/dashboard/student/discover' },
          { label: 'View My Requests', to: '/dashboard/student/requests' },
        ],
      };
    }

    if (/how (does|do)|match|skill|radar|bridge/i.test(text)) {
      const bridge = await mentorshipsApi.getSkillBridge().catch(() => null);
      const rawTopic = bridge?.next_topic;
      const topicTitle = typeof rawTopic === 'string' ? rawTopic : rawTopic?.title;
      const topicMins =
        typeof rawTopic === 'object' && rawTopic ? rawTopic.suggested_duration_minutes || 45 : 45;
      const topicNote = topicTitle
        ? ` Next AI-suggested topic: "${topicTitle}" (suggested time: ~${topicMins}m).`
        : ' Recommended sessions typically run ~45m depending on your goals.';
      return {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: `MentorLink matches your degree track, target roles, and technical skills against alumni mentors, then visualizes overlapping vs. gap skills on your interactive Skill-Bridge Radar.${topicNote}`,
        links: [{ label: 'Open My Mentorship', to: '/dashboard/student/mentorship' }],
      };
    }

    const [profile, suggested, browse] = await Promise.all([
      studentsApi.getMeProfile().catch(() => null),
      studentsApi.getMeSuggestedMentors(8).catch(() => []),
      studentsApi.browseMentors({ per_page: 20 }).catch(() => ({ mentors: [], pagination: { total: 0 } })),
    ]);

    const poolMap = new Map<string, SuggestedMentorItem>();
    for (const m of [...suggested, ...(browse.mentors || [])]) {
      if (!poolMap.has(m.id)) poolMap.set(m.id, m);
    }

    const ranked = rankMentorsForQuery(text, Array.from(poolMap.values()), profile);
    return {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      text: ranked.length
        ? 'Here are the closest open alumni mentors for that query:'
        : 'No open alumni mentors match right now. You can browse all mentors in Discovery.',
      matches: ranked,
    };
  }

  async function loadMentorTranscriptContext(mentees: MentorMenteeItem[]): Promise<{
    target: MentorMenteeItem | null;
    transcript: MenteeTranscriptRecord | null;
    isNew: boolean;
  }> {
    if (!Array.isArray(mentees) || mentees.length === 0) {
      return { target: null, transcript: null, isNew: false };
    }
    const ordered = activeMenteeId
      ? [
          ...mentees.filter((m) => m.relationship.id === activeMenteeId),
          ...mentees.filter((m) => m.relationship.id !== activeMenteeId),
        ]
      : mentees;

    for (const item of ordered) {
      const [prog, sess] = await Promise.all([
        mentorshipsApi.getProgress(item.relationship.id).catch(() => []),
        mentorshipsApi.getSessions(item.relationship.id).catch(() => []),
      ]);
      const transcript = extractLatestTranscript(prog, item.relationship.id);
      const isNew = isNewlyAllottedMentee(sess, item.session_summary);
      if (transcript || item.relationship.id === activeMenteeId) {
        return { target: item, transcript, isNew };
      }
    }

    const first = ordered[0];
    const firstSess = await mentorshipsApi.getSessions(first.relationship.id).catch(() => []);
    return {
      target: first,
      transcript: extractLatestTranscript([], first.relationship.id),
      isNew: isNewlyAllottedMentee(firstSess, first.session_summary),
    };
  }

  async function askMentor(text: string): Promise<ChatMessage> {
    if (/transcript|custom|lesson|syllabus|fresh|newly\s*allot|new\s*mentee/i.test(text)) {
      const mentees = await mentorsApi.getMeMentees().catch(() => []);
      const { target, transcript, isNew } = await loadMentorTranscriptContext(mentees);
      if (!target) {
        return {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: 'Once an allotment is active, you can add the mentee transcript from Mentor Dashboard or the Mentee Skill Radar card to tailor Guide chat, the Skill Spider Chart, and custom lesson plans.',
          links: [{ label: 'Open Requests & Allotments', to: '/dashboard/mentor/requests' }],
        };
      }
      const name = target.student?.display_name || 'your mentee';
      const firstName = name.split(' ')[0];
      if (!transcript) {
        return {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: isNew
            ? `${name} is newly allotted and has no transcript uploaded yet. Click the highlighted "Add Transcript" button on your Mentor Dashboard to build the Skill Spider Chart and generate a custom lesson plan — and message ${firstName} to schedule your first meeting.`
            : `No transcript is saved for ${name} yet. Click "Add Transcript" inside the Mentee Skill Radar card to extract skill gaps and suggest new upcoming milestones.`,
          links: isNew
            ? [
                { label: `Chat with ${firstName} to Schedule`, to: `/dashboard/mentor/messages?mentee=${target.relationship.id}` },
                { label: 'Open Session Plan', to: `/dashboard/mentor/mentees?plan=${target.relationship.id}` },
              ]
            : [{ label: 'Open Mentee Skill Radar', to: '/dashboard/mentor/mentees' }],
        };
      }

      const lessonPreview = transcript.customLessons
        .slice(0, 3)
        .map((l, idx) => `${idx + 1}. ${l.title} (~${l.suggestedDurationMinutes}m)`)
        .join('; ');
      const milestonePreview = transcript.suggestedMilestones
        .slice(0, 2)
        .map((m) => `"${m.title}" (${m.timeframe})`)
        .join(', ');

      return {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: isNew
          ? `Transcript plan for ${name}: ${transcript.summary} Custom Lesson Plan: ${lessonPreview}. Next, chat with ${firstName} to schedule your kickoff meeting!`
          : `Transcript update for ${name}: ${transcript.summary} Suggested upcoming milestones: ${milestonePreview || 'check Skill Radar card'}. Lesson modules: ${lessonPreview}.`,
        links: [
          {
            label: isNew ? `Chat with ${firstName} to Schedule` : `Message ${firstName}`,
            to: `/dashboard/mentor/messages?mentee=${target.relationship.id}`,
          },
          {
            label: 'Open Custom Lesson Plan',
            to: `/dashboard/mentor/mentees?plan=${target.relationship.id}`,
          },
        ],
      };
    }

    if (/task|allot|milestone|progress/i.test(text)) {
      const mentees = await mentorsApi.getMeMentees().catch(() => []);
      const { target, transcript } = await loadMentorTranscriptContext(mentees);
      const msHint =
        transcript && transcript.suggestedMilestones.length > 0
          ? ` Transcript-suggested milestones for ${target?.student?.display_name || 'your mentee'}: ${transcript.suggestedMilestones
              .slice(0, 2)
              .map((m) => `"${m.title}" (${m.timeframe})`)
              .join(', ')}.`
          : '';
      return {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: `Select a mentee at the top of your Mentor Dashboard and click "+ Allot Task" in Allotted Tasks & Milestones (or "+ Allot" on transcript milestone ideas in the Skill Radar card).${msHint} Updates sync directly with the student dashboard and feed their Skill-Bridge readiness.`,
        links: [{ label: 'Open Mentees Workspace', to: '/dashboard/mentor/mentees' }],
      };
    }

    if (/attend|session|schedul|radar|skill/i.test(text)) {
      const [bridge, mentees] = await Promise.all([
        mentorshipsApi.getSkillBridge(activeMenteeId).catch(() => null),
        mentorsApi.getMeMentees().catch(() => []),
      ]);
      const { target, transcript, isNew } = await loadMentorTranscriptContext(mentees);
      const rawTopic = bridge?.next_topic;
      const bridgeTitle = typeof rawTopic === 'string' ? rawTopic : rawTopic?.title;
      const bridgeMins =
        typeof rawTopic === 'object' && rawTopic ? rawTopic.suggested_duration_minutes || 45 : 45;
      const transcriptLesson = transcript?.customLessons?.[0];
      const topicTitle = transcriptLesson?.title || bridgeTitle;
      const topicMins = transcriptLesson?.suggestedDurationMinutes || bridgeMins;
      const nextHint = topicTitle
        ? ` Next AI-recommended focus is "${topicTitle}" (suggested time: ~${topicMins}m).`
        : ' Recommended AI-planned sessions default to ~45m across Diploma and Degree tracks.';
      const scheduleTip =
        isNew && target
          ? ` Since ${target.student?.display_name || 'this mentee'} is newly allotted, chat with them to schedule your kickoff meeting.`
          : '';
      return {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: `Use the Mentee Skill-Bridge card on your dashboard to inspect skill gaps and click "Schedule Recommended Topic" to book a sync.${nextHint}${scheduleTip} Confirmed sessions require mutual attendance sign-off from both you and your mentee.`,
        links:
          isNew && target
            ? [
                { label: 'Chat to Schedule', to: `/dashboard/mentor/messages?mentee=${target.relationship.id}` },
                { label: 'Manage Mentees', to: '/dashboard/mentor/mentees' },
              ]
            : [{ label: 'Manage Mentees', to: '/dashboard/mentor/mentees' }],
      };
    }

    const [mentees, allotments, requests] = await Promise.all([
      mentorsApi.getMeMentees().catch(() => []),
      mentorsApi.getAllotments().catch(() => []),
      mentorsApi.getMeRequests().catch(() => []),
    ]);

    const { target, transcript, isNew } = await loadMentorTranscriptContext(mentees);
    const activeCount = Array.isArray(mentees) ? mentees.length : 0;
    const pendingAllots = Array.isArray(allotments) ? allotments.length : 0;
    const pendingReqs = Array.isArray(requests)
      ? requests.filter((r) => ['pending', 'pending_mentor'].includes(r.status)).length
      : 0;

    const names = (mentees as MentorMenteeItem[])
      .map((m) => m.student?.display_name)
      .filter(Boolean)
      .slice(0, 4);

    const transcriptNote =
      transcript && target
        ? ` Synced transcript for ${target.student?.display_name || 'mentee'} highlights ${
            transcript.focusGapSkills.slice(0, 2).join(', ') || 'custom goals'
          }.`
        : isNew && target
          ? ` ${target.student?.display_name || 'Your newly allotted mentee'} needs a transcript & first meeting scheduled via chat.`
          : '';

    return {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      text:
        activeCount > 0
          ? `You currently mentor ${activeCount} active student(s) (${names.join(', ')}), with ${pendingReqs} incoming request(s) and ${pendingAllots} pending allotment(s).${transcriptNote}`
          : `You have ${pendingReqs} incoming mentorship request(s) and ${pendingAllots} pending allotment(s) waiting in your inbox.`,
      links: [
        { label: 'Open Allotments & Requests', to: '/dashboard/mentor/requests' },
        { label: 'View Mentees', to: '/dashboard/mentor/mentees' },
      ],
    };
  }

  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || pending) return;
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: 'user', text }]);
    setDraft('');
    setPending(true);

    try {
      const reply = isMentor ? await askMentor(text) : await askStudent(text);
      setMessages((prev) => [...prev, reply]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: 'Could not load live suggestions right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="gloss-green fixed bottom-5 right-6 z-40 flex w-max items-center gap-2 rounded-full pl-3.5 pr-4 py-2.5 border border-[#143026]/15 dark:border-white/20 shadow-lg cursor-pointer hover-lift"
        aria-label="Open MentorLink Guide"
      >
        <Sparkles size={15} className="text-emerald-700 dark:text-emerald-200 shrink-0" aria-hidden="true" />
        <span className="text-sm font-semibold tracking-tight">Guide</span>
      </button>
    );
  }

  return (
    <section
      className="fixed bottom-5 right-6 z-[80] flex w-[min(100vw-2rem,400px)] h-[min(560px,calc(100vh-7rem))] flex-col overflow-hidden rounded-[28px] bg-[#f7fbf8] text-[#143026] border border-black/10 shadow-[0_24px_80px_rgba(45,83,55,0.2)] dark:bg-[#141c19] dark:text-white dark:border-white/10 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      aria-label="MentorLink Guide"
    >
      <div className="gloss-green px-4 pt-4 pb-3.5 flex items-center justify-between gap-3 shrink-0">
        <div className="relative flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-2xl bg-emerald-600/15 border border-emerald-700/20 dark:bg-white/15 dark:border-white/25 flex items-center justify-center shrink-0">
            <Sparkles size={16} className="text-emerald-700 dark:text-white" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight leading-none">Guide</h2>
            <p className="text-[12px] text-[#143026]/70 dark:text-white/75 mt-1 leading-snug">
              {isMentor
                ? 'Quick guidance for mentees, tasks, and sessions.'
                : 'Matches live MentorLink mentors to your goals.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="relative w-8 h-8 rounded-full border border-[#143026]/15 text-[#143026]/75 hover:text-[#143026] hover:bg-black/5 dark:border-white/25 dark:text-white/80 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Close guide"
        >
          <X size={15} />
        </button>
      </div>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3" aria-live="polite">
        {messages.map((message) => (
          <div
            key={message.id}
            data-latest={message.id === messages[messages.length - 1]?.id ? 'true' : undefined}
            className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
          >
            <div
              className={
                message.role === 'user'
                  ? 'max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-3.5 py-2.5 text-[13px] leading-relaxed text-white'
                  : 'max-w-[92%] space-y-2'
              }
            >
              <p
                className={
                  message.role === 'assistant'
                    ? 'rounded-2xl rounded-bl-md bg-white border border-black/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#143026] dark:bg-white/[0.04] dark:border-white/10 dark:text-white/90'
                    : ''
                }
              >
                {message.text}
              </p>

              {message.matches?.map((match) => (
                <div
                  key={match.id}
                  className="rounded-2xl border border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.03] px-3.5 py-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold tracking-tight">{match.name}</p>
                      <p className="text-[12px] text-[#143026]/55 dark:text-white/50">
                        {match.role} · {match.company}
                      </p>
                    </div>
                    <span className={`text-[11px] font-semibold ${fitClass(match.fit)}`}>
                      {match.fit}
                    </span>
                  </div>
                  <p className="text-[12px] leading-relaxed text-[#143026]/75 dark:text-white/70">
                    {match.reason}
                  </p>
                  <Link
                    to={`/dashboard/student/discover?request=${match.id}`}
                    onClick={() => setOpen(false)}
                    className="inline-flex text-[12px] font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                  >
                    Request this mentor &rarr;
                  </Link>
                </div>
              ))}

              {message.links && message.links.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {message.links.map((lnk) => (
                    <Link
                      key={lnk.to}
                      to={lnk.to}
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                    >
                      {lnk.label} &rarr;
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <p className="text-[12px] text-[#143026]/45 dark:text-white/40 px-1">
            {isMentor ? 'Checking your mentorship workspace…' : 'Looking through alumni mentors…'}
          </p>
        )}
      </div>

      {messages.length === 1 && (
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => ask(prompt)}
              className="rounded-full border border-black/10 px-3 py-1.5 text-[11px] text-[#143026]/75 hover:bg-black/5 dark:border-white/10 dark:text-white/75 dark:hover:bg-white/5 cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form
        className="p-3 border-t border-black/10 bg-[#f7fbf8] dark:border-white/10 dark:bg-[#141c19] flex items-center gap-2 shrink-0"
        onSubmit={(event) => {
          event.preventDefault();
          ask(draft);
        }}
      >
        <input
          ref={field}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={isMentor ? 'Ask about mentees or sessions' : 'Describe the role you want'}
          aria-label="Ask MentorLink Guide"
          className="flex-1 bg-white border border-black/10 rounded-full px-4 py-2.5 text-[13px] text-[#143026] placeholder:text-[#143026]/40 dark:bg-white/[0.04] dark:border-white/10 dark:text-white dark:placeholder:text-white/35 outline-none focus:border-emerald-600/70"
        />
        <button
          type="submit"
          disabled={!draft.trim() || pending}
          className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
          aria-label="Send"
        >
          <ArrowUp size={16} />
        </button>
      </form>
    </section>
  );
}
