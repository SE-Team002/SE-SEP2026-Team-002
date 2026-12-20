import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Loader2, Paperclip, Send } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { messagesApi } from '@/api/messages';
import { openAuthenticatedUpload } from '@/api/uploads';
import type { Message } from '@/types';
import { useLiveMessages } from '@/hooks/useLiveMessages';
import { mergeMessages } from '@/utils/messages';
import { triggerMessagesRefresh, triggerNotificationsRefresh } from '@/utils/liveNotifications';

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

export default function StudentMessages() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [relationshipId, setRelationshipId] = useState<string | null>(null);
  const [peerName, setPeerName] = useState('Mentor');
  const [peerDetail, setPeerDetail] = useState('Active mentorship');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [notice, setNotice] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    messagesApi
      .getStudentMentorship()
      .then((data) => {
        if (!active) return;
        if (!data.mentorship || !data.mentor) {
          setNotice('No active mentorship assigned yet. Messages are available after allotment.');
          return;
        }

        setRelationshipId(data.mentorship.id);
        setPeerName(data.mentor.display_name || 'Mentor');
        setPeerDetail(
          [data.mentor.current_role, data.mentor.company].filter(Boolean).join(' • ') ||
            'Active mentorship'
        );

        return messagesApi.getMessages(data.mentorship.id).then((items) => {
          if (!active) return;
          setMessages(items);
          messagesApi
            .markRead(data.mentorship!.id)
            .then(() => {
              triggerMessagesRefresh();
              triggerNotificationsRefresh();
            })
            .catch(() => undefined);
        });
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, 'Unable to load the conversation.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useLiveMessages(relationshipId, messages, (incoming) => {
    setMessages((prev) => mergeMessages(prev, incoming));
  });

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const body = input.trim();
    if (!body || !relationshipId || sending) return;

    setSending(true);
    setError('');
    try {
      const message = await messagesApi.sendMessage(relationshipId, body);
      setMessages((prev) => mergeMessages(prev, [message]));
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
    if (!file || !relationshipId || uploading) return;

    setUploading(true);
    setUploadError('');
    try {
      const message = await messagesApi.uploadAttachment(relationshipId, file, input);
      setMessages((prev) => mergeMessages(prev, [message]));
      setInput('');
    } catch (err) {
      setUploadError(errorMessage(err, 'Unable to upload the file.'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="card p-0 flex flex-col h-[calc(100dvh-110px)] sm:h-[calc(100vh-120px)] overflow-hidden m-3 sm:m-6 text-black dark:text-white">
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-sm bg-emerald-600 shadow-[0_2px_8px_rgba(5,150,105,0.4)]">
            {peerName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-black dark:text-white text-sm">{peerName}</h2>
              <span className="badge-emerald text-[10px]">Mentor</span>
            </div>
            <p className="text-xs text-black/50 dark:text-white/50">{peerDetail}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-5 mt-4 px-3 py-2 rounded-lg text-xs bg-red-500/10 text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="mx-5 mt-4 px-3 py-2 rounded-lg text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="chat-thread flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
        <div className="flex justify-center">
          <span className="badge-black text-[10px]">Conversation</span>
        </div>

        {loading ? (
          <p className="text-center text-xs text-black/40 dark:text-white/40 py-8">
            Loading conversation...
          </p>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-black/40 dark:text-white/40 py-8">
            No messages yet. Start the conversation.
          </p>
        ) : (
          messages.map((msg, index) => {
            const isOwn = msg.sender_id === user?.id;
            const senderName = isOwn ? 'You' : msg.sender?.display_name || peerName;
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
                          <span className="opacity-70 font-mono">({formatFileSize(msg.file_size)})</span>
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
        onSubmit={sendMessage}
        className="p-2.5 sm:p-3 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md flex gap-1.5 sm:gap-2 items-center"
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
          placeholder={relationshipId ? 'Type a message...' : 'Messaging unavailable'}
          disabled={!relationshipId || sending || uploading}
          className="input flex-1 min-w-0 text-xs"
        />
        <button
          type="submit"
          disabled={!relationshipId || sending || uploading || !input.trim()}
          className="btn-primary py-2 px-4 flex items-center gap-1.5 text-xs font-bold shadow-xs cursor-pointer disabled:opacity-40"
        >
          <Send size={13} />
          <span>{sending ? 'Sending...' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
}
