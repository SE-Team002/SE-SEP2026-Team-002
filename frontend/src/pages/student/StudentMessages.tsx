import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, MessageSquare, Paperclip, FileText, Download, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { studentsApi } from '@/api/students';
import { messagesApi } from '@/api/messages';
import { openAuthenticatedUpload } from '@/api/uploads';

interface DisplayMessage {
  id: string;
  senderName: string;
  content: string;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  fileSize?: number | null;
  sentAt: string;
  isOwn: boolean;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StudentMessages() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [relationshipId, setRelationshipId] = useState<string | null>(null);
  const [mentorInfo, setMentorInfo] = useState<{
    name: string;
    role: string;
    company: string;
    initials: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [hasActiveMentorship, setHasActiveMentorship] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function mapApiMessages(apiMsgs: any[]): DisplayMessage[] {
    return apiMsgs.map((m: any) => ({
      id: m.id,
      senderName: m.sender?.display_name || (m.sender_id === user?.id ? 'Me' : 'Mentor'),
      content: m.body,
      attachmentUrl: m.attachment_url || null,
      attachmentName: m.attachment_name || null,
      fileSize: m.file_size || null,
      sentAt: m.sent_at
        ? new Date(m.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      isOwn: m.sender_id === user?.id || m.sender?.email === user?.email,
    }));
  }

  // Load active mentorship on mount
  useEffect(() => {
    let isMounted = true;

    async function loadActiveMentorship() {
      try {
        setLoading(true);
        const data = await studentsApi.getActiveMentorship();
        if (!isMounted) return;

        if (data?.mentorship?.id && data.mentor) {
          setRelationshipId(data.mentorship.id);
          setHasActiveMentorship(true);

          const name = data.mentor.display_name || 'Mentor';
          const initials = name
            .split(' ')
            .map((p: string) => p[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          setMentorInfo({
            name,
            role: data.mentor.current_role || 'Mentor',
            company: data.mentor.company || '',
            initials: initials || 'ME',
          });

          // Fetch initial messages
          const apiMsgs = await messagesApi.getMessages(data.mentorship.id);
          if (isMounted) {
            if (apiMsgs && apiMsgs.length > 0) {
              setMessages(mapApiMessages(apiMsgs));
            } else {
              setMessages([]);
            }
          }
        } else {
          // No active relationship in DB
          setHasActiveMentorship(false);
          setMentorInfo(null);
          setMessages([]);
        }
      } catch (err) {
        console.warn('Could not load active mentorship', err);
        setHasActiveMentorship(false);
        setMentorInfo(null);
        setMessages([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadActiveMentorship();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Periodic polling for active chat
  useEffect(() => {
    if (!relationshipId) return;

    messagesApi.markRead(relationshipId).catch(() => {});

    const interval = setInterval(async () => {
      try {
        const apiMsgs = await messagesApi.getMessages(relationshipId);
        if (apiMsgs && apiMsgs.length > 0) {
          messagesApi.markRead(relationshipId).catch(() => {});
          setMessages(mapApiMessages(apiMsgs));
        }
      } catch {
        // quiet polling error
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [relationshipId, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setInput('');
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    const newMsg: DisplayMessage = {
      id: tempId,
      senderName: 'Me',
      content: text,
      sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isOwn: true,
    };

    setMessages((prev) => [...prev, newMsg]);

    if (relationshipId) {
      try {
        const res = await messagesApi.sendMessage(relationshipId, text);
        if (res?.message?.id) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempId
                ? {
                    ...m,
                    id: res.message.id,
                    sentAt: new Date(res.message.sent_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  }
                : m
            )
          );
        }
      } catch (err) {
        console.error('Failed to post message to backend', err);
      } finally {
        setSending(false);
      }
    } else {
      setSending(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !relationshipId) return;
    setUploading(true);
    setUploadError(null);
    const caption = input.trim();
    try {
      const res = await messagesApi.uploadAttachment(relationshipId, file, caption);
      if (caption) setInput('');
      if (res?.message) {
        setMessages((prev) => [...prev, ...mapApiMessages([res.message])]);
      }
    } catch (err: any) {
      setUploadError(err.response?.data?.message || 'Could not upload attachment.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="card p-0 flex flex-col h-[calc(100vh-120px)] overflow-hidden m-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="px-5 py-3.5 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md">
        {mentorInfo ? (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-sm bg-emerald-600 shadow-[0_2px_8px_rgba(5,150,105,0.4)]">
              {mentorInfo.initials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-black dark:text-white text-sm">{mentorInfo.name}</h2>
                <span className="badge-emerald text-[10px]">Mentor</span>
                {relationshipId && (
                  <span className="badge-emerald text-[9px] px-1.5 py-0.2">Live Sync</span>
                )}
              </div>
              <p className="text-xs text-black/50 dark:text-white/50">
                {mentorInfo.company ? `${mentorInfo.company} • ` : ''}
                {mentorInfo.role}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <MessageSquare size={16} className="text-emerald-500 dark:text-emerald-400" />
            <h2 className="font-bold text-black dark:text-white text-sm">Mentorship Messages</h2>
          </div>
        )}

        <Link
          to="/dashboard/student/discover"
          className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
        >
          <Sparkles size={12} /> Browse Mentors
        </Link>
      </div>

      {!hasActiveMentorship && !loading ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <MessageSquare size={28} />
          </div>
          <h2 className="text-base font-bold text-black dark:text-white">No Active Mentorship Chat</h2>
          <p className="text-xs text-black/60 dark:text-white/60 max-w-sm leading-relaxed">
            Direct messaging is enabled once your mentorship request is accepted by a mentor.
          </p>
          <div className="flex items-center gap-3">
            <Link to="/dashboard/student/discover" className="btn-primary py-2 px-4 text-xs font-bold">
              Find a Mentor
            </Link>
            <Link to="/dashboard/student/requests" className="btn-secondary py-2 px-4 text-xs">
              Check Requests
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* ══ Messages Feed ══ */}
          <div className="chat-thread flex-1 overflow-y-auto p-5 space-y-3">
            <div className="flex justify-center">
              <span className="badge-black text-[10px]">Today</span>
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`flex gap-2.5 ${msg.isOwn ? 'flex-row-reverse' : ''}`}>
                {!msg.isOwn && (
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-black text-xs shrink-0 mt-0.5 bg-white shadow-xs">
                    {msg.senderName.charAt(0)}
                  </div>
                )}
                <div className={`max-w-[70%] ${msg.isOwn ? 'items-end flex flex-col' : ''}`}>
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

            {messages.length === 0 && !loading && (
              <div className="text-center py-12 text-black/40 dark:text-white/40 text-xs">
                <MessageSquare size={28} className="mx-auto mb-2 opacity-40" />
                <p>No messages yet. Send a note to your mentor below!</p>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ══ Input Bar ══ */}
          {uploadError && (
            <div className="px-4 py-1.5 bg-rose-500/10 border-t border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px]">
              {uploadError}
            </div>
          )}
          <form onSubmit={sendMessage} className="p-3 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md flex gap-2 items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={!relationshipId || uploading}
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
              placeholder="Type a message..."
              className="input flex-1 text-xs"
              disabled={sending || uploading}
            />
            <button
              type="submit"
              disabled={sending || uploading || !input.trim()}
              className="btn-primary py-2 px-4 flex items-center gap-1.5 text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Send size={13} />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </form>
        </>
      )}
    </div>
  );
}
