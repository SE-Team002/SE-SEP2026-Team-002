import { useId, useState } from 'react';
import { Check, Layers, Plus } from 'lucide-react';
import { MENTOR_DOMAIN_GROUPS, QUICK_DOMAIN_SUGGESTIONS } from '@/utils/mentorDomains';

interface MentorExpertisePickerProps {
  selectedDomains: string[];
  onChange: (nextDomains: string[]) => void;
}

export default function MentorExpertisePicker({
  selectedDomains,
  onChange,
}: MentorExpertisePickerProps) {
  const groupId = useId();
  const selectId = useId();
  const customInputId = useId();
  const helpId = useId();
  const [customDomain, setCustomDomain] = useState('');
  const [selectValue, setSelectValue] = useState('');

  // Merge quick suggestions with any catalog/custom selections so each domain renders once.
  const visibleDomains = [
    ...QUICK_DOMAIN_SUGGESTIONS,
    ...selectedDomains.filter(
      (domain) => !QUICK_DOMAIN_SUGGESTIONS.some((q) => q.toLowerCase() === domain.toLowerCase()),
    ),
  ];

  function addDomains(items: string[]) {
    const next = [...selectedDomains];
    for (const raw of items) {
      const clean = raw.trim();
      if (clean && !next.some((d) => d.toLowerCase() === clean.toLowerCase())) {
        next.push(clean);
      }
    }
    onChange(next);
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
    addDomains(parts);
    setCustomDomain('');
  }

  return (
    <div role="group" aria-labelledby={groupId} aria-describedby={helpId} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={groupId} className="label hazy-label text-xs mb-0 flex items-center gap-1.5">
          <Layers size={13} className="text-emerald-500" aria-hidden="true" />
          <span>
            Domains of Expertise <span aria-hidden="true">*</span>
          </span>
        </p>

        <span className="text-xs font-mono hazy-subtitle">
          {selectedDomains.length} selected
        </span>
      </div>

      <p id={helpId} className="text-xs hazy-subtitle">
        Pick the topics you want to mentor on, or add from the catalog below.
      </p>

      <div className="flex flex-wrap gap-2">
        {visibleDomains.map((domain) => {
          const selected = selectedDomains.some((d) => d.toLowerCase() === domain.toLowerCase());
          return (
            <button
              key={domain}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleDomain(domain)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                selected
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'hazy-control text-black/80 dark:text-white/80'
              }`}
            >
              {selected && <Check size={12} aria-hidden="true" />}
              <span>{domain}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label htmlFor={selectId} className="sr-only">
            Browse full domain catalog
          </label>
          <select
            id={selectId}
            name="domain_catalog"
            value={selectValue}
            onChange={(e) => {
              const chosen = e.target.value;
              if (chosen) {
                addDomains([chosen]);
                setSelectValue('');
              }
            }}
            className="input min-h-[42px] text-xs py-2"
          >
            <option value="">Browse full catalog...</option>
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

        <div className="flex gap-2">
          <label htmlFor={customInputId} className="sr-only">
            Add custom domain expertise
          </label>
          <input
            id={customInputId}
            name="custom_domain"
            type="text"
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleCustomSubmit();
              }
            }}
            placeholder="Custom (e.g. FastAPI, Rust)"
            className="input min-h-[42px] flex-1 text-xs py-2"
          />
          <button
            type="button"
            onClick={handleCustomSubmit}
            className="btn-secondary min-h-[42px] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus size={13} aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </div>
  );
}
