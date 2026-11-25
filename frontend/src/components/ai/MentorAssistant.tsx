import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { useStudentProfile } from '@/mock/studentProfile';
import type { DiscoveryMentor } from '@/mock/mentorshipFlow';
import { studentsApi } from '@/api/students';
import { replyToStudent } from '@/utils/mentorAssistant';
import type { MentorMatch } from '@/utils/mentorMatch';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  matches?: MentorMatch[];
}

const PROMPTS = ['Who fits my goal?', 'I want to become a product manager', 'How does approval work?'];

const OPENING: ChatMessage = {
  id: 'opening',
  role: 'assistant',
  text: 'Ask who fits your saved goal, or describe the role you want. I rank the alumni already in MentorLink, on this device.',
};

function fitClass(fit: MentorMatch['fit']) {
  if (fit === 'Strong') return 'text-emerald-700 dark:text-emerald-300';
  if (fit === 'Partial') return 'text-amber-700 dark:text-amber-200';
  return 'text-[#143026]/50 dark:text-white/55';
}

export default function MentorAssistant() {
  const profile = useStudentProfile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([OPENING]);
  const [liveMentors, setLiveMentors] = useState<DiscoveryMentor[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!open || liveMentors.length > 0) return;
    studentsApi
      .browseMentors()
      .then((res) => {
        if (!Array.isArray(res.mentors)) return;
        setLiveMentors(
          res.mentors.map((m: any) => ({
            id: m.id,
            name: m.name || m.display_name || 'Mentor',
            role: m.current_role || 'Mentor',
            company: m.company || 'Partner',
            industry: m.industry || 'Technology',
            skills: m.skills || [],
            yearsExperience: m.years_experience || 0,
            graduationYear: m.graduation_year || 2021,
            isAvailable: m.is_available ?? m.is_open ?? true,
            maxMentees: m.max_mentees || 1,
            activeMenteeCount: m.active_mentee_count || 0,
            bio: m.bio || '',
          }))
        );
      })
      .catch(() => {});
  }, [open, liveMentors.length]);

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
  }, [open]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const latest = node.querySelector('[data-latest="true"]');
    if (latest instanceof HTMLElement) {
      const top = latest.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop;
      node.scrollTop = Math.max(0, top - 8);
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [messages, pending, open]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  function ask(raw: string) {
    const text = raw.trim();
    if (!text || pending) return;
    const userMessage: ChatMessage = { id: `user-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMessage]);
    setDraft('');
    setPending(true);
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
    timer.current = window.setTimeout(() => {
      const reply = replyToStudent(text, profile, liveMentors);
      setMessages((prev) => [
        ...prev,
        { id: `assistant-${Date.now()}`, role: 'assistant', text: reply.text, matches: reply.matches },
      ]);
      setPending(false);
    }, delay);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="gloss-green fixed bottom-28 right-4 z-40 flex w-max items-center gap-2.5 rounded-full pl-3 pr-4 py-2.5 border border-[#143026]/15 dark:border-white/20 cursor-pointer"
      >
        <Sparkles size={15} className="text-white" aria-hidden />
        <span className="text-sm font-semibold tracking-tight">Guide</span>
      </button>
    );
  }

  return (
    <section
      className="fixed bottom-28 right-4 z-[80] flex w-[min(100vw-2rem,400px)] h-[min(620px,calc(100vh-10.5rem))] flex-col overflow-hidden rounded-[28px] bg-[#f7fbf8] text-[#143026] border border-black/10 shadow-[0_24px_80px_rgba(45,83,55,0.16)] dark:bg-[#141c19] dark:text-white dark:border-white/10 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      aria-label="MentorLink guide"
    >
      <div
        className="gloss-green px-4 pt-4 pb-3.5 flex items-center justify-between gap-3 shrink-0"
      >
        <div className="relative flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Sparkles size={16} className="text-white" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight leading-none">Guide</h2>
            <p className="text-[12px] text-[#143026]/70 dark:text-white/75 mt-1 leading-snug">Ranks alumni on this device. Nothing is sent to a server.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="relative w-8 h-8 rounded-full border border-[#143026]/15 text-[#143026]/70 hover:text-[#143026] hover:bg-black/5 dark:border-white/25 dark:text-white/80 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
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
            <div className={message.role === 'user' ? 'max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-3.5 py-2.5 text-[13px] leading-relaxed' : 'max-w-[92%] space-y-2'}>
              <p className={message.role === 'assistant' ? 'rounded-2xl rounded-bl-md bg-white border border-black/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#143026] dark:bg-white/[0.04] dark:border-white/10 dark:text-white/90' : ''}>
                {message.text}
              </p>
              {message.matches?.map((match) => (
                <div key={match.mentor.id} className="rounded-2xl border border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-white/[0.03] px-3.5 py-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold tracking-tight">{match.mentor.name}</p>
                      <p className="text-[12px] text-[#143026]/55 dark:text-white/50">{match.mentor.role} · {match.mentor.company}</p>
                    </div>
                    <span className={`text-[11px] font-semibold ${fitClass(match.fit)}`}>{match.fit}</span>
                  </div>
                  <p className="text-[12px] leading-relaxed text-[#143026]/75 dark:text-white/70">{match.reason}</p>
                  <Link
                    to={`/dashboard/student/discover?request=${match.mentor.id}`}
                    onClick={() => setOpen(false)}
                    className="inline-flex text-[12px] font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-200"
                  >
                    Request this mentor
                  </Link>
                </div>
              ))}
            </div>
          </div>
        ))}
        {pending && (
          <p className="text-[12px] text-[#143026]/45 dark:text-white/40 px-1">Looking through the alumni list…</p>
        )}
      </div>

      {messages.length === 1 && (
        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {PROMPTS.map((prompt) => (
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
          placeholder="Describe the role you want"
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
