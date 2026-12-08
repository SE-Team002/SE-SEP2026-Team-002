import MentorAvailabilityPicker from '@/components/mentor/MentorAvailabilityPicker';
import DomainExpertisePicker from '@/components/mentor/DomainExpertisePicker';

interface Props {
  mentorGradYear: number;
  setMentorGradYear: (value: number) => void;
  mentorIndustry: string;
  setMentorIndustry: (value: string) => void;
  mentorRole: string;
  setMentorRole: (value: string) => void;
  mentorCompany: string;
  setMentorCompany: (value: string) => void;
  mentorDays: string[];
  mentorTimeSlots: string[];
  mentorSlots: string[];
  mentorCapacity: number;
  activeMenteeCount: number;
  pendingRequestsCount: number;
  mentorExpertise: string[];
  onScheduleChange: (schedule: { days: string[]; timeSlots: string[]; slots: string[] }) => void;
  onCapacityChange: (capacity: number) => void;
  onExpertiseChange: (domains: string[]) => void;
}

export default function MentorProfileFields({
  mentorGradYear,
  setMentorGradYear,
  mentorIndustry,
  setMentorIndustry,
  mentorRole,
  setMentorRole,
  mentorCompany,
  setMentorCompany,
  mentorDays,
  mentorTimeSlots,
  mentorSlots,
  mentorCapacity,
  activeMenteeCount,
  pendingRequestsCount,
  mentorExpertise,
  onScheduleChange,
  onCapacityChange,
  onExpertiseChange,
}: Props) {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label htmlFor="onboarding-grad-year" className="label hazy-label text-[10px]">
            Cohort
          </label>
          <select
            id="onboarding-grad-year"
            value={mentorGradYear}
            onChange={(e) => setMentorGradYear(Number(e.target.value))}
            className="input text-xs font-mono py-1.5"
          >
            {Array.from(new Set([2020, 2021, 2022, 2023, 2024, 2025, mentorGradYear]))
              .sort((a, b) => a - b)
              .map((year) => (
                <option key={year} value={year}>
                  Class {year}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label htmlFor="onboarding-industry" className="label hazy-label text-[10px]">
            Industry
          </label>
          <select
            id="onboarding-industry"
            value={mentorIndustry}
            onChange={(e) => setMentorIndustry(e.target.value)}
            className="input text-xs py-1.5"
          >
            {['Technology', 'Finance', 'Consulting', 'Research', 'Healthcare', 'Automotive'].map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="onboarding-mentor-role" className="label hazy-label text-[10px]">
            Role
          </label>
          <input
            id="onboarding-mentor-role"
            required
            value={mentorRole}
            onChange={(e) => setMentorRole(e.target.value)}
            className="input text-xs py-1.5"
            placeholder="e.g. ML Engineer"
          />
        </div>

        <div>
          <label htmlFor="onboarding-mentor-company" className="label hazy-label text-[10px]">
            Company
          </label>
          <input
            id="onboarding-mentor-company"
            required
            value={mentorCompany}
            onChange={(e) => setMentorCompany(e.target.value)}
            className="input text-xs py-1.5"
            placeholder="e.g. Google"
          />
        </div>
      </div>

      <MentorAvailabilityPicker
        compact
        days={mentorDays}
        timeSlots={mentorTimeSlots}
        slots={mentorSlots}
        maxMentees={mentorCapacity}
        activeMenteeCount={activeMenteeCount}
        pendingRequestsCount={pendingRequestsCount}
        onScheduleChange={onScheduleChange}
        onMaxMenteesChange={onCapacityChange}
      />

      <DomainExpertisePicker
        compact
        label="Domains of Expertise *"
        helperText=""
        selectedDomains={mentorExpertise}
        onChange={onExpertiseChange}
      />
    </>
  );
}
