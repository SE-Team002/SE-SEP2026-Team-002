import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Plus,
  Video,
  XCircle,
} from 'lucide-react';
import type { MentorshipSessionItem, SuggestedSlot } from '@/api/mentorships';
import { WEEK_DAYS, normalizeDayLabel, normalizeSlotLabel } from '@/utils/mentorAvailability';
import {
  getConcludedTiming,
  getSessionDisplayStatus,
  getSessionEffectiveDateIso,
  isConcludedSession,
  isPastOrConcludedSession,
  isUpcomingPlannedSession,
  needsMentorPostSessionFeedback,
} from '@/utils/sessionStatus';

export interface CalendarMeetingItem extends MentorshipSessionItem {
  participantName?: string | null;
}

interface MentorshipCalendarCardProps {
  role: 'student' | 'mentor';
  variant?: 'full' | 'compact';
  id?: string;
  fullCalendarTo?: string;
  sessions: CalendarMeetingItem[];
  weeklySlots?: string[];
  suggestedSlots?: SuggestedSlot[];
  slotSourceLabel?: string;
  onScheduleSlot?: (localDateTime: string) => void;
  onRescheduleSession?: (session: CalendarMeetingItem) => void;
  onCancelSession?: (session: CalendarMeetingItem) => void;
  onLogSession?: (session: CalendarMeetingItem) => void;
  editableFeedbackSessionIds?: string[];
  onConfirmAttendance?: (session: CalendarMeetingItem) => void;
}

const JS_DAY_TO_WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function dateKeyLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoToLocalDateKey(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return dateKeyLocal(d);
}

