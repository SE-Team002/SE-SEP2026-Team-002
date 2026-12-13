import { useId, useState } from 'react';
import { Calendar, Check, Clock, Plus, Users, X } from 'lucide-react';
import {
  DEFAULT_SLOT_TIMES,
  WEEK_DAYS,
  normalizeDayLabel,
} from '@/utils/mentorAvailability';
import { MAX_MENTOR_CAPACITY } from '@/components/mentor/MentorAvailabilityPicker';

interface MentorScheduleStepProps {
  days: string[];
  timeSlots: string[];
  slots: string[];
  maxMentees: number;
  activeMenteeCount: number;
  pendingRequestsCount: number;
  onScheduleChange: (next: { days: string[]; timeSlots: string[]; slots: string[] }) => void;
  onMaxMenteesChange: (value: number) => void;
}

const WEEKDAY_PRESET = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const WEEKEND_PRESET = ['Sat', 'Sun'];
const CAPACITY_PRESETS = [1, 2, 3, 4] as const;

export default function MentorScheduleStep({
  days,
  timeSlots,
  slots,
  maxMentees,
  activeMenteeCount,
  pendingRequestsCount,
  onScheduleChange,
  onMaxMenteesChange,
}: MentorScheduleStepProps) {
  const capacityGroupId = useId();
  const daysGroupId = useId();
  const timesGroupId = useId();
  const customTimeId = useId();
  const [customTime, setCustomTime] = useState('18:30');

  const minCapacity = Math.min(MAX_MENTOR_CAPACITY, Math.max(1, activeMenteeCount));
  const clampedCap = Math.min(MAX_MENTOR_CAPACITY, Math.max(minCapacity, maxMentees || minCapacity));

  const visibleTimes = Array.from(new Set([...DEFAULT_SLOT_TIMES, ...timeSlots])).sort();

  function toggleDay(day: string) {
    const cleanDay = normalizeDayLabel(day);
    const isActive = days.includes(cleanDay) || slots.some((s) => s.startsWith(`${cleanDay} `));

    if (isActive) {
      onScheduleChange({
        days: days.filter((d) => d !== cleanDay),
        timeSlots,
        slots: slots.filter((s) => !s.startsWith(`${cleanDay} `)),
      });
      return;
    }

    const nextDays = Array.from(new Set([...days, cleanDay]));
    const addedSlots = timeSlots.map((t) => `${cleanDay} ${t}`);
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

  function clearDays() {
    onScheduleChange({
      days: [],
      timeSlots,
      slots: [],
    });
  }

  function toggleTime(time: string) {
    const isActive = timeSlots.includes(time) || slots.some((s) => s.endsWith(` ${time}`));
    if (isActive) {
      onScheduleChange({
        days,
        timeSlots: timeSlots.filter((t) => t !== time),
        slots: slots.filter((s) => !s.endsWith(` ${time}`)),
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

  function handleAddCustomTime() {
    const cleanTime = customTime.trim();
    if (!/^\d{2}:\d{2}$/.test(cleanTime)) return;
    const targetDays = days.length > 0 ? days : ['Mon', 'Wed', 'Fri'];
    const nextTimes = Array.from(new Set([...timeSlots, cleanTime]));
    const addedSlots = targetDays.map((d) => `${d} ${cleanTime}`);
    onScheduleChange({
      days: targetDays,
      timeSlots: nextTimes,
      slots: Array.from(new Set([...slots, ...addedSlots])),
    });
  }

  function removeSlot(slot: string) {
    const nextSlots = slots.filter((s) => s !== slot);
    const derivedDays = Array.from(new Set(nextSlots.map((s) => s.split(' ')[0]).filter(Boolean)));
    const derivedTimes = Array.from(
      new Set(nextSlots.map((s) => s.split(' ').slice(1).join(' ')).filter(Boolean)),
    );
    onScheduleChange({
      days: derivedDays,
      timeSlots: derivedTimes,
      slots: nextSlots,
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Mentee Capacity */}
      <div role="group" aria-labelledby={capacityGroupId} className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={capacityGroupId} className="label hazy-label text-xs mb-0 flex items-center gap-1.5">
            <Users size={13} className="text-emerald-500" aria-hidden="true" />
            <span>
              Student Capacity (Max {MAX_MENTOR_CAPACITY}) <span aria-hidden="true">*</span>
            </span>
          </p>

          {activeMenteeCount > 0 && (
            <span className="text-xs font-mono hazy-subtitle">
              Active: {activeMenteeCount} / {clampedCap}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  selected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'hazy-control text-black/80 dark:text-white/80'
                }`}
              >
                {selected && <Check size={12} aria-hidden="true" />}
                <span>
                  {count} {count === 1 ? 'student' : 'students'}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs hazy-subtitle">
          Inbox pauses automatically once active mentees
          {pendingRequestsCount > 0 ? ` + ${pendingRequestsCount} pending requests` : ''} reach your capacity.
        </p>
      </div>

      {/* 2. Preferred Days */}
      <div
        role="group"
        aria-labelledby={daysGroupId}
        className="space-y-2.5 pt-5 border-t border-black/10 dark:border-white/10"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={daysGroupId} className="label hazy-label text-xs mb-0 flex items-center gap-1.5">
            <Calendar size={13} className="text-emerald-500" aria-hidden="true" />
            <span>
              Preferred Days <span aria-hidden="true">*</span>
            </span>
          </p>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => applyDayPreset(WEEKDAY_PRESET)}
              className="px-2.5 py-1 rounded-lg hazy-control font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              Weekdays
            </button>
            <button
              type="button"
              onClick={() => applyDayPreset(WEEKEND_PRESET)}
              className="px-2.5 py-1 rounded-lg hazy-control font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              Weekends
            </button>
            {(days.length > 0 || slots.length > 0) && (
              <button
                type="button"
                onClick={clearDays}
                className="px-2 py-1 rounded-lg text-xs font-medium hazy-subtitle hover:opacity-100 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {WEEK_DAYS.map((day) => {
            const active = days.includes(day) || slots.some((s) => s.startsWith(`${day} `));
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(day)}
                className={`min-h-[40px] py-2 rounded-xl text-xs font-semibold border text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'hazy-control text-black/80 dark:text-white/80'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Preferred Time Slots (IST) */}
      <div
        role="group"
        aria-labelledby={timesGroupId}
        className="space-y-3 pt-5 border-t border-black/10 dark:border-white/10"
      >
        <p id={timesGroupId} className="label hazy-label text-xs mb-0 flex items-center gap-1.5">
          <Clock size={13} className="text-emerald-500" aria-hidden="true" />
          <span>
            Preferred Times (IST) <span aria-hidden="true">*</span>
          </span>
        </p>

        <div className="flex flex-wrap gap-2">
          {visibleTimes.map((time) => {
            const active = timeSlots.includes(time) || slots.some((s) => s.endsWith(` ${time}`));
            return (
              <button
                key={time}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTime(time)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'hazy-control text-black/80 dark:text-white/80'
                }`}
              >
                {active && <Check size={12} aria-hidden="true" />}
                <span>{time}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <label htmlFor={customTimeId} className="text-xs font-medium hazy-subtitle">
            Custom time (IST):
          </label>
          <input
            id={customTimeId}
            name="custom_time"
            type="time"
            value={customTime}
            onChange={(e) => setCustomTime(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleAddCustomTime();
              }
            }}
            className="input w-auto min-h-[40px] font-mono text-xs py-1.5"
          />
          <button
            type="button"
            onClick={handleAddCustomTime}
            className="btn-secondary min-h-[40px] px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} aria-hidden="true" />
            <span>Add time</span>
          </button>
        </div>
      </div>

      {/* 4. Quiet Active Slots Summary */}
      <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold hazy-title">
            Selected Schedule Slots
          </p>
          <span className="text-xs font-mono hazy-subtitle">
            {slots.length} slot{slots.length === 1 ? '' : 's'}
          </span>
        </div>

        {slots.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {slots.map((slot) => (
              <span
                key={slot}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono font-medium hazy-control"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                <span>{slot}</span>
                <button
                  type="button"
                  aria-label={`Remove ${slot}`}
                  onClick={() => removeSlot(slot)}
                  className="opacity-65 hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <X size={11} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs hazy-subtitle">
            Select at least one day and one time above to generate weekly slots.
          </p>
        )}
      </div>
    </div>
  );
}
