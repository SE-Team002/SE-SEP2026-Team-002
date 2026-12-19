import { useEffect, useState } from 'react';
import type { NewMessageToast } from '@/utils/messageToasts';

const TOAST_DURATION_MS = 4000;

interface ToastItem {
  senderName: string;
  body: string;
  key: number;
}

/** Floating toasts for new messages, like Instagram's in-app notification. */
export default function MessageToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    function onNewMessage(event: Event) {
      const detail = (event as CustomEvent<NewMessageToast>).detail;
      if (!detail || typeof detail.senderName !== 'string') return;
      const toast: ToastItem = { ...detail, key: Date.now() };
      setToasts((prev) => [...prev, toast]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.key !== toast.key));
      }, TOAST_DURATION_MS);
    }

    window.addEventListener('mentorlink:new-message', onNewMessage);
    return () => window.removeEventListener('mentorlink:new-message', onNewMessage);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 right-4 sm:right-6 z-[60] flex flex-col gap-2 max-w-[320px]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.key}
          className="hazy-glass-card px-4 py-3 rounded-2xl shadow-lg border border-black/10 dark:border-white/10 flex items-start gap-3"
        >
          <div className="w-8 h-8 shrink-0 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
            {toast.senderName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold hazy-title truncate">{toast.senderName}</p>
            <p className="text-[11px] hazy-subtitle truncate">{toast.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
