import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { askAide, type AideTurn } from '@/api/assistant';
import { useOptionalAuth } from '@/context/AuthContext';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  animate?: boolean;
}

const INSTANT = import.meta.env.MODE === 'test';
const TYPE_MS = INSTANT ? 0 : 18;

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function TypedReply({ text, animate, onTick }: { text: string; animate?: boolean; onTick: () => void }) {
  const reduced = prefersReducedMotion();
  const shouldType = Boolean(animate) && !reduced && text.length > 0;
  const [count, setCount] = useState(shouldType ? 1 : text.length);

  useEffect(() => {
    if (!shouldType || count >= text.length) return;
    const timer = window.setTimeout(() => {
      const step = INSTANT ? text.length : Math.max(1, Math.ceil(text.length / 140));
      setCount((current) => Math.min(text.length, current + step));
      onTick();
    }, TYPE_MS);
    return () => window.clearTimeout(timer);
  }, [shouldType, count, text, onTick]);

  const shown = text.slice(0, count);
  const typing = shouldType && count < text.length;

  return (
    <>
      {shown}
      {typing && (
        <span
          className="ml-0.5 inline-block h-[0.9em] w-[1.5px] translate-y-[1px] bg-current animate-pulse"
          aria-hidden="true"
        />
      )}
    </>
  );
}

const STUDENT_PROMPTS = ['Where am I on my skills?', 'What should I practice next?', 'How do I prepare for the next session?'];

const MENTOR_PROMPTS = ['How is this mentee doing?', 'What should we cover next?', 'What did the latest report say?'];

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
    ? 'Ask what they should work on next.'
    : 'Ask what you should work on next.';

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
  }, [openingText, activeMenteeId]);

  useEffect(() => {
    if (!open) return;
    field.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const stickToBottom = useCallback(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, []);

  useEffect(() => {
    stickToBottom();
  }, [messages, pending, open, stickToBottom]);

  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || pending) return;
    const history: AideTurn[] = messages
      .filter((message) => message.id !== 'opening')
      .map((message) => ({ role: message.role, text: message.text }));
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: 'user', text }]);
    setDraft('');
    setPending(true);
    try {
      const reply = await askAide(text, activeMenteeId, history);
      setMessages((prev) => [...prev, { id: `assistant-${Date.now()}`, role: 'assistant', text: reply, animate: true }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: 'I could not answer just now. Try again in a moment.',
          animate: true,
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
        aria-label="Open MentorLink Spark"
      >
        <Sparkles size={15} className="text-emerald-700 dark:text-emerald-200 shrink-0" aria-hidden="true" />
        <span className="text-sm font-semibold tracking-tight">Spark</span>
      </button>
    );
  }

  return (
    <section
      className="fixed bottom-5 right-6 z-[80] flex w-[min(100vw-2rem,400px)] h-[min(560px,calc(100vh-7rem))] flex-col overflow-hidden rounded-[28px] bg-[#f7fbf8] text-[#143026] border border-black/10 shadow-[0_24px_80px_rgba(45,83,55,0.2)] dark:bg-[#141c19] dark:text-white dark:border-white/10 dark:shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      aria-label="MentorLink Spark"
    >
      <div className="gloss-green px-4 pt-4 pb-3.5 flex items-center justify-between gap-3 shrink-0">
        <div className="relative flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-2xl bg-emerald-600/15 border border-emerald-700/20 dark:bg-white/15 dark:border-white/25 flex items-center justify-center shrink-0">
            <Sparkles size={16} className="text-emerald-700 dark:text-white" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight leading-none">Spark</h2>
            <p className="text-[12px] text-[#143026]/70 dark:text-white/75 mt-1 leading-snug">
              {isMentor ? 'Clarity for their next move.' : 'Clarity for your next move.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="relative w-8 h-8 rounded-full border border-[#143026]/15 text-[#143026]/75 hover:text-[#143026] hover:bg-black/5 dark:border-white/25 dark:text-white/80 dark:hover:text-white dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Close Spark"
        >
          <X size={15} />
        </button>
      </div>

      <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3" aria-live="polite">
        {messages.map((message) => (
          <div
            key={message.id}
            className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
          >
            <p
              className={
                message.role === 'user'
                  ? 'max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-3.5 py-2.5 text-[13px] leading-relaxed text-white'
                  : 'max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-md bg-white border border-black/10 px-3.5 py-2.5 text-[13px] leading-relaxed text-[#143026] dark:bg-white/[0.04] dark:border-white/10 dark:text-white/90'
              }
            >
              {message.role === 'assistant' ? (
                <TypedReply text={message.text} animate={message.animate} onTick={stickToBottom} />
              ) : (
                message.text
              )}
            </p>
          </div>
        ))}
        {pending && (
          <p className="text-[12px] text-[#143026]/45 dark:text-white/40 px-1">Thinking…</p>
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
          placeholder={isMentor ? 'Ask about this mentee' : 'Ask about your skills'}
          aria-label="Ask MentorLink Spark"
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
