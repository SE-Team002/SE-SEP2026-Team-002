import { useId, useRef, useState } from 'react';
import { Clock, Plus } from 'lucide-react';

interface TimeDialPickerProps {
  selectedTimes: string[];
  onAddTime: (formatted24h: string) => void;
  onToggleTime: (formatted24h: string) => void;
  compact?: boolean;
}

type DialMode = 'hour' | 'minute';
type Period = 'AM' | 'PM';

const HOUR_STOPS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTE_STOPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;
const QUICK_PRESETS = ['09:00', '14:00', '17:00', '19:00', '21:00'] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function format24h(hour12: number, minute: number, period: Period): string {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

export default function TimeDialPicker({
  selectedTimes,
  onAddTime,
  onToggleTime,
  compact = false,
}: TimeDialPickerProps) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const groupId = useId();
  const [mode, setMode] = useState<DialMode>('hour');
  const [hour12, setHour12] = useState<number>(6);
  const [minute, setMinute] = useState<number>(30);
  const [period, setPeriod] = useState<Period>('PM');
  const [dragging, setDragging] = useState(false);

  const active24h = format24h(hour12, minute, period);
  const activeIndex =
    mode === 'hour'
      ? HOUR_STOPS.indexOf(hour12 as (typeof HOUR_STOPS)[number])
      : Math.round(minute / 5) % 12;

  const angleRad = ((activeIndex * 30 - 90) * Math.PI) / 180;
  const radius = 56;
  const center = 80;
  const handX = center + radius * Math.cos(angleRad);
  const handY = center + radius * Math.sin(angleRad);

  function selectStopFromPointer(clientX: number, clientY: number, finalize: boolean) {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90;
    const normalizedDeg = (deg + 360) % 360;
    const index = Math.round(normalizedDeg / 30) % 12;

    if (mode === 'hour') {
      setHour12(HOUR_STOPS[index]);
      if (finalize) setMode('minute');
    } else {
      setMinute(MINUTE_STOPS[index]);
    }
  }

  function handleDialClickStop(index: number) {
    if (mode === 'hour') {
      setHour12(HOUR_STOPS[index]);
      setMode('minute');
    } else {
      setMinute(MINUTE_STOPS[index]);
    }
  }

  const allQuickAndSelected = Array.from(new Set([...QUICK_PRESETS, ...selectedTimes]));
  const isAlreadySelected = selectedTimes.includes(active24h);

  return (
    <div
      className={`rounded-2xl hazy-control ${
        compact ? 'p-2.5 flex flex-col items-center gap-2.5' : 'p-4 flex flex-col sm:flex-row items-center gap-4'
      }`}
      aria-labelledby={groupId}
    >
      {/* Analog Interactive Clock Dial */}
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex items-center rounded-xl bg-black/5 dark:bg-white/10 p-0.5 text-sm font-mono font-bold"
            role="group"
            aria-label="Dial readout"
          >
            <button
              type="button"
              onClick={() => setMode('hour')}
              aria-pressed={mode === 'hour'}
              className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'hour'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white'
              }`}
            >
              {pad2(hour12)}
            </button>
            <span className="px-0.5 text-black/40 dark:text-white/40">:</span>
            <button
              type="button"
              onClick={() => setMode('minute')}
              aria-pressed={mode === 'minute'}
              className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
                mode === 'minute'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-black/75 dark:text-white/75 hover:text-black dark:hover:text-white'
              }`}
            >
              {pad2(minute)}
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-black/5 dark:bg-white/10 p-0.5 text-[11px] font-bold">
            {(['AM', 'PM'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  period === p
                    ? 'bg-yellow-400 text-black shadow-xs'
                    : 'text-black/65 dark:text-white/65'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={dialRef}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            setDragging(true);
            selectStopFromPointer(e.clientX, e.clientY, false);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            selectStopFromPointer(e.clientX, e.clientY, false);
          }}
          onPointerUp={(e) => {
            if (!dragging) return;
            setDragging(false);
            selectStopFromPointer(e.clientX, e.clientY, true);
          }}
          onPointerLeave={() => {
            if (dragging) setDragging(false);
          }}
          className={`relative select-none rounded-full border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/35 shadow-inner ${
            compact ? 'w-32 h-32' : 'w-40 h-40'
          }`}
          role="group"
          aria-label={mode === 'hour' ? 'Select hour on clock dial' : 'Select minutes on clock dial'}
        >
          <svg viewBox="0 0 160 160" className="w-full h-full pointer-events-none" aria-hidden="true">
            <circle cx={center} cy={center} r={3.5} fill="#059669" />
            <line
              x1={center}
              y1={center}
              x2={handX}
              y2={handY}
              stroke="#059669"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx={handX} cy={handY} r={13} fill="#059669" />
          </svg>

          {(mode === 'hour' ? HOUR_STOPS : MINUTE_STOPS).map((val, idx) => {
            const theta = ((idx * 30 - 90) * Math.PI) / 180;
            const leftPct = 50 + (radius / 160) * 100 * Math.cos(theta);
            const topPct = 50 + (radius / 160) * 100 * Math.sin(theta);
            const selected = idx === activeIndex;
            const label = mode === 'hour' ? String(val) : pad2(val);

            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                aria-label={mode === 'hour' ? `${val} o'clock` : `${pad2(val)} minutes`}
                onClick={() => handleDialClickStop(idx)}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                  selected
                    ? 'text-white'
                    : 'text-black/75 dark:text-white/80 hover:bg-emerald-500/15'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Action & Quick/Active Time Slots */}
      <div className="w-full space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p id={groupId} className="text-[11px] font-semibold hazy-title flex items-center gap-1">
              <Clock size={12} className="text-emerald-600 dark:text-emerald-400" />
              Dial: <span className="font-mono font-bold">{active24h} IST</span>
            </p>
            {!compact && (
              <p className="text-[10px] hazy-subtitle">
                Tap hour &rarr; minute on the dial, then add to your selected days.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onAddTime(active24h)}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              isAlreadySelected
                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                : 'btn-primary'
            }`}
          >
            <Plus size={13} />
            <span>{isAlreadySelected ? `Apply ${active24h}` : `Add ${active24h}`}</span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider font-semibold hazy-subtitle">
            Quick &amp; Active Slots
          </p>
          <div className="flex flex-wrap gap-1">
            {allQuickAndSelected.map((time) => {
              const active = selectedTimes.includes(time);
              return (
                <button
                  key={time}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleTime(time)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-yellow-400 text-black border-yellow-400 shadow-xs'
                      : 'hazy-control text-black/75 dark:text-white/75'
                  }`}
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
