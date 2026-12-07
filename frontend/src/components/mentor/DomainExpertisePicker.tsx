import { useId, useState } from 'react';
import { Layers, Plus, X } from 'lucide-react';
import { MENTOR_DOMAIN_GROUPS, QUICK_DOMAIN_SUGGESTIONS } from '@/utils/mentorDomains';

interface DomainExpertisePickerProps {
  selectedDomains: string[];
  onChange: (nextDomains: string[]) => void;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

export default function DomainExpertisePicker({
  selectedDomains,
  onChange,
  label = 'Domains of Expertise',
  helperText = 'Select from curated domains or add your own — all selected areas appear below.',
  compact = false,
}: DomainExpertisePickerProps) {
  const selectId = useId();
  const customInputId = useId();
  const [customDomain, setCustomDomain] = useState('');
  const [selectValue, setSelectValue] = useState('');

  function addDomain(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    const exists = selectedDomains.some((d) => d.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      onChange([...selectedDomains, clean]);
    }
  }

  function toggleDomain(domain: string) {
    const exists = selectedDomains.some((d) => d.toLowerCase() === domain.toLowerCase());
    if (exists) {
      onChange(selectedDomains.filter((d) => d.toLowerCase() !== domain.toLowerCase()));
    } else {
      onChange([...selectedDomains, domain]);
    }
  }

  function handleCustomSubmit() {
    const parts = customDomain
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const next = [...selectedDomains];
    for (const part of parts) {
      if (!next.some((d) => d.toLowerCase() === part.toLowerCase())) {
        next.push(part);
      }
    }
    onChange(next);
    setCustomDomain('');
  }

  return (
    <fieldset className={compact ? 'space-y-1.5' : 'space-y-3'}>
      <div className="flex items-center justify-between gap-2">
        <legend className="label hazy-label text-[10px] flex items-center gap-1.5">
          <Layers size={12} className="text-emerald-500" />
          <span>{label}</span>
        </legend>
        <span className="text-[11px] font-mono hazy-subtitle">
          {selectedDomains.length} selected
        </span>
      </div>

      {/* Selected chips (always visible without scrolling) */}
      {selectedDomains.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedDomains.map((domain) => (
            <span
              key={domain}
              className="badge-emerald px-2 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <span>{domain}</span>
              <button
                type="button"
                aria-label={`Remove ${domain}`}
                onClick={() => toggleDomain(domain)}
                className="text-white/80 hover:text-black transition-colors cursor-pointer"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Categorized selector + custom domain input side-by-side */}
      <div className="grid sm:grid-cols-2 gap-2">
        <div>
          <label htmlFor={selectId} className="sr-only">
            Select domain expertise
          </label>
          <select
            id={selectId}
            value={selectValue}
            onChange={(e) => {
              const chosen = e.target.value;
              if (chosen) {
                addDomain(chosen);
                setSelectValue('');
              }
            }}
            className="input text-xs py-1.5"
          >
            <option value="">Select domain from catalog...</option>
            {MENTOR_DOMAIN_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((opt) => {
                  const alreadyAdded = selectedDomains.some(
                    (d) => d.toLowerCase() === opt.toLowerCase(),
                  );
                  return (
                    <option key={opt} value={opt} disabled={alreadyAdded}>
                      {alreadyAdded ? `✓ ${opt}` : opt}
                    </option>
                  );
                })}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="flex gap-1.5">
          <label htmlFor={customInputId} className="sr-only">
            Add custom domain expertise
          </label>
          <input
            id={customInputId}
            type="text"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCustomSubmit();
              }
            }}
            placeholder="Custom domain (e.g. FastAPI, Rust)"
            className="input flex-1 text-xs py-1.5"
          />
          <button
            type="button"
            onClick={handleCustomSubmit}
            className="btn-secondary px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus size={13} /> Add
          </button>
        </div>
      </div>

      {/* Compact popular toggles */}
      <div className="flex flex-wrap gap-1">
        {QUICK_DOMAIN_SUGGESTIONS.map((item) => {
          const selected = selectedDomains.some((d) => d.toLowerCase() === item.toLowerCase());
          return (
            <button
              key={item}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleDomain(item)}
              className={`px-2 py-0.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                selected
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'hazy-control text-black/70 dark:text-white/70'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {helperText && (
        <p className="text-[10px] hazy-subtitle">{helperText}</p>
      )}
    </fieldset>
  );
}
