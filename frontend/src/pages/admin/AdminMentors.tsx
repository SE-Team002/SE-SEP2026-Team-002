import { useState } from 'react';
import { Plus, CheckCircle2, Shield, Briefcase, Search, GraduationCap } from 'lucide-react';
import { cn } from '@/utils/cn';

export type MentorCategory = 'bs_alumni';

interface MentorRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  company: string;
  industry: string;
  category: MentorCategory;
  degreeTrack?: string;
  graduationYear?: number;
  source: 'bs_alumni_portal' | 'iitm_alumni_association';
  isVerified: boolean;
  isAvailable: boolean;
  activeMentees: number;
  maxMentees: number;
  skills: string[];
  bio: string;
}

const initialMentors: MentorRecord[] = [
  {
    id: '1',
    name: 'Rahul Verma',
    email: 'rahul.verma@alumni.iitm.ac.in',
    role: 'ML Engineer',
    company: 'Google',
    industry: 'Technology',
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2021,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 2,
    skills: ['Machine Learning', 'Python', 'TensorFlow', 'Data Engineering'],
    bio: 'IITM BS alumnus (2021). Works on production ML at Google. Active mentor supporting ML transition roadmaps.',
  },
  {
    id: '2',
    name: 'Priya Nair',
    email: 'priya.nair@alumni.iitm.ac.in',
    role: 'Product Manager',
    company: 'Swiggy',
    industry: 'Consumer Tech',
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2022,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 1,
    skills: ['Product Strategy', 'User Research', 'Analytics', 'A/B Testing'],
    bio: 'Product manager at Swiggy, guiding students on PM case studies and consumer tech product sense.',
  },
  {
    id: '3',
    name: 'Sneha Kulkarni',
    email: 'sneha.k@microsoft.com',
    role: 'SWE II',
    company: 'Microsoft',
    industry: 'Technology',
    category: 'bs_alumni',
    degreeTrack: 'BS in Electronic Systems',
    graduationYear: 2021,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 2,
    skills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
    bio: 'IIT Madras BS Electronic Systems alum. Mentors students on algorithmic problem solving and low-level systems engineering.',
  },
  {
    id: '4',
    name: 'Dr. Anand Rajan',
    email: 'anand.rajan@adobe.com',
    role: 'Staff Research Scientist',
    company: 'Adobe Research',
    industry: 'Research',
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2020,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: false,
    activeMentees: 1,
    maxMentees: 1,
    skills: ['Computer Vision', 'Deep Learning', 'Research Publications', 'PyTorch'],
    bio: 'BS graduate from IIT Madras. Guides students on academic research pathways and publications.',
  },
  {
    id: '5',
    name: 'Vikram Patel',
    email: 'vikram.patel@tcs.com',
    role: 'Lead Architect',
    company: 'TCS Innovation Labs',
    industry: 'Technology',
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2022,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: true,
    activeMentees: 0,
    maxMentees: 3,
    skills: ['Enterprise Architecture', 'Cloud Solutions', 'FastAPI'],
    bio: 'IIT Madras BS alum guiding final year degree students on enterprise cloud solutions and architecture.',
  },
];

