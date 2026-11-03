import { useState, useRef, useEffect } from 'react';
import { Send, Shield } from 'lucide-react';

interface ChatMessage {
  id: string;
  senderName: string;
  content: string;
  sentAt: string;
  isOwn: boolean;
}

const mockMessages: ChatMessage[] = [
  { id: '1', senderName: 'Me', content: 'Hi Ananya! Looking forward to our mentoring journey. What specific areas would you like to focus on first?', sentAt: '10:00 AM', isOwn: true },
  { id: '2', senderName: 'Ananya Sharma', content: 'Hi Rahul! I want to start with building an end-to-end ML project to add to my portfolio.', sentAt: '10:05 AM', isOwn: false },
  { id: '3', senderName: 'Me', content: "Great! I'd suggest a recommendation system project — it covers deep learning and real-time serving.", sentAt: '10:08 AM', isOwn: true },
  { id: '4', senderName: 'Ananya Sharma', content: "That sounds perfect! Should I use PyTorch or TensorFlow?", sentAt: '10:10 AM', isOwn: false },
  { id: '5', senderName: 'Me', content: "PyTorch is great for production. Let's review the architecture in our Friday sync!", sentAt: '10:13 AM', isOwn: true },
];

export default function MentorMessages() {
  const [messages, setMessages] = useState(mockMessages);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        senderName: 'Me',
        content: input.trim(),
        sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isOwn: true,
      },
    ]);
    setInput('');
  }

  return (
    <div className="card p-0 flex flex-col h-[calc(100vh-120px)] overflow-hidden m-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="px-5 py-3.5 flex items-center justify-between border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-black text-sm bg-yellow-400 shadow-[0_2px_8px_rgba(234,179,8,0.3)]">
            AS
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-black dark:text-white text-sm">Ananya Sharma</h2>
              <span className="badge-emerald text-[10px]">1:1 Mentee</span>
            </div>
            <p className="text-xs text-black/50 dark:text-white/50">IITM BS • Data Science & Applications</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
          <Shield size={13} />
          <span>Confidential Chat</span>
        </div>
      </div>

      {/* ══ Messages Feed ══ */}
      <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-transparent">
        <div className="flex justify-center">
          <span className="badge-black text-[10px]">Today</span>
        </div>

        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-2.5 ${msg.isOwn ? 'flex-row-reverse' : ''}`}>
            {!msg.isOwn && (
              <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-black text-xs shrink-0 mt-0.5 bg-yellow-400 shadow-xs">
                {msg.senderName.charAt(0)}
              </div>
            )}
            <div className={`max-w-[70%] ${msg.isOwn ? 'items-end flex flex-col' : ''}`}>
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

      {/* ══ Input Bar ══ */}
      <form onSubmit={sendMessage} className="p-3 border-t border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 backdrop-blur-md flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message mentee privately (Confidential channel)..."
          className="input flex-1 text-xs"
        />
        <button
          type="submit"
          className="btn-primary py-2 px-4 flex items-center gap-1.5 text-xs font-bold shadow-xs cursor-pointer"
        >
          <Send size={13} />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}