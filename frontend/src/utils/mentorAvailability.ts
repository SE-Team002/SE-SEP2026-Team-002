export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DEFAULT_SLOT_TIMES = ['09:00', '11:00', '14:00', '17:00', '19:00', '21:00'] as const;
export const MAX_MENTOR_CAPACITY = 4;

const DAY_ALIASES: Record<string, string> = {
  mon: 'Mon',
  monday: 'Mon',
  tue: 'Tue',
  tues: 'Tue',
  tuesday: 'Tue',
  wed: 'Wed',
  wednesday: 'Wed',
  thu: 'Thu',
  thur: 'Thu',
  thurs: 'Thu',
  thursday: 'Thu',
  fri: 'Fri',
  friday: 'Fri',
  sat: 'Sat',
  saturday: 'Sat',
  sun: 'Sun',
  sunday: 'Sun',
};

export function normalizeDayLabel(raw: string): string {
  const clean = raw.trim();
  return DAY_ALIASES[clean.toLowerCase()] || clean;
}

export function normalizeSlotLabel(raw: string): string {
  const parts = raw.trim().split(/\s+/);
  if (parts.length >= 2) {
    const day = normalizeDayLabel(parts[0]);
    const rest = parts.slice(1).join(' ');
    return `${day} ${rest}`.trim();
  }
  return normalizeDayLabel(raw);
}

export interface ParsedMentorAvailability {
  days: string[];
  timeSlots: string[];
  slots: string[];
}

function uniqueOrdered(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function parseMentorAvailability(
  availability?: Record<string, unknown> | string[] | null,
  availableSlots?: string[] | null,
): ParsedMentorAvailability {
  const explicitSlots = Array.isArray(availableSlots)
    ? uniqueOrdered(availableSlots.map((s) => normalizeSlotLabel(String(s))))
    : [];

  let rawDays: string[] = [];
  let rawTimes: string[] = [];
  let dictSlots: string[] = [];

  if (Array.isArray(availability)) {
    dictSlots = uniqueOrdered(availability.map((s) => normalizeSlotLabel(String(s))));
  } else if (availability && typeof availability === 'object') {
    const availObj = availability as Record<string, unknown>;
    if (Array.isArray(availObj.slots)) {
      dictSlots = uniqueOrdered(availObj.slots.map((s) => normalizeSlotLabel(String(s))));
    }
    if (Array.isArray(availObj.days)) {
      rawDays = uniqueOrdered(availObj.days.map((d) => normalizeDayLabel(String(d))));
    }
    if (Array.isArray(availObj.time_slots)) {
      rawTimes = uniqueOrdered(availObj.time_slots.map((t) => String(t).trim()));
    }
    if (dictSlots.length === 0 && rawDays.length === 0 && rawTimes.length === 0) {
      for (const [key, val] of Object.entries(availObj)) {
        if (key === 'slots' || key === 'days' || key === 'time_slots') continue;
        const day = normalizeDayLabel(key);
        if (Array.isArray(val)) {
          for (const t of val) {
            dictSlots.push(`${day} ${String(t).trim()}`.trim());
          }
        } else if (typeof val === 'string' && val.trim()) {
          dictSlots.push(`${day} ${val.trim()}`.trim());
        }
      }
      dictSlots = uniqueOrdered(dictSlots);
    }
  }

  let slots = explicitSlots.length > 0 ? explicitSlots : dictSlots;
  if (slots.length === 0 && rawDays.length > 0 && rawTimes.length > 0) {
    slots = uniqueOrdered(
      rawDays.flatMap((d) => rawTimes.map((t) => `${d} ${t}`)),
    );
  }

  const derivedDays: string[] = [];
  const derivedTimes: string[] = [];
  for (const slot of slots) {
    const idx = slot.indexOf(' ');
    if (idx > 0) {
      derivedDays.push(normalizeDayLabel(slot.slice(0, idx)));
      derivedTimes.push(slot.slice(idx + 1).trim());
    }
  }

  return {
    days: rawDays.length > 0 ? rawDays : uniqueOrdered(derivedDays),
    timeSlots: rawTimes.length > 0 ? rawTimes : uniqueOrdered(derivedTimes),
    slots,
  };
}

export function buildAvailabilityPayload(
  days: string[],
  timeSlots: string[],
  slots: string[],
): { days: string[]; time_slots: string[]; slots: string[] } {
  const cleanSlots = uniqueOrdered(slots.map(normalizeSlotLabel));
  const derivedDays = cleanSlots
    .map((s) => {
      const idx = s.indexOf(' ');
      return idx > 0 ? normalizeDayLabel(s.slice(0, idx)) : '';
    })
    .filter(Boolean);
  const derivedTimes = cleanSlots
    .map((s) => {
      const idx = s.indexOf(' ');
      return idx > 0 ? s.slice(idx + 1).trim() : '';
    })
    .filter(Boolean);

  return {
    days: uniqueOrdered(derivedDays.length > 0 ? derivedDays : days.map(normalizeDayLabel)),
    time_slots: uniqueOrdered(derivedTimes.length > 0 ? derivedTimes : timeSlots),
    slots: cleanSlots,
  };
}
