import { Calendar, Clock, Users, X } from 'lucide-react';
import {
  MAX_MENTOR_CAPACITY,
  WEEK_DAYS,
  normalizeDayLabel,
} from '@/utils/mentorAvailability';
import TimeDialPicker from '@/components/mentor/TimeDialPicker';

export { MAX_MENTOR_CAPACITY };

interface MentorAvailabilityPickerProps {
  days: string[];
  timeSlots: string[];
  slots: string[];
  maxMentees: number;
  activeMenteeCount?: number;
  pendingRequestsCount?: number;
  onScheduleChange: (next: { days: string[]; timeSlots: string[]; slots: string[] }) => void;
  onMaxMenteesChange: (value: number) => void;
  compact?: boolean;
}

const WEEKDAY_PRESET = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const WEEKEND_PRESET = ['Sat', 'Sun'];
const CAPACITY_PRESETS = [1, 2, 3, 4] as const;

export default function MentorAvailabilityPicker({
  days,
  timeSlots,
  slots,
  maxMentees,
  activeMenteeCount = 0,
  pendingRequestsCount,
  onScheduleChange,
  onMaxMenteesChange,
  compact = false,
}: MentorAvailabilityPickerProps) {
  const minCapacity = Math.min(MAX_MENTOR_CAPACITY, Math.max(1, activeMenteeCount));
  const clampedCap = Math.min(MAX_MENTOR_CAPACITY, Math.max(minCapacity, maxMentees || minCapacity));

  function syncFromSlots(nextSlots: string[], fallbackDays = days, fallbackTimes = timeSlots) {
    const uniqueSlots = Array.from(new Set(nextSlots));
    const derivedDays = Array.from(
      new Set(
        uniqueSlots
          .map((s) => s.split(' ')[0])
          .filter(Boolean),
      ),
    );
    const derivedTimes = Array.from(
      new Set(
        uniqueSlots
          .map((s) => s.split(' ').slice(1).join(' '))
          .filter(Boolean),
      ),
    );
    onScheduleChange({
      days: derivedDays.length > 0 ? derivedDays : fallbackDays,
      timeSlots: derivedTimes.length > 0 ? derivedTimes : fallbackTimes,
      slots: uniqueSlots,
    });
  }

  function toggleDay(day: string) {
    const cleanDay = normalizeDayLabel(day);
    const isActive = days.includes(cleanDay);
    if (isActive) {
      const nextDays = days.filter((d) => d !== cleanDay);
      const nextSlots = slots.filter((s) => !s.startsWith(`${cleanDay} `));
      onScheduleChange({
        days: nextDays,
        timeSlots,
        slots: nextSlots,
      });
      return;
    }

    const nextDays = [...days, cleanDay];
    const timesToApply = timeSlots.length > 0 ? timeSlots : [];
    const addedSlots = timesToApply.map((t) => `${cleanDay} ${t}`);
    onScheduleChange({
      days: nextDays,
      timeSlots,
      slots: Array.from(new Set([...slots, ...addedSlots])),
    });
  }

  function applyDayPreset(preset: string[]) {
    const timesToApply = timeSlots.length > 0 ? timeSlots : ['19:00'];
    const nextSlots = preset.flatMap((d) => timesToApply.map((t) => `${d} ${t}`));
    onScheduleChange({
      days: [...preset],
      timeSlots: timesToApply,
      slots: Array.from(new Set(nextSlots)),
    });
  }

  function toggleTime(time: string) {
    const isActive = timeSlots.includes(time) || slots.some((s) => s.endsWith(` ${time}`));
    if (isActive) {
      const nextTimes = timeSlots.filter((t) => t !== time);
      const nextSlots = slots.filter((s) => !s.endsWith(` ${time}`));
      onScheduleChange({
        days,
        timeSlots: nextTimes,
        slots: nextSlots,
      });
      return;
    }

    const targetDays = days.length > 0 ? days : ['Mon', 'Wed', 'Fri'];
    const nextTimes = Array.from(new Set([...timeSlots, time]));
    const addedSlots = targetDays.map((d) => `${d} ${time}`);
    onScheduleChange({
      days: targetDays,
      timeSlots: nextTimes,
      slots: Array.from(new Set([...slots, ...addedSlots])),
    });
  }

  function removeSlot(slot: string) {
    const nextSlots = slots.filter((s) => s !== slot);
    syncFromSlots(
      nextSlots,
      days.filter((d) => nextSlots.some((s) => s.startsWith(`${d} `))),
      timeSlots.filter((t) => nextSlots.some((s) => s.endsWith(` ${t}`))),
    );
  }

  function handleDialAddTime(time: string) {
    const targetDays = days.length > 0 ? days : ['Mon', 'Wed', 'Fri'];
    const nextTimes = Array.from(new Set([...timeSlots, time]));
    const addedSlots = targetDays.map((d) => `${d} ${time}`);
    onScheduleChange({
      days: targetDays,
      timeSlots: nextTimes,
      slots: Array.from(new Set([...slots, ...addedSlots])),
    });
  }

  return (
    <div className={compact ? 'grid md:grid-cols-2 gap-3 items-start' : 'grid lg:grid-cols-2 gap-4 items-start'}>
      {/* Left Column: Capacity, Preferred Days, Active Slots */}
      <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
        {/* 1. Number of students (upper limit: 4) */}
        <fieldset className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <legend className="label hazy-label text-[10px] flex items-center gap-1.5">
              <Users size={12} className="text-emerald-500" />
              <span>Student Capacity (Max {MAX_MENTOR_CAPACITY}) *</span>
            </legend>
            {activeMenteeCount > 0 && (
              <span className="text-[11px] font-mono text-black/60 dark:text-white/60">
                Active: {activeMenteeCount} / {clampedCap}
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1">
            {CAPACITY_PRESETS.map((count) => {
              const disabled = count < minCapacity;
              const selected = clampedCap === count;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => onMaxMenteesChange(count)}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    selected
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'hazy-control text-black/75 dark:text-white/75'
                  }`}
                >
                  {count} {count === 1 ? 'student' : 'students'}
                </button>
              );
            })}
          </div>

          <p className="text-[10px] hazy-subtitle">
            Max {MAX_MENTOR_CAPACITY} mentees; inbox pauses when active + pending reach capacity
            {typeof pendingRequestsCount === 'number' ? ` (${pendingRequestsCount} pending).` : '.'}
            {activeMenteeCount > 0 && ` Min ${minCapacity} active.`}
          </p>
        </fieldset>

        {/* 2. Days of the Week */}
        <fieldset className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="label hazy-label text-[10px] flex items-center gap-1.5">
              <Calendar size={12} className="text-emerald-500" />
              <span>Preferred Days *</span>
            </legend>
            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => applyDayPreset(WEEKDAY_PRESET)}
                className="px-2 py-0.5 rounded-lg hazy-control font-semibold cursor-pointer"
              >
                Weekdays
              </button>
              <button
                type="button"
                onClick={() => applyDayPreset(WEEKEND_PRESET)}
                className="px-2 py-0.5 rounded-lg hazy-control font-semibold cursor-pointer"
              >
                Weekends
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {WEEK_DAYS.map((day) => {
              const active = days.includes(day) || slots.some((s) => s.startsWith(`${day} `));
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day)}
                  className={`py-1.5 rounded-xl text-[11px] font-semibold border text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'hazy-control text-black/75 dark:text-white/75'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 3. Selected Schedule Slots Summary (zero scrolling) */}
        <div className={`rounded-2xl hazy-control ${compact ? 'p-2.5 min-h-[64px]' : 'p-3 min-h-[72px]'} space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold hazy-title">Selected Schedule Slots</p>
            <span className="text-[11px] font-mono hazy-subtitle">
              {slots.length} slot{slots.length === 1 ? '' : 's'} active
            </span>
          </div>
          {slots.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {slots.map((slot) => (
                <span
                  key={slot}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono font-semibold bg-emerald-600 text-white border border-emerald-600"
                >
                  <span>{slot}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${slot}`}
                    onClick={() => removeSlot(slot)}
                    className="text-white/85 hover:text-black transition-colors cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[10px] hazy-subtitle">
              Select days and add a time on the dial.
            </p>
          )}
        </div>
      </div>

      {/* Right Column: Interactive Time Dial */}
      <fieldset className="space-y-1.5">
        <legend className="label hazy-label text-[10px] flex items-center gap-1.5">
          <Clock size={12} className="text-emerald-500" />
          <span>Preferred Time Slots (Time Dial · IST) *</span>
        </legend>

        <TimeDialPicker
          compact={compact}
          selectedTimes={timeSlots}
          onAddTime={handleDialAddTime}
          onToggleTime={toggleTime}
        />
      </fieldset>
    </div>
  );
}
