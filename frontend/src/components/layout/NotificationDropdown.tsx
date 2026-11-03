import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Bell, CheckCheck, CheckCircle2, Calendar,
  ClipboardList, MessageSquare, Sparkles, Trash2, X
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
  type: 'session' | 'task' | 'message' | 'allotment' | 'system';
  link?: string;
}

function getInitialNotifications(role?: string): NotificationItem[] {
  if (role === 'mentor') {
    return [
      {
        id: 'm1',
        title: 'New Mentee Allotted',
        description: 'Aman Sagar (Term 9, Data Science) was allotted to your cohort.',
        time: '12m ago',
        read: false,
        type: 'allotment',
        link: '/dashboard/mentor/mentees',
      },
      {
        id: 'm2',
        title: 'Task Submission Ready',
        description: 'Ananya Sharma submitted the FastAPI Architecture review task.',
        time: '45m ago',
        read: false,
        type: 'task',
        link: '/dashboard/mentor/dashboard',
      },
      {
        id: 'm3',
        title: 'Upcoming Mentoring Sync',
        description: '1-on-1 strategy sync scheduled with Aman Sagar tomorrow at 6:00 PM.',
        time: '2h ago',
        read: true,
        type: 'session',
        link: '/dashboard/mentor/messages',
      },
      {
        id: 'm4',
        title: 'Mentorship Guidelines',
        description: 'Term 2026-T3 evaluation rubrics and progress milestones have been updated.',
        time: '1d ago',
        read: true,
        type: 'system',
        link: '/dashboard/mentor/dashboard',
      },
    ];
  }

  if (role === 'admin') {
    return [
      {
        id: 'a1',
        title: 'Batch Allotment Complete',
        description: '14 mentor-mentee pairs were autonomously matched and notified.',
        time: '5m ago',
        read: false,
        type: 'allotment',
        link: '/dashboard/admin/connections',
      },
      {
        id: 'a2',
        title: 'Academic Verification Query',
        description: '2 students approaching graduation require manual degree audit.',
        time: '30m ago',
        read: false,
        type: 'system',
        link: '/dashboard/admin/users',
      },
      {
        id: 'a3',
        title: 'New Mentor Registered',
        description: 'Priya Nair (Google, Class of 2022) completed alumni onboarding.',
        time: '3h ago',
        read: true,
        type: 'allotment',
        link: '/dashboard/admin/users',
      },
    ];
  }

  // Default: student
  return [
    {
      id: 's1',
      title: 'Upcoming Mentoring Session',
      description: 'System Design Review with Rahul Verma (Google) tomorrow at 6:00 PM.',
      time: '10m ago',
      read: false,
      type: 'session',
      link: '/dashboard/student/messages',
    },
    {
      id: 's2',
      title: 'New Task Allotted',
      description: 'Complete LeetCode System Design Module #3 and attach notes.',
      time: '1h ago',
      read: false,
      type: 'task',
      link: '/dashboard/student/dashboard',
    },
    {
      id: 's3',
      title: 'Priority Allotment Confirmed',
      description: 'Term 9 approaching graduation verified with academic records.',
      time: '1d ago',
      read: true,
      type: 'allotment',
      link: '/dashboard/student/profile',
    },
    {
      id: 's4',
      title: 'Message from Rahul Verma',
      description: '"Reviewed your resume portfolio, let\'s discuss in tomorrow\'s call."',
      time: '2d ago',
      read: true,
      type: 'message',
      link: '/dashboard/student/messages',
    },
  ];
}

export default function NotificationDropdown() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    getInitialNotifications(user?.role)
  );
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
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  function handleItemClick(item: NotificationItem) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    if (item.link) {
      navigate(item.link);
      setIsOpen(false);
    }
  }

  function deleteNotification(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }

  function clearAll() {
    setNotifications([]);
  }

  function renderIcon(type: NotificationItem['type']) {
    switch (type) {
      case 'session':
        return <Calendar size={14} className="text-emerald-600 dark:text-emerald-400" />;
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

  function getIconBadgeBg(type: NotificationItem['type']) {
    switch (type) {
      case 'session':
        return 'bg-emerald-500/15 border-emerald-500/25';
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
    <div className="relative" ref={dropdownRef}>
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
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#08090c] shadow-xs animate-in zoom-in-50">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && createPortal(
        <div
          ref={panelRef}
          style={{ top: panelPos.top, right: panelPos.right }}
          className="fixed z-[100] w-80 sm:w-96 rounded-2xl bg-white/95 dark:bg-[#0c140e]/95 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-2xl shadow-emerald-950/25 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 select-none"
        >
          {/* Header */}
          <div className="p-3.5 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm tracking-tight text-black dark:text-white">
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
          <div className="flex items-center gap-1 px-3 py-1.5 border-b border-black/5 dark:border-white/5 bg-black/[0.02] dark:bg-white/[0.02]">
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
                      item.type
                    )}`}
                  >
                    {renderIcon(item.type)}
                  </div>

                  {/* Text Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-xs font-bold text-black dark:text-white leading-tight truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-mono text-black/50 dark:text-white/50 shrink-0">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-black/70 dark:text-white/75 leading-snug line-clamp-2">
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
          <div className="p-2.5 px-4 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/10 dark:border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-black/50 dark:text-white/50 text-[10px]">
              {notifications.length} {notifications.length === 1 ? 'notification' : 'notifications'}
            </span>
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
