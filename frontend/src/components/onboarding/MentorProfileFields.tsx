import MentorExpertisePicker from '@/components/onboarding/MentorExpertisePicker';

interface Props {
  fullName: string;
  setFullName: (value: string) => void;
  mentorGradYear: number;
  setMentorGradYear: (value: number) => void;
  mentorIndustry: string;
  setMentorIndustry: (value: string) => void;
  mentorRole: string;
  setMentorRole: (value: string) => void;
  mentorCompany: string;
  setMentorCompany: (value: string) => void;
  mentorExpertise: string[];
  onExpertiseChange: (domains: string[]) => void;
}

const COHORT_YEARS = [2020, 2021, 2022, 2023, 2024, 2025];
const INDUSTRIES = ['Technology', 'Finance', 'Consulting', 'Research', 'Healthcare', 'Automotive'];

export default function MentorProfileFields({
  fullName,
  setFullName,
  mentorGradYear,
  setMentorGradYear,
  mentorIndustry,
  setMentorIndustry,
  mentorRole,
  setMentorRole,
  mentorCompany,
  setMentorCompany,
  mentorExpertise,
  onExpertiseChange,
}: Props) {
  const cohortOptions = Array.from(new Set([...COHORT_YEARS, mentorGradYear])).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1 sm:col-span-2">
          <label htmlFor="onboarding-mentor-name" className="label hazy-label text-xs mb-0">
            Full Name <span aria-hidden="true">*</span>
          </label>
          <input
            id="onboarding-mentor-name"
            name="display_name"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="input min-h-[42px] text-sm py-2"
            placeholder="Your full name"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="onboarding-grad-year" className="label hazy-label text-xs mb-0">
            Cohort
          </label>
          <select
            id="onboarding-grad-year"
            name="graduation_year"
            value={mentorGradYear}
            onChange={(e) => setMentorGradYear(Number(e.target.value))}
            className="input min-h-[42px] text-sm font-mono py-2"
          >
            {cohortOptions.map((year) => (
              <option key={year} value={year}>
                Class {year}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="onboarding-industry" className="label hazy-label text-xs mb-0">
            Industry
          </label>
          <select
            id="onboarding-industry"
            name="industry"
            value={mentorIndustry}
            onChange={(e) => setMentorIndustry(e.target.value)}
            className="input min-h-[42px] text-sm py-2"
          >
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="onboarding-mentor-role" className="label hazy-label text-xs mb-0">
            Current Role <span aria-hidden="true">*</span>
          </label>
          <input
            id="onboarding-mentor-role"
            name="current_role"
            required
            value={mentorRole}
            onChange={(e) => setMentorRole(e.target.value)}
            className="input min-h-[42px] text-sm py-2"
            placeholder="e.g. ML Engineer"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="onboarding-mentor-company" className="label hazy-label text-xs mb-0">
            Company / Institution <span aria-hidden="true">*</span>
          </label>
          <input
            id="onboarding-mentor-company"
            name="company"
            required
            value={mentorCompany}
            onChange={(e) => setMentorCompany(e.target.value)}
            className="input min-h-[42px] text-sm py-2"
            placeholder="e.g. Google, IIT Delhi"
          />
        </div>
      </div>

      <div className="pt-5 border-t border-black/10 dark:border-white/10">
        <MentorExpertisePicker
          selectedDomains={mentorExpertise}
          onChange={onExpertiseChange}
        />
      </div>
    </div>
  );
}