export default function AdminMentors() {
  const [mentorsList, setMentorsList] = useState<MentorRecord[]>(initialMentors);
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newMentor, setNewMentor] = useState({
    name: '',
    email: '',
    role: '',
    company: '',
    industry: 'Technology',
    category: 'bs_alumni' as MentorCategory,
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: '2022',
    skills: '',
    bio: '',
    maxMentees: 1,
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setNewMentor((prev) => ({ ...prev, [name]: value }));
  }

  function handleAddMentor(e: React.FormEvent) {
    e.preventDefault();
    if (!newMentor.name || !newMentor.email) return;

    const record: MentorRecord = {
      id: String(Date.now()),
      name: newMentor.name,
      email: newMentor.email,
      role: newMentor.role || 'Alumni Mentor',
      company: newMentor.company || 'Industry Partner',
      industry: newMentor.industry,
      category: 'bs_alumni',
      degreeTrack: newMentor.degreeTrack,
      graduationYear: Number(newMentor.graduationYear) || 2022,
      source: 'bs_alumni_portal',
      isVerified: true,
      isAvailable: true,
      activeMentees: 0,
      maxMentees: Number(newMentor.maxMentees) || 1,
      skills: newMentor.skills ? newMentor.skills.split(',').map((s) => s.trim()) : ['Mentorship'],
      bio: newMentor.bio || 'BS Alumnus from IIT Madras dedicated to voluntary mentoring.',
    };

    setMentorsList((prev) => [record, ...prev]);
    setShowAddForm(false);
    setNewMentor({
      name: '',
      email: '',
      role: '',
      company: '',
      industry: 'Technology',
      category: 'bs_alumni',
      degreeTrack: 'BS in Data Science & Applications',
      graduationYear: '2022',
      skills: '',
      bio: '',
      maxMentees: 1,
    });
  }

  function handleVerify(id: string) {
    setMentorsList((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isVerified: true } : m))
    );
  }

  const filtered = mentorsList.filter((m) => {
    return (
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.company.toLowerCase().includes(search.toLowerCase()) ||
      m.role.toLowerCase().includes(search.toLowerCase()) ||
      m.skills.some((s) => s.toLowerCase().includes(search.toLowerCase()))
    );
  });

  const availableCount = mentorsList.filter((m) => m.isAvailable).length;
  const verifiedCount = mentorsList.filter((m) => m.isVerified).length;
  const activeCount = mentorsList.filter((m) => m.activeMentees > 0).length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Mentor Directory</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            {mentorsList.length} registered BS Alumni mentors ({availableCount} available for blind allotment)
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-primary text-xs px-5 py-2.5 flex items-center gap-2 shrink-0 self-start sm:self-auto shadow-xs cursor-pointer"
        >
          <Plus size={16} /> Onboard BS Alum
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <GraduationCap size={16} /> Total Mentors
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{mentorsList.length}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">IITM BS Alumni</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <CheckCircle2 size={16} /> Available
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{availableCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Capacity open</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-yellow-500 dark:text-yellow-400 text-xs font-bold">
            <Briefcase size={16} className="text-yellow-500 dark:text-yellow-400" /> Active Pairs
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{activeCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Currently mentoring</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <Shield size={16} /> Verified
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{verifiedCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Alumni credentials verified</p>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddMentor}
          className="card p-6 animate-in fade-in space-y-4"
        >
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Onboard & Register BS Alumni Mentor</h2>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              Add verified IIT Madras BS degree graduates to the voluntary mentor pool.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Full Name</label>
              <input
                name="name"
                required
                value={newMentor.name}
                onChange={handleChange}
                className="input"
                placeholder="e.g. Rahul Sharma"
              />
            </div>
            <div>
              <label className="label">Official Alumni Email</label>
              <input
                name="email"
                type="email"
                required
                value={newMentor.email}
                onChange={handleChange}
                className="input"
                placeholder="e.g. rahul@alumni.iitm.ac.in"
              />
            </div>

            <div>
              <label className="label">Degree Track</label>
              <select
                name="degreeTrack"
                value={newMentor.degreeTrack}
                onChange={handleChange}
                className="input"
              >
                <option value="BS in Data Science & Applications">BS in Data Science & Applications</option>
                <option value="BS in Electronic Systems">BS in Electronic Systems</option>
              </select>
            </div>

            <div>
              <label className="label">Graduation Year</label>
              <input
                name="graduationYear"
                type="number"
                value={newMentor.graduationYear}
                onChange={handleChange}
                className="input font-mono"
                placeholder="2022"
              />
            </div>

            <div>
              <label className="label">Current Professional Role</label>
              <input
                name="role"
                value={newMentor.role}
                onChange={handleChange}
                className="input"
                placeholder="e.g. ML Engineer"
              />
            </div>

            <div>
              <label className="label">Company / Organization</label>
              <input
                name="company"
                value={newMentor.company}
                onChange={handleChange}
                className="input"
                placeholder="e.g. Google, Microsoft, Startup"
              />
            </div>

            <div>
              <label className="label">Mentee Capacity (How many students at once?)</label>
              <select
                name="maxMentees"
                value={newMentor.maxMentees}
                onChange={handleChange}
                className="input font-mono"
              >
                <option value={1}>1 Mentee (Recommended)</option>
                <option value={2}>2 Mentees</option>
                <option value={3}>3 Mentees</option>
              </select>
            </div>

            <div>
              <label className="label">Skills & Expertise (comma-separated)</label>
              <input
                name="skills"
                value={newMentor.skills}
                onChange={handleChange}
                className="input"
                placeholder="Python, ML, System Design, FastAPI"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label">Bio & Mentoring Focus</label>
              <textarea
                name="bio"
                rows={2}
                value={newMentor.bio}
                onChange={handleChange}
                className="input resize-none"
                placeholder="Brief summary of professional journey and topics you enjoy mentoring on..."
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs py-2 px-4 font-bold">
              Confirm & Onboard Mentor
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="btn-secondary text-xs py-2 px-4"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentors by name, company, skill..."
            className="input pl-9 text-xs"
          />
        </div>
        <span className="badge-emerald text-xs font-mono">All Mentors are BS Alumni</span>
      </div>

      <div className="space-y-4">
        {filtered.map((mentor) => (
          <div key={mentor.id} className="card p-5 hover-lift">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white text-lg shrink-0 bg-emerald-600 shadow-[0_2px_12px_rgba(5,150,105,0.4)]">
                  {mentor.name.charAt(0)}
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-black dark:text-white text-base tracking-tight">{mentor.name}</h3>
                      {mentor.isVerified && (
                        <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                          <Shield size={10} className="text-white" /> Verified
                        </span>
                      )}

                      <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                        <GraduationCap size={11} className="text-white" /> BS Alumni ({mentor.graduationYear})
                      </span>

                      <span className="badge-black text-[10px] font-bold">
                        {mentor.isAvailable ? `Capacity Open (${mentor.activeMentees}/${mentor.maxMentees})` : `Capacity Full (${mentor.maxMentees}/${mentor.maxMentees})`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-xs text-black/50 dark:text-white/50 flex-wrap">
                      <span className="flex items-center gap-1 text-black dark:text-white font-medium">
                        <Briefcase size={12} className="text-black/40 dark:text-white/40" /> {mentor.role} at {mentor.company}
                      </span>
                      <span>•</span>
                      <span>{mentor.degreeTrack}</span>
                    </div>
                  </div>

                  <p className="text-xs text-black/70 dark:text-white/70 leading-relaxed">{mentor.bio}</p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {mentor.skills.map((s) => (
                      <span
                        key={s}
                        className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs font-semibold text-black/50 dark:text-white/50">
                  {mentor.activeMentees} / {mentor.maxMentees} active mentees
                </p>
                {!mentor.isVerified && (
                  <button
                    onClick={() => handleVerify(mentor.id)}
                    className="btn-primary text-xs py-1 px-3 mt-1.5 flex items-center gap-1"
                  >
                    <CheckCircle2 size={12} /> Verify
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="card p-8 text-center text-black/50 dark:text-white/50 text-sm">
            No mentors found matching your filters.
          </div>
        )}
      </div>
    </div>
  );
}
