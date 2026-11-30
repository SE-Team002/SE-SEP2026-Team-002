import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUp, Sparkles, X } from 'lucide-react';
import { studentsApi, type SuggestedMentorItem } from '@/api/students';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  matches?: SuggestedMentorItem[];
}

const PROMPTS = ['Who fits my goal?', 'How does matching work?', 'How does approval work?'];

const OPENING: ChatMessage = {
  id: 'opening',
  role: 'assistant',
  text: 'Ask who fits your saved goal or how MentorLink matching works. I fetch live mentor recommendations from the backend.',
};

export default function MentorAssistant() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([OPENING]);
  const scroller = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const onMessagesPage = location.pathname.includes('/messages');

  useEffect(() => {
    if (!open) return;
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, pending, open]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setDraft('');
    setPending(true);

    try {
      if (/approv|request/i.test(trimmed)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: 'Send a mentorship request from Mentor Discovery. Once the mentor accepts, your mentorship activates immediately (or admin can run batch auto-allotment).',
          },
        ]);
      } else if (/how (does|do)|how matching/i.test(trimmed)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: 'MentorLink ranks mentors using skill overlap, time-slot overlap, goal overlap, and all-MiniLM-L6-v2 semantic cosine similarity.',
          },
        ]);
      } else {
        const matches = await studentsApi.getMeSuggestedMentors(3);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: matches.length
              ? 'Here are your top live mentor recommendations from the backend:'
              : 'No open mentors are available right now.',
            matches,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the backend right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`fixed ${onMessagesPage ? 'top-20 right-5' : 'bottom-5 right-5'} z-40 btn-primary rounded-full px-4 py-2.5 text-xs font-bold shadow-lg flex items-center gap-2 cursor-pointer`}
      >
        <Sparkles size={14} />
        {open ? 'Close Guide' : 'Mentor Guide'}
      </button>

      {open && (
        <div className={`fixed ${onMessagesPage ? 'top-36 right-5' : 'bottom-16 right-5'} z-40 w-[340px] max-w-[calc(100vw-2.5rem)] card p-4 shadow-2xl flex flex-col gap-3 max-h-[70vh]`}>
          <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-2">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-emerald-500" />
              <span className="font-bold text-xs">MentorLink Guide</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-black/50 dark:text-white/50">
              <X size={15} />
            </button>
          </div>

          <div ref={scroller} className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
            {messages.map((msg) => (
              <div key={msg.id} className={msg.role === 'user' ? 'text-right' : 'text-left'}>
                <div
                  className={
                    msg.role === 'user'
                      ? 'inline-block rounded-2xl px-3 py-2 bg-emerald-600 text-white'
                      : 'inline-block rounded-2xl px-3 py-2 bg-black/5 dark:bg-white/5 text-black dark:text-white'
                  }
                >
                  <p>{msg.text}</p>
                  {msg.matches && msg.matches.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {msg.matches.map((m) => (
                        <Link
                          key={m.id}
                          to={`/dashboard/student/discover?request=${m.id}`}
                          onClick={() => setOpen(false)}
                          className="block p-2 rounded-xl bg-white/70 dark:bg-black/30 border border-black/10 dark:border-white/10 hover:border-emerald-500"
                        >
                          <p className="font-bold">{m.display_name}</p>
                          <p className="text-[10px] opacity-70">
                            {m.current_role} · {m.match_percent}% match (cos {(m.cosine_similarity ?? 0).toFixed(2)})
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {pending && <p className="text-[11px] opacity-50">Checking live matches...</p>}
          </div>

          <div className="flex flex-wrap gap-1">
            {PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => send(p)}
                className="text-[10px] px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
            className="flex gap-1.5"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about mentors..."
              className="input flex-1 text-xs py-1.5"
            />
            <button type="submit" disabled={pending || !draft.trim()} className="btn-primary px-3 py-1.5 disabled:opacity-40">
              <ArrowUp size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
