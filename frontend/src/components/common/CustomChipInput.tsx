import { useId, useState } from 'react';
import { Plus } from 'lucide-react';

const CUSTOM_MAX_LENGTH = 40;

/** Presets plus any selected values that are not presets (custom or saved earlier). */
export function withCustom(presets: readonly string[], selected: string[]): string[] {
  return [...presets, ...selected.filter((item) => !presets.includes(item))];
}

interface CustomChipInputProps {
  label: string;
  placeholder: string;
  options: string[];
  selected: string[];
  onSelect: (item: string) => void;
}

/** Lets students add their own chip; reuses an existing option if the text matches one. */
export default function CustomChipInput({ label, placeholder, options, selected, onSelect }: CustomChipInputProps) {
  const inputId = useId();
  const [value, setValue] = useState('');

  function add() {
    // Commas would split the value when the list is saved as text.
    const clean = value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CUSTOM_MAX_LENGTH);
    if (!clean) return;
    const existing = options.find((item) => item.toLowerCase() === clean.toLowerCase());
    const item = existing ?? clean;
    if (!selected.includes(item)) onSelect(item);
    setValue('');
  }

  return (
    <div className="flex gap-2">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        value={value}
        maxLength={CUSTOM_MAX_LENGTH}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        placeholder={placeholder}
        className="input min-h-[38px] text-xs py-1.5 flex-1"
      />
      <button
        type="button"
        onClick={add}
        disabled={!value.trim()}
        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border hazy-control text-black/80 dark:text-white/80 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        <Plus size={12} aria-hidden="true" />
        Add
      </button>
    </div>
  );
}
