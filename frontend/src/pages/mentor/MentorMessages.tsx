import { useState, useRef, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, Search, Target, ArrowLeft, CheckCircle2 } from 'lucide-react';
import {
  getAssignedMentees,
  AssignedMentee,
  sendMenteeMessage,
} from '@/mock/mentorData';

export default function MentorMessages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mentees, setMentees] = useState<AssignedMentee[]>([]);
  const [selectedMenteeId, setSelectedMenteeId] = useState<string>('m-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Initialize and load mentees
  useEffect(() => {
    const list = getAssignedMentees();
    setMentees(list);

    const queryMentee = searchParams.get('mentee');
    if (queryMentee && list.some((m) => m.id === queryMentee)) {
      setSelectedMenteeId(queryMentee);
    } else if (list.length > 0) {
      setSelectedMenteeId(list[0].id);
    }
  }, [searchParams]);

  const activeMentee = mentees.find((m) => m.id === selectedMenteeId) || mentees[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMentee?.messages]);

  function handleSelectMentee(id: string) {
    setSelectedMenteeId(id);
    setSearchParams({ mentee: id });
  }

  function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !activeMentee) return;

    sendMenteeMessage(activeMentee.id, input.trim());
    setMentees(getAssignedMentees());
    setInput('');
  }

  const filteredMentees = mentees.filter((m) =>
    m.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.degree.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.roll.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="card p-0 flex flex-col md:flex-row h-[calc(100vh-120px)] overflow-hidden m-4 sm:m-6 text-black dark:text-white">
      {/* ═════════════════════════════════════════════════════════════════════
          LEFT SIDEBAR: MENTEE CONVERSATIONS LIST
          ═════════════════════════════════════════════════════════════════════ */}
      <aside className="w-full md:w-80 lg:w-96 border-b md:border-b-0 md:border-r border-black/10 dark:border-white/10 flex flex-col shrink-0 bg-black/5 dark:bg-white/[0.02]">
        {/* Search & Header */}
        <div className="p-4 border-b border-black/10 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-black dark:text-white">Mentee Chats</h2>
            <span className="badge-emerald text-[10px] font-mono">
              {mentees.length} Active
            </span>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-2.5 text-black/40 dark:text-white/40" />
            <input
              type="text"
              placeholder="Search mentee or roll..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-8 py-1.5 text-xs w-full"
            />
          </div>
        </div>

        {/* Mentee List */}
        <div className="flex-1 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
          {filteredMentees.map((mentee) => {
            const isSelected = mentee.id === selectedMenteeId;
            const lastMsg = mentee.messages[mentee.messages.length - 1];

            return (
              <button
                key={mentee.id}
                type="button"
                onClick={() => handleSelectMentee(mentee.id)}
                className={`w-full p-3.5 text-left transition-all flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/15 border-l-4 border-emerald-500'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <div className="relative shrink-0">
                  <div className={`w-10 h-10 rounded-xl ${mentee.avatarColor} text-white font-bold flex items-center justify-center text-xs shadow-xs`}>
                    {mentee.initial}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-black" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className={`text-xs font-bold truncate ${isSelected ? 'text-emerald-700 dark:text-emerald-300' : 'text-black dark:text-white'}`}>
                      {mentee.studentName}
                    </p>
                    <span className="text-[10px] text-black/40 dark:text-white/40 font-mono shrink-0 ml-1">
                      {lastMsg?.sentAt || 'Today'}
                    </span>
                  </div>

                  <p className="text-[11px] text-black/50 dark:text-white/50 truncate">
                    {mentee.degree.split('in ')[1] || mentee.degree}
                  </p>

                  <p className="text-[11px] text-black/70 dark:text-white/70 truncate mt-1 italic">
                    {lastMsg ? `${lastMsg.isOwn ? 'You: ' : ''}${lastMsg.content}` : 'No messages yet'}
                  </p>
                </div>
              </button>
            );
          })}

          {filteredMentees.length === 0 && (
            <div className="p-6 text-center text-xs text-black/40 dark:text-white/40">
              No mentees match your search.
            </div>
          )}
        </div>
      </aside>

      {/* ═════════════════════════════════════════════════════════════════════
          RIGHT CANVAS: ACTIVE CONVERSATION THREAD
          ═════════════════════════════════════════════════════════════════════ */}
      <section className="flex-1 flex flex-col min-w-0 bg-transparent">
        {/* Chat Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-xl ${activeMentee?.avatarColor} text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs`}>
              {activeMentee?.initial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-black dark:text-white text-sm truncate">
                  {activeMentee?.studentName}
                </h2>
                <span className="badge-emerald text-[9px] font-mono">
                  {activeMentee?.roll}
                </span>
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 truncate">
                {activeMentee?.degree} &bull; {activeMentee?.term}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/mentor/dashboard"
              className="btn-secondary py-1.5 px-3 text-xs font-semibold flex items-center gap-1.5"
            >
              <Target size={13} className="text-emerald-500" />
              <span>Allotted Tasks</span>
            </Link>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-transparent">
          <div className="flex justify-center">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-black/50 dark:text-white/50">
              Active Mentorship Session
            </span>
          </div>

          {activeMentee?.messages.map((msg) => (
            <div key={msg.id} className={`flex gap-2.5 ${msg.isOwn ? 'flex-row-reverse' : ''}`}>
              {!msg.isOwn && (
                <div className={`w-7 h-7 rounded-lg ${activeMentee.avatarColor} text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5 shadow-xs`}>
                  {activeMentee.initial}
                </div>
              )}
              <div className={`max-w-[75%] sm:max-w-[70%] ${msg.isOwn ? 'items-end flex flex-col' : ''}`}>
                <div
                  className={`px-3.5 py-2 text-xs leading-relaxed rounded-2xl ${
                    msg.isOwn
                      ? 'bg-emerald-600 text-white font-medium shadow-[0_2px_12px_rgba(5,150,105,0.35)]'
                      : 'bg-black/5 dark:bg-white/10 text-black dark:text-white border border-black/10 dark:border-white/10 font-medium backdrop-blur-md'
                  }`}
                >
                  {msg.content}
                </div>
                <p className="text-[10px] text-black/40 dark:text-white/40 mt-1 font-mono">
                  {msg.sentAt}
                </p>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSendMessage} className="p-3 sm:p-4 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${activeMentee?.studentName.split(' ')[0]}...`}
              className="input flex-1 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="btn-primary py-2 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <span>Send</span>
              <Send size={13} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
