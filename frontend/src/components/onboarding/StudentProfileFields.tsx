import { useId, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import {
  STUDENT_DEGREE_PROGRAMS,
  getDegreeDomainConfig,
} from '@/utils/studentPrograms';

const CUSTOM_MAX_LENGTH = 40;

/** Presets plus any selected values that are not presets (custom or saved earlier). */
function withCustom(presets: readonly string[], selected: string[]): string[] {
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
function CustomChipInput({ label, placeholder, options, selected, onSelect }: CustomChipInputProps) {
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

interface Props {
  studentDegree: string;
  onDegreeChange: (value: string) => void;
  studentInterests: string[];
  toggleInterest: (item: string) => void;
  studentNeeds: string[];
  toggleNeed: (item: string) => void;
  studentGoal: string;
  setStudentGoal: (value: string) => void;
}

export default function StudentProfileFields({
  studentDegree,
  onDegreeChange,
  studentInterests,
  toggleInterest,
  studentNeeds,
  toggleNeed,
  studentGoal,
  setStudentGoal,
}: Props) {
  const degreeId = useId();
  const domainsGroupId = useId();
  const needsGroupId = useId();
  const goalId = useId();

  const degreeConfig = getDegreeDomainConfig(studentDegree);
  const domainOptions = withCustom(degreeConfig.domains, studentInterests);
  const needOptions = withCustom(degreeConfig.mentorshipNeeds, studentNeeds);
  const degreeOptions = (STUDENT_DEGREE_PROGRAMS as readonly string[]).includes(studentDegree)
    ? STUDENT_DEGREE_PROGRAMS
    : [studentDegree, ...STUDENT_DEGREE_PROGRAMS];

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={degreeId} className="label hazy-label text-xs mb-0">
          Degree Track <span aria-hidden="true">*</span>
        </label>
        <select
          id={degreeId}
          name="program"
          value={studentDegree}
          onChange={(e) => onDegreeChange(e.target.value)}
          className="input min-h-[42px] text-sm py-2"
        >
          {degreeOptions.map((program) => (
            <option key={program} value={program}>
              {program}
            </option>
          ))}
        </select>
      </div>

      <div
        role="group"
        aria-labelledby={domainsGroupId}
        className="space-y-2.5 pt-4 border-t border-black/10 dark:border-white/10"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={domainsGroupId} className="label hazy-label text-xs mb-0">
            Domains &amp; Specialities <span aria-hidden="true">*</span>
          </p>
          <span className="text-xs font-mono hazy-subtitle">
            {studentInterests.length} selected
          </span>
        </div>

        <p className="text-xs hazy-subtitle">{degreeConfig.helperLabel}</p>

        <div className="flex flex-wrap gap-2">
          {domainOptions.map((tag) => {
            const selected = studentInterests.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleInterest(tag)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  selected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'hazy-control text-black/80 dark:text-white/80'
                }`}
              >
                {selected && <Check size={12} aria-hidden="true" />}
                <span>{tag}</span>
              </button>
            );
          })}
        </div>
        <CustomChipInput
          label="Add your own domain or speciality"
          placeholder="Add your own, e.g. Computer Vision"
          options={domainOptions}
          selected={studentInterests}
          onSelect={toggleInterest}
        />
      </div>

      <div
        role="group"
        aria-labelledby={needsGroupId}
        className="space-y-2.5 pt-4 border-t border-black/10 dark:border-white/10"
      >
        <p id={needsGroupId} className="label hazy-label text-xs mb-0">
          Mentorship Preferences
        </p>
        <div className="flex flex-wrap gap-2">
          {needOptions.map((item) => {
            const selected = studentNeeds.includes(item);
            return (
              <button
                key={item}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleNeed(item)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                  selected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'hazy-control text-black/80 dark:text-white/80'
                }`}
              >
                {selected && <Check size={12} aria-hidden="true" />}
                <span>{item}</span>
              </button>
            );
          })}
        </div>
        <CustomChipInput
          label="Add your own mentorship preference"
          placeholder="Add your own, e.g. Research guidance"
          options={needOptions}
          selected={studentNeeds}
          onSelect={toggleNeed}
        />
      </div>

      <div className="space-y-1.5 pt-4 border-t border-black/10 dark:border-white/10">
        <label htmlFor={goalId} className="label hazy-label text-xs mb-0">
          Primary Goal <span aria-hidden="true">*</span>
        </label>
        <textarea
          id={goalId}
          name="mentoring_goal"
          rows={2}
          required
          value={studentGoal}
          onChange={(e) => setStudentGoal(e.target.value)}
          className="input text-xs resize-none py-2.5"
          placeholder={degreeConfig.goalPlaceholder}
        />
      </div>
    </div>
  );
}
