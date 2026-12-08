interface Props {
  studentDegree: string;
  setStudentDegree: (value: string) => void;
  studentInterests: string[];
  toggleInterest: (item: string) => void;
  studentNeeds: string[];
  toggleNeed: (item: string) => void;
  studentGoal: string;
  setStudentGoal: (value: string) => void;
}

export default function StudentProfileFields({
  studentDegree,
  setStudentDegree,
  studentInterests,
  toggleInterest,
  studentNeeds,
  toggleNeed,
  studentGoal,
  setStudentGoal,
}: Props) {
  return (
    <>
      <div>
        <label className="label hazy-label text-[10px]">Degree Track</label>
        <select
          value={studentDegree}
          onChange={(e) => setStudentDegree(e.target.value)}
          className="input text-xs"
        >
          <option value="BS in Data Science & Applications">BS in Data Science & Applications</option>
          <option value="BS in Electronic Systems">BS in Electronic Systems</option>
        </select>
      </div>

      <div>
        <label className="label hazy-label text-[10px]">Interests (Select 2+)</label>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {[
            'Machine Learning & AI', 'Software Engineering', 'System Design',
            'Data Engineering', 'Product Management', 'Cloud Architecture'
          ].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleInterest(tag)}
              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                studentInterests.includes(tag)
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'hazy-control text-black/70 dark:text-white/70'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label hazy-label text-[10px]">Mentorship Preferences</label>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {[
            'Resume Review', 'Mock Technical Interviews',
            'Career Transition', 'System Design Guidance'
          ].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => toggleNeed(item)}
              className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                studentNeeds.includes(item)
                  ? 'bg-yellow-400 text-black border-yellow-400 font-bold shadow-xs'
                  : 'hazy-control text-black/70 dark:text-white/70'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label hazy-label text-[10px]">Primary Goal</label>
        <textarea
          rows={2}
          required
          value={studentGoal}
          onChange={(e) => setStudentGoal(e.target.value)}
          className="input text-xs resize-none"
          placeholder="e.g. Prepare for ML engineer roles and mock interviews."
        />
      </div>
    </>
  );
}
