import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Bell, CalendarClock, CheckCheck, CheckCircle2, Calendar,
  ClipboardList, MessageSquare, Sparkles, Trash2, X, XCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { notificationsApi, type AppNotification } from '@/api/notifications';
import {
  clearAllLiveNotifications,
  dismissLiveNotification,
  fetchLiveActionNotifications,
  markAllLiveNotificationsRead,
  markLiveNotificationRead,
  MESSAGES_REFRESH_EVENT,
  NOTIFICATIONS_REFRESH_EVENT,
} from '@/utils/liveNotifications';

/** How often the bell checks for new notifications. */
const POLL_MS = 15_000;

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  type: 'session' | 'task' | 'message' | 'allotment' | 'system';
  sessionChangeKind?: 'cancelled' | 'rescheduled' | 'scheduled';
  link?: string;
}

function typeForEvent(event: string): NotificationItem['type'] {
  if (event.startsWith('mentorship.session')) return 'session';
  if (event.includes('progress_report')) return 'task';
  if (event.startsWith('mentorship_request') || event.startsWith('reallotment') || event.startsWith('mentorship.'))
    return 'allotment';
  return 'system';
}

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d`;
  return new Date(iso).toLocaleDateString();
}

function toItem(n: AppNotification): NotificationItem {
  const type = typeForEvent(n.event);
  let sessionChangeKind: NotificationItem['sessionChangeKind'];
  if (type === 'session') {
    const combined = `${n.event} ${n.title} ${n.body}`.toLowerCase();
    if (combined.includes('resched') || combined.includes('prepon')) {
      sessionChangeKind = 'rescheduled';
    } else if (combined.includes('cancel')) {
      sessionChangeKind = 'cancelled';
    } else {
      sessionChangeKind = 'scheduled';
    }
  }
  return {
    id: n.id,
    title: n.title,
    description: n.body,
    time: timeAgo(n.created_at),
    read: n.is_read,
    type,
    sessionChangeKind,
    link: n.link || undefined,
  };
}

export default function NotificationDropdown() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [emailEnabled, setEmailEnabled] = useState<boolean | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [panelPos, setPanelPos] = useState({ top: 0, right: 0 });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isOpen) return;
    function place() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPanelPos({
        top: rect.bottom + 12,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [isOpen]);

  const refresh = useCallback(() => {
    if (!user) return;
    Promise.all([
      notificationsApi.list().catch(() => null),
      fetchLiveActionNotifications(user.id, user.role).catch(() => [] as NotificationItem[]),
    ])
      .then(([backendData, liveItems]) => {
        const backendItems = backendData ? backendData.notifications.map(toItem) : [];
        if (backendData) {
          setEmailEnabled(backendData.email_notifications);
        }
        const seen = new Set<string>();
        const merged: NotificationItem[] = [];
        for (const item of [...liveItems, ...backendItems]) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
        }
        setNotifications(merged);
      })
      .catch(() => undefined);
  }, [user]);

  // Load now, poll while the tab is visible, and refresh when it regains focus.
  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    window.addEventListener('focus', refresh);
    window.addEventListener(NOTIFICATIONS_REFRESH_EVENT, refresh);
    window.addEventListener(MESSAGES_REFRESH_EVENT, refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(NOTIFICATIONS_REFRESH_EVENT, refresh);
      window.removeEventListener(MESSAGES_REFRESH_EVENT, refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen, refresh]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const insideButton = dropdownRef.current?.contains(target);
      const insidePanel = panelRef.current?.contains(target);
      if (!insideButton && !insidePanel) setIsOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = filter === 'unread'
    ? notifications.filter((n) => !n.read)
    : notifications;

  function markAllAsRead() {
    const liveIds = notifications.filter((n) => n.id.startsWith('live-')).map((n) => n.id);
    if (liveIds.length > 0) {
      markAllLiveNotificationsRead(user?.id, liveIds);
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notificationsApi.markAllRead().catch(refresh);
  }

  function handleItemClick(item: NotificationItem) {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      if (item.id.startsWith('live-')) {
        markLiveNotificationRead(user?.id, item.id);
      } else {
        notificationsApi.markRead(item.id).catch(refresh);
      }
    }
    if (item.link) {
      navigate(item.link);
      setIsOpen(false);
    }
  }

  function deleteNotification(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (id.startsWith('live-')) {
      dismissLiveNotification(user?.id, id);
    } else {
      notificationsApi.remove(id).catch(refresh);
    }
  }

  function clearAll() {
    const liveIds = notifications.filter((n) => n.id.startsWith('live-')).map((n) => n.id);
    if (liveIds.length > 0) {
      clearAllLiveNotifications(user?.id, liveIds);
    }
    setNotifications([]);
    notificationsApi.clearAll().catch(refresh);
  }

  function toggleEmail() {
    if (emailEnabled === null) return;
    const next = !emailEnabled;
    setEmailEnabled(next);
    notificationsApi.setEmailEnabled(next).catch(() => setEmailEnabled(!next));
  }

  function renderIcon(item: NotificationItem) {
    if (item.type === 'session') {
      if (item.sessionChangeKind === 'cancelled') {
        return <XCircle size={14} className="text-red-600 dark:text-red-400" />;
      }
      if (item.sessionChangeKind === 'rescheduled') {
        return <CalendarClock size={14} className="text-amber-600 dark:text-amber-400" />;
      }
      return <Calendar size={14} className="text-emerald-600 dark:text-emerald-400" />;
    }
    switch (item.type) {
      case 'task':
        return <ClipboardList size={14} className="text-amber-600 dark:text-yellow-400" />;
      case 'message':
        return <MessageSquare size={14} className="text-sky-600 dark:text-sky-400" />;
      case 'allotment':
        return <Sparkles size={14} className="text-purple-600 dark:text-purple-400" />;
      default:
        return <Bell size={14} className="text-emerald-600 dark:text-emerald-400" />;
    }
  }

  function getIconBadgeBg(item: NotificationItem) {
    if (item.type === 'session') {
      if (item.sessionChangeKind === 'cancelled') return 'bg-red-500/15 border-red-500/25';
      if (item.sessionChangeKind === 'rescheduled') return 'bg-amber-500/15 border-amber-500/25';
      return 'bg-emerald-500/15 border-emerald-500/25';
    }
    switch (item.type) {
      case 'task':
        return 'bg-amber-500/15 border-amber-500/25';
      case 'message':
        return 'bg-sky-500/15 border-sky-500/25';
      case 'allotment':
        return 'bg-purple-500/15 border-purple-500/25';
      default:
        return 'bg-neutral-500/15 border-neutral-500/25';
    }
  }

  return (
    <div className="relative shrink-0" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className={`relative p-2.5 rounded-full transition-all shadow-xs cursor-pointer ${
          isOpen
            ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-500/40'
            : 'bg-white/70 hover:bg-white text-[#143026] border border-[#143026]/10 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white dark:border-white/20 backdrop-blur-md'
        }`}
      >
        <Bell size={15} />
        {notifications.length > 0 && unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#08090c] shadow-xs">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && createPortal(
        <div
          ref={panelRef}
          style={{ top: panelPos.top, right: panelPos.right }}
          className="fixed z-[100] w-80 sm:w-96 max-w-[calc(100vw-24px)] rounded-2xl bg-white/95 dark:bg-[#0c140e]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-2xl shadow-emerald-950/25 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 select-none"
        >
          {/* Header */}
          <div className="p-3.5 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="font-bold text-sm tracking-tight text-black dark:text-white truncate">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Mark all as read"
                  className="p-1.5 px-2 rounded-lg text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 text-xs flex items-center gap-1 font-medium transition cursor-pointer"
                >
                  <CheckCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                  <span className="text-[11px] hidden sm:inline">Mark read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="p-1 rounded-lg text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 border-b border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                filter === 'all'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                filter === 'unread'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications Scroll Area */}
          <div className="max-h-[350px] overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
            {filteredNotifications.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <CheckCircle2 size={32} className="mx-auto text-emerald-500/70 mb-2" />
                <p className="text-xs font-bold text-black dark:text-white">All caught up!</p>
                <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5">
                  {filter === 'unread'
                    ? 'No unread notifications right now'
                    : 'No notifications at this time'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className={`p-3.5 px-4 flex items-start gap-3 transition-colors cursor-pointer group ${
                    !item.read
                      ? 'bg-emerald-500/[0.08] dark:bg-emerald-400/[0.08] hover:bg-emerald-500/[0.14] dark:hover:bg-emerald-400/[0.14]'
                      : 'hover:bg-black/5 dark:hover:bg-white/5 opacity-80 hover:opacity-100'
                  }`}
                >
                  {/* Type Icon Badge */}
                  <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${getIconBadgeBg(
                      item
                    )}`}
                  >
                    {renderIcon(item)}
                  </div>

                  {/* Text Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-xs font-bold text-black dark:text-white leading-tight break-words">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-mono text-black/50 dark:text-white/50 shrink-0">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-black/70 dark:text-white/75 leading-snug break-words whitespace-pre-wrap">
                      {item.description}
                    </p>
                  </div>

                  {/* Indicator / Delete */}
                  <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => deleteNotification(item.id, e)}
                      title="Dismiss notification"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-black/40 dark:text-white/40 hover:text-red-500 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 transition"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 px-4 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-1 text-[11px]">
            {emailEnabled === null ? (
              <span className="text-black/50 dark:text-white/50 text-[10px]">
                {notifications.length} {notifications.length === 1 ? 'notification' : 'notifications'}
              </span>
            ) : (
              <label className="flex items-center gap-1.5 text-black/60 dark:text-white/60 text-[10px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={toggleEmail}
                  className="accent-emerald-600 cursor-pointer"
                />
                Email me these updates
              </label>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-black/50 dark:text-white/50 hover:text-red-500 dark:hover:text-red-400 font-medium transition cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
