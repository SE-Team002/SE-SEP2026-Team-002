import { useState, useRef, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, Search, Target, Paperclip, FileText, Download, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { AssignedMentee } from '@/mock/mentorData';
import { mentorsApi } from '@/api/mentors';
import { messagesApi } from '@/api/messages';
import { openAuthenticatedUpload } from '@/api/uploads';

interface MentorChatMsg {
  id: string;
  senderName: string;
  content: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  fileSize?: number | null;
  sentAt: string;
  isOwn: boolean;
}

interface LiveMentee extends Omit<AssignedMentee, 'messages'> {
  resumeUrl?: string | null;
  messages: MentorChatMsg[];
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MentorMessages() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mentees, setMentees] = useState<LiveMentee[]>([]);
  const [selectedMenteeId, setSelectedMenteeId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function mapBackendMessages(msgs: any[], studentName: string): MentorChatMsg[] {
    return msgs.map((apiMsg: any) => ({
      id: apiMsg.id,
      senderName: apiMsg.sender?.display_name || (apiMsg.sender_id === user?.id ? 'Me' : studentName),
      content: apiMsg.body,
      attachmentUrl: apiMsg.attachment_url || null,
      attachmentName: apiMsg.attachment_name || null,
      fileSize: apiMsg.file_size || null,
      sentAt: apiMsg.sent_at
        ? new Date(apiMsg.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      isOwn: apiMsg.sender_id === user?.id || apiMsg.sender?.email === user?.email,
    }));
  }

  // Initialize and load mentees
  useEffect(() => {
    let isMounted = true;

    async function loadBackendMentees() {
      try {
        const apiMentees = await mentorsApi.getMentees();
        if (Array.isArray(apiMentees) && isMounted) {
          const mapped: LiveMentee[] = apiMentees.map((m: any, idx: number) => {
            const st = m.student || {};
            const rel = m.relationship || {};
            const name = st.display_name || 'Student Mentee';
            const initial = name.split(' ').map((p: string) => p[0]).join('').toUpperCase().slice(0, 2);
            return {
              id: rel.id || `m-backend-${idx}`,
              studentName: name,
              roll: st.email || st.cohort || 'IITM BS',
              degree: st.program ? `${st.program}${st.academic_level ? ' (' + st.academic_level + ')' : ''}` : 'BS Data Science',
              term: st.academic_level || 'Degree Level',
              cgpa: 8.7,
              initial: initial || 'SM',
              avatarColor: idx % 2 === 0 ? 'bg-emerald-600' : 'bg-yellow-500',
              goal: st.mentoring_needs || st.career_interests?.join(', ') || 'Mentorship guidance',
              startDate: rel.started_at ? rel.started_at.split('T')[0] : 'Recent',
              meetingCount: m.session_summary?.completed || 0,
              nextMeeting: 'To be scheduled',
              meetingTime: 'Google Meet',
              pendingMeetingConfirm: false,
              status: 'On Track',
              unreadCount: 0,
              tasks: [],
              resumeUrl: st.resume_url || null,
              messages: [],
            };
          });

          setMentees(mapped);

          const queryMentee = searchParams.get('mentee');
          if (queryMentee && mapped.some((m) => m.id === queryMentee)) {
            setSelectedMenteeId(queryMentee);
          } else if (mapped.length > 0) {
            setSelectedMenteeId(mapped[0].id);
          }
          return;
        }
      } catch (err) {
        console.warn('Could not load mentees from backend', err);
      }

      if (isMounted) {
        setMentees([]);
      }
    }

    loadBackendMentees();
    return () => {
      isMounted = false;
    };
  }, [searchParams]);

  const activeMentee = mentees.find((m) => m.id === selectedMenteeId) || mentees[0];
  const isBackendPair = activeMentee?.id && activeMentee.id.includes('-') && activeMentee.id.length > 30;

  // Poll backend messages if selected mentee is a backend relationship
  useEffect(() => {
    if (!isBackendPair || !activeMentee) return;
    let isMounted = true;

    async function fetchChat() {
      try {
        const msgs = await messagesApi.getMessages(activeMentee.id);
        if (Array.isArray(msgs) && msgs.length > 0 && isMounted) {
          setMentees((prev) =>
            prev.map((m) =>
              m.id === activeMentee.id
                ? {
                    ...m,
                    messages: mapBackendMessages(msgs, activeMentee.studentName),
                  }
                : m
            )
          );
        }
      } catch (err) {
        // quiet polling error
      }
    }

    fetchChat();
    messagesApi.markRead(activeMentee.id).catch(() => {});
    const interval = setInterval(fetchChat, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [activeMentee?.id, isBackendPair, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMentee?.messages]);

  function handleSelectMentee(id: string) {
    setSelectedMenteeId(id);
    setSearchParams({ mentee: id });
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !activeMentee || sending) return;

    setInput('');
    setSending(true);

    if (isBackendPair) {
      try {
        await messagesApi.sendMessage(activeMentee.id, text);
        const msgs = await messagesApi.getMessages(activeMentee.id);
        if (Array.isArray(msgs)) {
          setMentees((prev) =>
            prev.map((m) =>
              m.id === activeMentee.id
                ? {
                    ...m,
                    messages: mapBackendMessages(msgs, activeMentee.studentName),
                  }
                : m
            )
          );
        }
      } catch (err) {
        console.error('Failed to post mentor message to backend', err);
      } finally {
        setSending(false);
      }
    } else {
      setMentees((prev) =>
        prev.map((m) =>
          m.id === activeMentee.id
            ? {
                ...m,
                messages: [
                  ...m.messages,
                  {
                    id: `msg-${Date.now()}`,
                    senderName: 'Me',
                    content: text,
                    sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    isOwn: true,
                  },
                ],
              }
            : m
        )
      );
      setSending(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeMentee || !isBackendPair) return;
    setUploading(true);
    setUploadError(null);
    const caption = input.trim();
    try {
      await messagesApi.uploadAttachment(activeMentee.id, file, caption);
      if (caption) setInput('');
      const msgs = await messagesApi.getMessages(activeMentee.id);
      if (Array.isArray(msgs)) {
        setMentees((prev) =>
          prev.map((m) =>
            m.id === activeMentee.id
              ? { ...m, messages: mapBackendMessages(msgs, activeMentee.studentName) }
              : m
          )
        );
      }
    } catch (err: any) {
      setUploadError(err.response?.data?.message || 'Could not upload attachment.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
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
                <div className={`w-9 h-9 rounded-xl ${mentee.avatarColor} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}>
                  {mentee.initial}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className="font-bold text-xs text-black dark:text-white truncate">
                      {mentee.studentName}
                    </p>
                    {lastMsg && (
                      <span className="text-[10px] text-black/40 dark:text-white/40 shrink-0 font-mono">
                        {lastMsg.sentAt}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-black/50 dark:text-white/50 truncate mb-1">
                    {mentee.degree}
                  </p>

                  {lastMsg && (
                    <p className="text-xs text-black/70 dark:text-white/70 truncate leading-snug">
                      {lastMsg.isOwn && <span className="text-emerald-500 font-semibold">You: </span>}
                      {lastMsg.content}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ═════════════════════════════════════════════════════════════════════
          RIGHT CHAT PANE
          ═════════════════════════════════════════════════════════════════════ */}
      <section className="flex-1 flex flex-col min-w-0 bg-transparent">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-xl ${activeMentee?.avatarColor} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}>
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
                {isBackendPair && (
                  <span className="badge-emerald text-[9px] px-1.5 py-0.2">Live Sync</span>
                )}
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 truncate">
                {activeMentee?.degree} &bull; {activeMentee?.term}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeMentee?.resumeUrl && (
              <button
                type="button"
                onClick={() => openAuthenticatedUpload(activeMentee.resumeUrl!)}
                className="btn-secondary py-1.5 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <FileText size={13} className="text-emerald-500" />
                <span>View CV</span>
              </button>
            )}
            <Link
              to="/dashboard/mentor/dashboard"
              className="btn-secondary py-1.5 px-3 text-xs font-semibold flex items-center gap-1.5"
            >
              <Target size={13} className="text-emerald-500" />
              <span>Allotted Tasks</span>
            </Link>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="chat-thread flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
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
                  className={`px-3.5 py-2 text-xs leading-relaxed rounded-2xl font-medium space-y-2 ${
                    msg.isOwn ? 'chat-bubble-own' : 'chat-bubble-other'
                  }`}
                >
                  <p>{msg.content}</p>
                  {msg.attachmentUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        openAuthenticatedUpload(msg.attachmentUrl!, {
                          download: true,
                          filename: msg.attachmentName || 'attachment',
                        })
                      }
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 text-[11px] font-semibold transition cursor-pointer"
                    >
                      <FileText size={13} />
                      <span className="truncate max-w-[180px]">{msg.attachmentName || 'Attachment'}</span>
                      {msg.fileSize ? <span className="opacity-70 font-mono">({formatFileSize(msg.fileSize)})</span> : null}
                      <Download size={12} />
                    </button>
                  )}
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
        {uploadError && (
          <div className="px-4 py-1.5 bg-rose-500/10 border-t border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px]">
            {uploadError}
          </div>
        )}
        <form onSubmit={handleSendMessage} className="p-3 sm:p-4 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={!isBackendPair || uploading}
              onClick={() => fileInputRef.current?.click()}
              title="Attach PDF, DOCX, PNG, or JPG"
              className="btn-secondary py-2 px-3 flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Message ${activeMentee?.studentName?.split(' ')[0] || 'mentee'}...`}
              className="input flex-1 py-2 text-xs"
              disabled={sending || uploading}
            />
            <button
              type="submit"
              disabled={!input.trim() || sending || uploading}
              className="btn-primary py-2 px-4 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <span>{sending ? 'Sending...' : 'Send'}</span>
              <Send size={13} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
