import { useId } from 'react';
import { Check } from 'lucide-react';
import CustomChipInput, { withCustom } from '@/components/common/CustomChipInput';
import {
  STUDENT_DEGREE_PROGRAMS,
  getDegreeDomainConfig,
} from '@/utils/studentPrograms';

interface Props {
  fullName: string;
  setFullName: (value: string) => void;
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
  fullName,
  setFullName,
  studentDegree,
  onDegreeChange,
  studentInterests,
  toggleInterest,
  studentNeeds,
  toggleNeed,
  studentGoal,
  setStudentGoal,
}: Props) {
  const nameId = useId();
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
        <label htmlFor={nameId} className="label hazy-label text-xs mb-0">
          Full Name <span aria-hidden="true">*</span>
        </label>
        <input
          id={nameId}
          name="display_name"
          type="text"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="input min-h-[42px] text-sm py-2"
          placeholder="Your full name"
        />
      </div>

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
