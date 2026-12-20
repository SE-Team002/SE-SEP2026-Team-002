import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Loader2, MessageSquare, Paperclip, Search, Send } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { messagesApi } from '@/api/messages';
import { openAuthenticatedUpload } from '@/api/uploads';
import type { PersonBrief } from '@/api/messages';
import type { Message } from '@/types';
import { useLiveMessages } from '@/hooks/useLiveMessages';
import { latestSentAt, mergeMessages } from '@/utils/messages';
import {
  MESSAGES_REFRESH_EVENT,
  triggerMessagesRefresh,
  triggerNotificationsRefresh,
} from '@/utils/liveNotifications';

function latestTime(chat: MenteeChat) {
  const latest = latestSentAt(chat.messages);
  if (!latest) return 0;
  const value = new Date(latest).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function sortByLatestMessage(chats: MenteeChat[]) {
  return [...chats].sort((a, b) => {
    const diff = latestTime(b) - latestTime(a);
    if (diff !== 0) return diff;
    return a.student.display_name.localeCompare(b.student.display_name);
  });
}

interface MenteeChat {
  relationshipId: string;
  student: PersonBrief;
  connectionStatus: string;
  messages: Message[];
  avatarColor: string;
}

const AVATAR_COLORS = [
  'bg-emerald-600',
  'bg-cyan-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-pink-600',
];

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(value)}`;
}

function formatListTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return formatTime(value);
  return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatFileSize(bytes?: number | null) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MentorMessages() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const targetMenteeParam = searchParams.get('mentee');
  const draftParam = searchParams.get('draft');
  const [chats, setChats] = useState<MenteeChat[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(targetMenteeParam));
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(draftParam || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [notice, setNotice] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (draftParam) {
      setInput((current) => current || draftParam);
    }
  }, [draftParam]);

  useEffect(() => {
    let active = true;

    messagesApi
      .getMentorMentees()
      .then(async (mentees) => {
        const loaded = await Promise.all(
          mentees.map(async (item, index) => {
            let items: Message[] = [];
            try {
              items = await messagesApi.getMessages(item.relationship.id);
            } catch {
              items = [];
            }
            return {
              relationshipId: item.relationship.id,
              student: item.student,
              connectionStatus: item.connection_status,
              messages: items,
              avatarColor: AVATAR_COLORS[index % AVATAR_COLORS.length],
            };
          })
        );

        if (!active) return;
        const ordered = sortByLatestMessage(loaded);
        setChats(ordered);
        if (ordered.length > 0) {
          const matching = targetMenteeParam
            ? ordered.find((c) => c.relationshipId === targetMenteeParam)
            : null;
          setSelectedId(matching ? matching.relationshipId : ordered[0].relationshipId);
        } else {
          setNotice('No mentees assigned yet. Conversations appear after allotment.');
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Unable to load conversations.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetMenteeParam]);

  const selectedChat = chats.find((chat) => chat.relationshipId === selectedId) || null;

  useEffect(() => {
    if (!selectedChat) {
      setMessages([]);
      return;
    }
    setMessages(selectedChat.messages);
    messagesApi
      .markRead(selectedChat.relationshipId)
      .then(() => {
        triggerMessagesRefresh();
        triggerNotificationsRefresh();
      })
      .catch(() => undefined);
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedChat]);

  // Pushed messages land in the chat list; the effect above copies them into view.
  useLiveMessages(selectedId, messages, (incoming) => {
    const relationshipId = incoming[0]?.relationship_id;
    setChats((prev) =>
      sortByLatestMessage(
        prev.map((chat) =>
          chat.relationshipId === relationshipId
            ? { ...chat, messages: mergeMessages(chat.messages, incoming) }
            : chat
        )
      )
    );
  });

  // Refresh every conversation so a new message in another chat moves it to the top.
  useEffect(() => {
    if (loading || chats.length === 0) return;
    let active = true;
    const ids = chats.map((chat) => chat.relationshipId);

    async function refreshAll() {
      if (document.visibilityState !== 'visible') return;
      const results = await Promise.all(
        ids.map(async (relationshipId) => {
          try {
            return [relationshipId, await messagesApi.getMessages(relationshipId)] as const;
          } catch {
            return null;
          }
        }),
      );
      if (!active) return;
      setChats((prev) => {
        let changed = false;
        const next = prev.map((chat) => {
          const result = results.find((item) => item && item[0] === chat.relationshipId);
          if (!result) return chat;
          const merged = mergeMessages(chat.messages, result[1]);
          if (merged !== chat.messages) changed = true;
          return merged === chat.messages ? chat : { ...chat, messages: merged };
        });
        return changed ? sortByLatestMessage(next) : prev;
      });
    }

    const timer = window.setInterval(refreshAll, 5000);
    window.addEventListener(MESSAGES_REFRESH_EVENT, refreshAll);
    window.addEventListener('focus', refreshAll);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(MESSAGES_REFRESH_EVENT, refreshAll);
      window.removeEventListener('focus', refreshAll);
    };
    // Restart only when the set of conversations changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, chats.map((chat) => chat.relationshipId).join('|')]);

  const filteredChats = [...chats].sort((a, b) => latestTime(b) - latestTime(a) || a.student.display_name.localeCompare(b.student.display_name)).filter((chat) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return [chat.student.display_name, chat.student.email, chat.student.cohort]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = input.trim();
    if (!body || !selectedChat || sending) return;

    setSending(true);
    setError('');
    try {
      const message = await messagesApi.sendMessage(selectedChat.relationshipId, body);
      setMessages((prev) => mergeMessages(prev, [message]));
      setChats((prev) =>
        sortByLatestMessage(
          prev.map((chat) =>
            chat.relationshipId === selectedChat.relationshipId
              ? { ...chat, messages: mergeMessages(chat.messages, [message]) }
              : chat
          )
        )
      );
      setInput('');
    } catch (err) {
      setError(errorMessage(err, 'Unable to send the message.'));
    } finally {
      setSending(false);
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedChat || uploading) return;

    const relationshipId = selectedChat.relationshipId;
    setUploading(true);
    setUploadError('');
    try {
      const message = await messagesApi.uploadAttachment(relationshipId, file, input);
      setMessages((prev) => mergeMessages(prev, [message]));
      setChats((prev) =>
        sortByLatestMessage(
          prev.map((chat) =>
            chat.relationshipId === relationshipId
              ? { ...chat, messages: mergeMessages(chat.messages, [message]) }
              : chat
          )
        )
      );
      setInput('');
    } catch (err) {
      setUploadError(errorMessage(err, 'Unable to upload the file.'));
    } finally {
      setUploading(false);
    }
  }

  const studentName = selectedChat?.student.display_name || 'Mentee';
  const studentMeta = selectedChat?.student.cohort || selectedChat?.student.email || 'Assigned mentee';
  const lastMessage = selectedChat?.messages[selectedChat.messages.length - 1] || null;

  return (
    <div className="card p-0 flex flex-col h-[calc(100dvh-110px)] sm:h-[calc(100vh-120px)] overflow-hidden m-3 sm:m-6 text-black dark:text-white">
      <div className="flex flex-1 min-h-0">
        <aside
          className={`${
            mobileShowChat && selectedChat ? 'hidden md:flex' : 'flex'
          } w-full md:w-[300px] shrink-0 md:border-r border-black/10 dark:border-white/10 flex-col bg-black/5 dark:bg-white/5`}
        >
          <div className="p-4 border-b border-black/10 dark:border-white/10">
            <h1 className="text-lg font-black tracking-tight text-black dark:text-white">Messages</h1>
            <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
              Conversations with your mentees
            </p>
            <div className="relative mt-3">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search mentees..."
                className="input w-full pl-9 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <p className="text-center text-xs text-black/40 dark:text-white/40 py-8">
                Loading mentees...
              </p>
            ) : filteredChats.length === 0 ? (
              <p className="text-center text-xs text-black/40 dark:text-white/40 py-8 px-4">
                {notice || 'No mentees found.'}
              </p>
            ) : (
              filteredChats.map((chat) => {
                const preview = chat.messages[chat.messages.length - 1];
                const isActive = chat.relationshipId === selectedId;
                return (
                  <button
                    key={chat.relationshipId}
                    onClick={() => {
                      setSelectedId(chat.relationshipId);
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left p-3.5 flex gap-3 border-b border-black/10 dark:border-white/10 transition-colors cursor-pointer ${
                      isActive ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm shrink-0 ${chat.avatarColor}`}
                    >
                      {chat.student.display_name.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-black dark:text-white text-sm truncate">
                          {chat.student.display_name}
                        </h3>
                        {preview && (
                          <span className="text-[10px] text-black/40 dark:text-white/40 font-mono shrink-0">
                            {formatListTime(preview.sent_at)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-black/40 dark:text-white/40 truncate mt-0.5">
                        {chat.student.cohort || chat.student.email}
                      </p>
                      <p className="text-xs text-black/60 dark:text-white/60 truncate mt-1">
                        {preview ? preview.body : 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <main
          className={`${
            mobileShowChat && selectedChat ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col min-w-0`}
        >
          {selectedChat ? (
            <>
              <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    aria-label="Back to mentees list"
                    className="md:hidden p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-black dark:text-white shrink-0 cursor-pointer"
                  >
                    <ArrowLeft size={16} />
                  </button>
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-sm ${selectedChat.avatarColor}`}
                  >
                    {studentName.charAt(0)}
                  </div>
                  <div>
                    <h2 className="font-bold text-black dark:text-white text-sm">{studentName}</h2>
                    <p className="text-xs text-black/50 dark:text-white/50">{studentMeta}</p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="mx-5 mt-4 px-3 py-2 rounded-lg text-xs bg-red-500/10 text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="chat-thread flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-black/40 dark:text-white/40 py-8">
                    No messages yet. Start the conversation.
                  </p>
                ) : (
                  messages.map((msg, index) => {
                    const isOwn = msg.sender_id === user?.id;
                    const senderName = isOwn ? 'You' : msg.sender?.display_name || studentName;
                    const previous = index > 0 ? messages[index - 1] : null;
                    const showDay =
                      !previous ||
                      new Date(previous.sent_at).toDateString() !== new Date(msg.sent_at).toDateString();
                    return (
                      <div key={msg.id} className="space-y-3">
                      {showDay && dayLabel(msg.sent_at) && (
                        <div className="flex justify-center">
                          <span className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-black/55 dark:text-white/55">
                            {dayLabel(msg.sent_at)}
                          </span>
                        </div>
                      )}
                      <div className={`flex gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                        {!isOwn && (
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-black text-xs shrink-0 mt-0.5 bg-white shadow-xs">
                            {senderName.charAt(0)}
                          </div>
                        )}
                        <div className={`max-w-[85%] sm:max-w-[70%] ${isOwn ? 'items-end flex flex-col' : ''}`}>
                          <div
                            className={`px-3.5 py-2 text-xs leading-relaxed rounded-2xl font-medium ${
                              isOwn ? 'chat-bubble-own' : 'chat-bubble-other'
                            }`}
                          >
                            {msg.body}
                            {msg.attachment_url && (
                              <button
                                type="button"
                                onClick={() =>
                                  openAuthenticatedUpload(msg.attachment_url!, {
                                    download: true,
                                    filename: msg.attachment_name || 'attachment',
                                  })
                                }
                                className="flex items-center gap-2 mt-2 px-2.5 py-1.5 rounded-xl bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 text-[11px] font-semibold transition cursor-pointer"
                              >
                                <FileText size={13} />
                                <span className="truncate max-w-[180px]">
                                  {msg.attachment_name || 'Attachment'}
                                </span>
                                {msg.file_size ? (
                                  <span className="opacity-70 font-mono">
                                    ({formatFileSize(msg.file_size)})
                                  </span>
                                ) : null}
                                <Download size={12} />
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] text-black/40 dark:text-white/40 mt-1 font-mono">
                            <time dateTime={msg.sent_at}>{formatDateTime(msg.sent_at)}</time>
                          </p>
                        </div>
                      </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {uploadError && (
                <div className="px-4 py-1.5 bg-rose-500/10 border-t border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px]">
                  {uploadError}
                </div>
              )}

              <form
                onSubmit={handleSend}
                className="p-2.5 sm:p-3 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex gap-1.5 sm:gap-2 items-center"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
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
                  placeholder={`Message ${studentName.split(' ')[0]}...`}
                  disabled={sending || uploading}
                  className="input flex-1 min-w-0 text-xs"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || !input.trim()}
                  className="btn-primary py-2 px-4 flex items-center gap-1.5 text-xs font-bold shadow-xs cursor-pointer disabled:opacity-40"
                >
                  <Send size={13} />
                  <span>{sending ? 'Sending...' : 'Send'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-black/40 dark:text-white/40">
              {error ? (
                <p className="text-xs max-w-xs text-center">{error}</p>
              ) : (
                <>
                  <MessageSquare size={36} strokeWidth={1.5} />
                  <p className="text-xs">
                    {loading ? 'Loading conversations...' : notice || 'Select a conversation to start messaging.'}
                  </p>
                  {lastMessage && <p className="text-[10px] font-mono">{lastMessage.body}</p>}
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