function formatShortDateAndTime(iso?: string | null): string {
  if (!iso) return 'Unscheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unscheduled';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractSlotStartTime(label: string): string {
  const m = label.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!m) return '18:00';
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getDayCellClasses({
  isSelected,
  hasScheduled,
  hasCompleted,
  isToday,
  compact,
}: {
  isSelected: boolean;
  hasScheduled: boolean;
  hasCompleted: boolean;
  isToday: boolean;
  compact: boolean;
}): string {
  if (isSelected) {
    return 'bg-emerald-600 text-white border-emerald-500 font-bold shadow-sm';
  }
  if (hasScheduled) {
    return `bg-emerald-500/20 dark:bg-emerald-500/25 border-emerald-500/75 text-emerald-950 dark:text-emerald-100 font-bold shadow-xs hover:bg-emerald-500/30 ${
      isToday ? 'ring-1 ring-emerald-400' : ''
    }`;
  }
  if (hasCompleted) {
    return `bg-pink-500/18 dark:bg-pink-500/22 border-pink-500/75 text-pink-950 dark:text-pink-100 font-semibold hover:bg-pink-500/28 ${
      isToday ? 'ring-1 ring-pink-400' : ''
    }`;
  }
  if (isToday) {
    return 'border-black/40 dark:border-white/45 bg-black/[0.04] dark:bg-white/[0.08] text-black dark:text-white font-bold';
  }
  return compact
    ? 'border-transparent hover:border-black/10 dark:hover:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white'
    : 'border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white';
}

function getDayAriaLabel(
  cell: Date,
  hasScheduled: boolean,
  hasCompleted: boolean,
): string {
  const base = cell.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (hasScheduled) return `${base}, scheduled session`;
  if (hasCompleted) return `${base}, concluded session`;
  return base;
}

function parseWeekdayFromSlot(raw: string): { day: string; label: string } {
  const normalized = normalizeSlotLabel(raw);
  const firstToken = normalized.split(/\s+/)[0] || '';
  return {
    day: normalizeDayLabel(firstToken),
    label: normalized,
  };
}

export default function MentorshipCalendarCard({
  role,
  variant = 'full',
  id,
  fullCalendarTo,
  sessions,
  weeklySlots = [],
  suggestedSlots = [],
  slotSourceLabel,
  onScheduleSlot,
  onRescheduleSession,
  onCancelSession,
  onLogSession,
  editableFeedbackSessionIds,
  onConfirmAttendance,
}: MentorshipCalendarCardProps) {
  const showAvailabilitySlots = role === 'mentor';
  const editableLatestSet = useMemo(
    () => new Set(editableFeedbackSessionIds || []),
    [editableFeedbackSessionIds],
  );
  const initialFocusDate = useMemo(() => {
    const now = Date.now();
    const upcoming = sessions
      .filter((s) => s.status === 'scheduled' && s.scheduled_at && new Date(s.scheduled_at).getTime() >= now - 86400000)
      .sort((a, b) => new Date(a.scheduled_at || 0).getTime() - new Date(b.scheduled_at || 0).getTime())[0];
    if (upcoming?.scheduled_at) {
      const parsed = new Date(upcoming.scheduled_at);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }, [sessions]);

  const [monthCursor, setMonthCursor] = useState(
    () => new Date(initialFocusDate.getFullYear(), initialFocusDate.getMonth(), 1),
  );
  const [selectedKey, setSelectedKey] = useState(() => dateKeyLocal(initialFocusDate));
  const [inspectorTab, setInspectorTab] = useState<'day' | 'scheduled' | 'concluded'>('day');

  const todayKey = dateKeyLocal(new Date());

  const slotsByWeekday = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!showAvailabilitySlots) return map;
    for (const raw of weeklySlots) {
      const { day, label } = parseWeekdayFromSlot(raw);
      if (!day) continue;
      const list = map.get(day) || [];
      if (!list.includes(label)) list.push(label);
      map.set(day, list);
    }
    return map;
  }, [showAvailabilitySlots, weeklySlots]);

  const meetingsByDay = useMemo(() => {
    const map = new Map<string, CalendarMeetingItem[]>();
    for (const session of sessions) {
      if (session.status === 'cancelled') continue;
      const key = isoToLocalDateKey(getSessionEffectiveDateIso(session));
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(session);
      map.set(key, list);
    }
    return map;
  }, [sessions]);

  const suggestedByDay = useMemo(() => {
    const map = new Map<string, SuggestedSlot[]>();
    if (!showAvailabilitySlots) return map;
    for (const slot of suggestedSlots) {
      const key = isoToLocalDateKey(slot.start);
      if (!key) continue;
      const list = map.get(key) || [];
      list.push(slot);
      map.set(key, list);
    }
    return map;
  }, [showAvailabilitySlots, suggestedSlots]);

  const calendarCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first grid offset (Mon=0 .. Sun=6)
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(year, month, d));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [monthCursor]);

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }, [selectedKey]);

  const selectedWeekday = JS_DAY_TO_WEEKDAY[selectedDateObj.getDay()];
  const selectedDayMeetings = meetingsByDay.get(selectedKey) || [];
  const selectedDayWeeklySlots = slotsByWeekday.get(selectedWeekday) || [];
  const selectedDaySuggested = suggestedByDay.get(selectedKey) || [];

  const scheduledSessionsList = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'scheduled')
        .slice()
        .sort(
          (a, b) =>
            new Date(a.scheduled_at || 0).getTime() - new Date(b.scheduled_at || 0).getTime(),
        ),
    [sessions],
  );

  const concludedSessionsList = useMemo(
    () =>
      sessions
        .filter((s) => isConcludedSession(s))
        .slice()
        .sort(
          (a, b) =>
            new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
            new Date(getSessionEffectiveDateIso(a) || 0).getTime(),
        ),
    [sessions],
  );

  function focusSessionDate(iso?: string | null) {
    if (!iso) return;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return;
    setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelectedKey(dateKeyLocal(d));
    setInspectorTab('day');
  }

  function renderSessionCard(sess: CalendarMeetingItem, showFullDate = false) {
    const isScheduled = sess.status === 'scheduled';
    const canCancelOrReschedule =
      role === 'mentor' && isUpcomingPlannedSession(sess);
    const canStudentConfirm =
      role === 'student' &&
      sess.mentor_confirmed &&
      !sess.student_confirmed &&
      sess.status !== 'cancelled';
    const feedbackPending = role === 'mentor' && needsMentorPostSessionFeedback(sess);
    const canOpenFeedback =
      role === 'mentor' &&
      Boolean(onLogSession) &&
      isPastOrConcludedSession(sess) &&
      (feedbackPending || editableLatestSet.has(sess.id));
    const statusDisplay = getSessionDisplayStatus(sess);
    const notesPreview = sess.notes || sess.discussion_summary;
    const isConcluded = isConcludedSession(sess);
    const { concludedIso, scheduledIso, differsFromScheduled } = getConcludedTiming(sess);
    const displayIso = concludedIso || sess.scheduled_at;
    const focusIso = getSessionEffectiveDateIso(sess);

    return (
      <div
        key={sess.id}
        className={`p-3 rounded-xl space-y-2 text-xs ${
          feedbackPending
            ? 'bg-red-50/90 dark:bg-red-950/35 border border-red-500/45'
            : 'bg-white dark:bg-black/30 border border-black/10 dark:border-white/10'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-black dark:text-white break-words">
              {sess.topic || 'Mentorship Session'}
            </p>
            <p className="text-[11px] text-black/60 dark:text-white/60 mt-0.5">
              {isConcluded
                ? `Concluded: ${formatShortDateAndTime(displayIso)}`
                : formatShortDateAndTime(displayIso)}
              {sess.duration_minutes ? ` · ${sess.duration_minutes}m` : ''}
              {sess.participantName ? ` · ${sess.participantName}` : ''}
            </p>
            {isConcluded && differsFromScheduled && scheduledIso && (
              <p className="text-[10px] text-black/45 dark:text-white/45 mt-0.5">
                Originally scheduled: {formatShortDateAndTime(scheduledIso)}
              </p>
            )}
            {isConcluded && notesPreview && (
              <p className="text-[11px] text-black/55 dark:text-white/55 mt-1 break-words whitespace-pre-wrap">
                {notesPreview}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {feedbackPending && (
              <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35 text-[9px] font-bold">
                Feedback Pending
              </span>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                isConcluded
                  ? 'bg-pink-500/20 text-pink-900 dark:bg-pink-500/25 dark:text-pink-200 border border-pink-500/50'
                  : statusDisplay.badgeClass
              }`}
            >
              {statusDisplay.label}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {showFullDate && focusIso && (
            <button
              type="button"
              onClick={() => focusSessionDate(focusIso)}
              className="btn-secondary py-1 px-2 text-[11px] cursor-pointer"
            >
              Show Date
            </button>
          )}
          {isScheduled && sess.meeting_link && (
            <a
              href={sess.meeting_link}
              target="_blank"
              rel="noreferrer"
              className="btn-primary py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
            >
              <Video size={11} /> Join
            </a>
          )}
          {canOpenFeedback && onLogSession && (
            <button
              type="button"
              onClick={() => onLogSession(sess)}
              className={
                feedbackPending
                  ? 'py-1 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition'
                  : 'btn-secondary py-1 px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer'
              }
            >
              <ClipboardCheck size={11} /> {feedbackPending ? 'Fill Feedback' : 'Edit Feedback'}
            </button>
          )}
          {canCancelOrReschedule && onRescheduleSession && (
            <button
              type="button"
              onClick={() => onRescheduleSession(sess)}
              className="btn-secondary py-1 px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <CalendarClock size={11} /> Reschedule
            </button>
          )}
          {canCancelOrReschedule && onCancelSession && (
            <button
              type="button"
              onClick={() => onCancelSession(sess)}
              className="py-1 px-2.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <XCircle size={11} /> Cancel
            </button>
          )}
          {canStudentConfirm && onConfirmAttendance && (
            <button
              type="button"
              onClick={() => onConfirmAttendance(sess)}
              className="btn-primary py-1 px-2.5 text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 size={11} /> Confirm Attendance
            </button>
          )}
        </div>
      </div>
    );
  }

  const monthHeading = monthCursor.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const compactMonthHeading = monthCursor.toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });
  const resolvedFullTo =
    fullCalendarTo ||
    (role === 'mentor'
      ? '/dashboard/mentor/mentees#schedule-calendar'
      : '/dashboard/student/mentorship#schedule-calendar');

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  if (variant === 'compact') {
    const shortSelectedDate = selectedDateObj.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const firstMeeting = selectedDayMeetings[0];
    const firstSlotLabel =
      selectedDayWeeklySlots[0] ||
      (selectedDaySuggested[0] ? `Open: ${selectedDaySuggested[0].label}` : null);

    return (
      <section
        id={id}
        aria-label="Schedule Calendar Preview"
        className="card p-4 flex flex-col justify-between gap-2.5 h-full"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <CalendarDays size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-black dark:text-white break-words">
              {compactMonthHeading}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1 rounded-md border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft size={12} />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1 rounded-md border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight size={12} />
            </button>
            <Link
              to={resolvedFullTo}
              aria-label="Open full calendar on mentorship page"
              className="ml-0.5 inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold transition"
            >
              <span>Full</span>
              <ArrowUpRight size={11} />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="text-[9px] font-bold uppercase tracking-wider text-black/45 dark:text-white/45 py-0.5"
            >
              {day.slice(0, 2)}
            </div>
          ))}

          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[1.75rem] rounded-lg" />;
            }
            const key = dateKeyLocal(cell);
            const dayMeetings = meetingsByDay.get(key) || [];
            const hasScheduled = dayMeetings.some((m) => m.status === 'scheduled');
            const hasCompleted = dayMeetings.some((m) => m.status === 'completed');
            const weekday = JS_DAY_TO_WEEKDAY[cell.getDay()];
            const hasSlot =
              showAvailabilitySlots &&
              ((slotsByWeekday.get(weekday)?.length || 0) > 0 ||
                (suggestedByDay.get(key)?.length || 0) > 0);
            const isSelected = key === selectedKey;
            const isToday = key === todayKey;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedKey(key)}
                aria-label={getDayAriaLabel(cell, hasScheduled, hasCompleted)}
                aria-pressed={isSelected}
                data-has-scheduled={hasScheduled ? 'true' : undefined}
                className={`min-h-[1.75rem] py-0.5 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${getDayCellClasses({
                  isSelected,
                  hasScheduled,
                  hasCompleted,
                  isToday,
                  compact: true,
                })}`}
              >
                <span className="text-[11px] leading-none">{cell.getDate()}</span>
                <span className="flex items-center gap-1 min-h-[6px]">
                  {hasScheduled && (
                    <span
                      className={`w-2 h-2 rounded-[2px] ${isSelected ? 'bg-white' : 'bg-emerald-500'}`}
                    />
                  )}
                  {hasCompleted && (
                    <span
                      className={`w-1.5 h-1.5 rotate-45 rounded-[1px] ${
                        isSelected ? 'bg-pink-200' : 'bg-pink-500'
                      }`}
                    />
                  )}
                  {hasSlot && (
                    <span
                      className={`w-2 h-2 rounded-full ${isSelected ? 'bg-amber-200' : 'bg-amber-400'}`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
          <p className="text-black/75 dark:text-white/75 break-words min-w-0">
            <span className="font-bold text-black dark:text-white">{shortSelectedDate}:</span>{' '}
            {firstMeeting
              ? `${selectedDayMeetings.length} meeting (${firstMeeting.topic || 'Sync'})`
              : showAvailabilitySlots
                ? firstSlotLabel || 'No meetings or slots'
                : 'No sessions scheduled'}
          </p>
          <Link
            to={resolvedFullTo}
            className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline shrink-0"
          >
            Mentorship &rarr;
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section id={id} aria-label="Schedule Calendar" className="card p-4 sm:p-5 space-y-4 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 pb-3">
        <div>
          <h2 className="font-bold text-sm text-black dark:text-white flex items-center gap-2">
            <CalendarDays size={16} className="text-emerald-600 dark:text-emerald-400" />
            <span>{showAvailabilitySlots ? 'Schedule & Availability Calendar' : 'Sessions Calendar'}</span>
          </h2>
          <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
            {showAvailabilitySlots
              ? `Overview of meeting dates and ${slotSourceLabel || 'your weekly availability slots'}.`
              : 'Overview of your scheduled, accepted, and completed mentorship sessions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-black/70 dark:text-white/75">
            <span className="w-3 h-3 rounded-[2px] bg-emerald-500" /> Scheduled
          </span>
          <span className="inline-flex items-center gap-1.5 text-black/70 dark:text-white/75">
            <span className="w-2.5 h-2.5 rotate-45 rounded-[2px] bg-pink-500" /> Concluded
          </span>
          {showAvailabilitySlots && (
            <span className="inline-flex items-center gap-1.5 text-black/70 dark:text-white/75">
              <span className="w-3 h-3 rounded-full bg-amber-400" /> Open Slot
            </span>
          )}
          {role === 'mentor' && onScheduleSlot && (
            <button
              type="button"
              onClick={() => {
                const firstTime = selectedDayWeeklySlots[0]
                  ? extractSlotStartTime(selectedDayWeeklySlots[0])
                  : '18:00';
                onScheduleSlot(`${selectedKey}T${firstTime}`);
              }}
              className="btn-primary py-1 px-2.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={12} /> Schedule Session
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Month Calendar Grid */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-black dark:text-white">{monthHeading}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedKey(dateKeyLocal(now));
                }}
                className="px-2.5 py-1 rounded-lg border border-black/10 dark:border-white/10 text-[11px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK_DAYS.map((day) => (
              <div
                key={day}
                className="text-[10px] font-bold uppercase tracking-wider text-black/45 dark:text-white/45 py-1"
              >
                {day}
              </div>
            ))}

            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-[3rem] rounded-xl" />;
              }
              const key = dateKeyLocal(cell);
              const dayMeetings = meetingsByDay.get(key) || [];
              const hasScheduled = dayMeetings.some((m) => m.status === 'scheduled');
              const hasCompleted = dayMeetings.some((m) => m.status === 'completed');
              const weekday = JS_DAY_TO_WEEKDAY[cell.getDay()];
              const hasSlot =
                showAvailabilitySlots &&
                ((slotsByWeekday.get(weekday)?.length || 0) > 0 ||
                  (suggestedByDay.get(key)?.length || 0) > 0);
              const isSelected = key === selectedKey;
              const isToday = key === todayKey;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedKey(key);
                    setInspectorTab('day');
                  }}
                  aria-label={getDayAriaLabel(cell, hasScheduled, hasCompleted)}
                  aria-pressed={isSelected}
                  data-has-scheduled={hasScheduled ? 'true' : undefined}
                  className={`min-h-[3rem] rounded-xl border flex flex-col items-center justify-between py-1.5 px-1 transition cursor-pointer ${getDayCellClasses({
                    isSelected,
                    hasScheduled,
                    hasCompleted,
                    isToday,
                    compact: false,
                  })}`}
                >
                  <span className="text-xs leading-none">{cell.getDate()}</span>
                  <div className="flex items-center gap-1.5 min-h-[8px]">
                    {hasScheduled && (
                      <span
                        className={`w-2.5 h-2.5 rounded-[2px] ${
                          isSelected ? 'bg-white' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                    {hasCompleted && (
                      <span
                        className={`w-2 h-2 rotate-45 rounded-[1px] ${
                          isSelected ? 'bg-pink-200' : 'bg-pink-500'
                        }`}
                      />
                    )}
                    {hasSlot && (
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isSelected ? 'bg-amber-200' : 'bg-amber-400'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Session & Day Management Panel */}
        <div className="lg:col-span-5 min-w-0 rounded-2xl p-3.5 sm:p-4 bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-4">
          <div className="relative grid grid-cols-3 p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 select-none overflow-hidden">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg shadow-xs transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
                inspectorTab === 'concluded'
                  ? 'translate-x-[200%] bg-pink-600'
                  : inspectorTab === 'scheduled'
                    ? 'translate-x-full bg-emerald-600'
                    : 'translate-x-0 bg-emerald-600'
              }`}
            />
            <button
              type="button"
              onClick={() => setInspectorTab('day')}
              className={`relative z-10 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors duration-200 cursor-pointer text-center ${
                inspectorTab === 'day'
                  ? 'slider-tab-active text-white'
                  : 'text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white'
              }`}
            >
              Day ({selectedDayMeetings.length})
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('scheduled')}
              className={`relative z-10 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors duration-200 cursor-pointer text-center ${
                inspectorTab === 'scheduled'
                  ? 'slider-tab-active text-white'
                  : 'text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white'
              }`}
            >
              Scheduled ({scheduledSessionsList.length})
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('concluded')}
              className={`relative z-10 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors duration-200 cursor-pointer text-center ${
                inspectorTab === 'concluded'
                  ? 'slider-tab-active text-white'
                  : 'text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white'
              }`}
            >
              Concluded ({concludedSessionsList.length})
            </button>
          </div>

          {inspectorTab === 'day' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Selected Day
                  </p>
                  <h3 className="text-sm font-bold text-black dark:text-white mt-0.5">
                    {selectedDateObj.toLocaleDateString(undefined, {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h3>
                </div>
                {selectedDayMeetings.length > 0 && (
                  <span className="badge-emerald text-[10px]">
                    {selectedDayMeetings.length} meeting{selectedDayMeetings.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                  Meetings on this date
                </p>

                {selectedDayMeetings.length === 0 ? (
                  <p className="text-xs text-black/55 dark:text-white/55">
                    {showAvailabilitySlots
                      ? 'No mentorship meetings scheduled on this date.'
                      : 'No sessions scheduled or completed on this date.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedDayMeetings.map((sess) => renderSessionCard(sess, false))}
                  </div>
                )}
              </div>

              {showAvailabilitySlots && (
                <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    Available {selectedWeekday} Slots
                  </p>
                  {selectedDayWeeklySlots.length === 0 && selectedDaySuggested.length === 0 ? (
                    <p className="text-xs text-black/55 dark:text-white/55">
                      No recurring slots configured for {selectedWeekday}.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedDayWeeklySlots.map((slot) =>
                        onScheduleSlot ? (
                          <button
                            key={slot}
                            type="button"
                            onClick={() =>
                              onScheduleSlot(`${selectedKey}T${extractSlotStartTime(slot)}`)
                            }
                            title="Schedule session on this slot"
                            className="badge-yellow text-[10px] font-mono inline-flex items-center gap-1 px-2.5 py-0.5 hover:ring-1 hover:ring-emerald-500 cursor-pointer"
                          >
                            <Plus size={10} /> {slot}
                          </button>
                        ) : (
                          <span
                            key={slot}
                            className="badge-yellow text-[10px] font-mono inline-flex items-center gap-1 px-2.5 py-0.5"
                          >
                            <Clock size={10} /> {slot}
                          </span>
                        ),
                      )}
                      {selectedDaySuggested.map((slot) =>
                        onScheduleSlot ? (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() => onScheduleSlot(isoToLocalInput(slot.start))}
                            title="Schedule session on suggested open slot"
                            className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono inline-flex items-center gap-1 hover:bg-emerald-500/25 cursor-pointer"
                          >
                            <Plus size={10} /> Open: {slot.label}
                          </button>
                        ) : (
                          <span
                            key={slot.start}
                            className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono inline-flex items-center gap-1"
                          >
                            <Clock size={10} /> Open: {slot.label}
                          </span>
                        ),
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : inspectorTab === 'scheduled' ? (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                Scheduled &amp; Confirmed Sessions
              </p>
              {scheduledSessionsList.length === 0 ? (
                <p className="text-xs text-black/55 dark:text-white/55">
                  No scheduled sessions found.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {scheduledSessionsList.map((sess) => renderSessionCard(sess, true))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                Concluded Sessions
              </p>
              {concludedSessionsList.length === 0 ? (
                <p className="text-xs text-black/55 dark:text-white/55">
                  No concluded sessions recorded yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {concludedSessionsList.map((sess) => renderSessionCard(sess, true))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
