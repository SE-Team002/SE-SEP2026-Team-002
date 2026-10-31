import { useState, useRef, useEffect } from 'react';
import { Send, Lock, Shield, CheckCircle2 } from 'lucide-react';

const mockMessages = [
  { id: '1', senderName: 'Aman Sagar', content: 'Hi Rahul! Looking forward to our mentoring roadmap. I want to build a portfolio project that stands out for ML roles.', sentAt: '10:05 AM', isOwn: false },
  { id: '2', senderName: 'Me', content: "Great to connect, Aman! A recommendation system or real-time inference pipeline project is ideal. It proves you understand both modeling and serving.", sentAt: '10:08 AM', isOwn: true },
  { id: '3', senderName: 'Aman Sagar', content: 'That sounds great. Should I start with PyTorch or TensorFlow?', sentAt: '10:10 AM', isOwn: false },
  { id: '4', senderName: 'Me', content: "Either works well! PyTorch is standard across most top labs now. Let's discuss your architecture during our Friday sync.", sentAt: '10:13 AM', isOwn: true },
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
    <div className="flex flex-col h-full bg-white text-black">
      {/* Header */}
      <div className="px-6 py-4 flex items-center justify-between bg-white border-b border-zinc-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white text-base bg-black shadow-sm">
            A
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-black text-base">Aman Sagar</h2>
              <span className="badge text-[10px] flex items-center gap-1 font-bold bg-zinc-100 text-zinc-900 border-zinc-300">
                <CheckCircle2 size={10} className="text-black" /> Active Mentee
              </span>
            </div>
            <p className="text-xs text-zinc-500">IITM BS Data Science • Level 3</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
          <Shield size={12} className="text-black" /> Confidential
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-white">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.isOwn ? 'flex-row-reverse' : ''}`}>
            {!msg.isOwn && (
              <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-xs shrink-0 mt-0.5 bg-black">
                {msg.senderName.charAt(0)}
              </div>
            )}
            <div className={`max-w-[75%] ${msg.isOwn ? 'items-end flex flex-col' : ''}`}>
              <div
                className={`px-4 py-2.5 text-sm ${
                  msg.isOwn
                    ? 'bg-black text-white rounded-2xl rounded-br-sm shadow-sm'
                    : 'bg-zinc-100 text-black border border-zinc-200 rounded-2xl rounded-bl-sm'
                }`}
              >
                {msg.content}
              </div>
              <p className={`text-[11px] text-zinc-400 mt-1 ${msg.isOwn ? 'text-right' : ''}`}>
                {msg.sentAt}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4 bg-white border-t border-zinc-200">
        <form onSubmit={sendMessage} className="flex gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type guidance advice for your mentee…"
            className="input flex-1"
          />
          <button type="submit" disabled={!input.trim()} className="btn-primary px-5">
            <Send size={16} />
          </button>
        </form>
        <p className="text-[11px] text-zinc-400 mt-2 text-center flex items-center justify-center gap-1">
          <Lock size={10} /> Private & Confidential
        </p>
      </div>
    </div>
  );
}
