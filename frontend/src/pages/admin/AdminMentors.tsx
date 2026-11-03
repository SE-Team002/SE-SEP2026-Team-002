import { useState } from 'react';
import { Plus, CheckCircle2, Shield, Briefcase, Search, GraduationCap, Award, Building2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export type MentorCategory = 'bs_alumni' | 'btech_alumni' | 'ms_alumni' | 'iic_csr_sponsor';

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
  csrPartnerOrg?: string;
  source: 'bs_alumni_portal' | 'iitm_alumni_association' | 'csr_partner' | 'iic';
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
    maxMentees: 1,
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
    category: 'btech_alumni',
    degreeTrack: 'B.Tech Computer Science & Engineering',
    graduationYear: 2020,
    source: 'iitm_alumni_association',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 1,
    skills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
    bio: 'IIT Madras B.Tech alum. Mentors students on algorithmic problem solving and low-level systems engineering.',
  },
  {
    id: '4',
    name: 'Dr. Anand Rajan',
    email: 'anand.rajan@adobe.com',
    role: 'Staff Research Scientist',
    company: 'Adobe Research',
    industry: 'Research',
    category: 'ms_alumni',
    degreeTrack: 'MS by Research (CSE, IIT Madras)',
    graduationYear: 2018,
    source: 'iitm_alumni_association',
    isVerified: true,
    isAvailable: false,
    activeMentees: 1,
    maxMentees: 1,
    skills: ['Computer Vision', 'Deep Learning', 'Research Publications', 'PyTorch'],
    bio: 'MS by Research graduate from IIT Madras. Guides students on academic research pathways and publications.',
  },
  {
    id: '5',
    name: 'Vikram Patel',
    email: 'vikram.patel@tcsfoundation.org',
    role: 'Director of Technology',
    company: 'TCS Foundation',
    industry: 'Consulting',
    category: 'iic_csr_sponsor',
    csrPartnerOrg: 'TCS Foundation CSR Initiative',
    source: 'csr_partner',
    isVerified: true,
    isAvailable: true,
    activeMentees: 0,
    maxMentees: 1,
    skills: ['Enterprise Architecture', 'Cloud Solutions', 'IT Leadership'],
    bio: 'Corporate mentor representing TCS Foundation scholarship program. Guides students on enterprise careers.',
  },
];

const categoryFilters: { id: 'all' | MentorCategory; label: string }[] = [
  { id: 'all', label: 'All Categories' },
  { id: 'bs_alumni', label: 'BS Alumni (~75%)' },
  { id: 'btech_alumni', label: 'IITM B.Tech (~15%)' },
  { id: 'ms_alumni', label: 'MS / Research (~7%)' },
  { id: 'iic_csr_sponsor', label: 'CSR Sponsors (~5%)' },
];

export default function AdminMentors() {
  const [mentorsList, setMentorsList] = useState<MentorRecord[]>(initialMentors);
  const [selectedCategory, setSelectedCategory] = useState<'all' | MentorCategory>('all');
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
    csrPartnerOrg: '',
    skills: '',
    bio: '',
  });

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setNewMentor({ ...newMentor, [e.target.name]: e.target.value });
  }

  function handleAddMentor(e: React.FormEvent) {
    e.preventDefault();
    const created: MentorRecord = {
      id: Date.now().toString(),
      name: newMentor.name,
      email: newMentor.email,
      role: newMentor.role,
      company: newMentor.company,
      industry: newMentor.industry,
      category: newMentor.category,
      degreeTrack: newMentor.category === 'iic_csr_sponsor' ? undefined : newMentor.degreeTrack,
      graduationYear: newMentor.category === 'iic_csr_sponsor' ? undefined : parseInt(newMentor.graduationYear, 10),
      csrPartnerOrg: newMentor.category === 'iic_csr_sponsor' ? newMentor.csrPartnerOrg : undefined,
      source: newMentor.category === 'iic_csr_sponsor' ? 'csr_partner' : 'bs_alumni_portal',
      isVerified: true,
      isAvailable: true,
      activeMentees: 0,
      maxMentees: 1,
      skills: newMentor.skills.split(',').map((s) => s.trim()).filter(Boolean),
      bio: newMentor.bio,
    };
    setMentorsList([created, ...mentorsList]);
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
      csrPartnerOrg: '',
      skills: '',
      bio: '',
    });
  }

  function handleVerify(id: string) {
    setMentorsList((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isVerified: true } : m))
    );
  }

  const filtered = mentorsList.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.role.toLowerCase().includes(search.toLowerCase()) ||
      m.company.toLowerCase().includes(search.toLowerCase()) ||
      m.skills.some((s) => s.toLowerCase().includes(search.toLowerCase()));
    const matchCategory = selectedCategory === 'all' || m.category === selectedCategory;
    return matchSearch && matchCategory;
  });

  const bsAlumniCount = mentorsList.filter((m) => m.category === 'bs_alumni').length;
  const btechCount = mentorsList.filter((m) => m.category === 'btech_alumni').length;
  const msCount = mentorsList.filter((m) => m.category === 'ms_alumni').length;
  const csrCount = mentorsList.filter((m) => m.category === 'iic_csr_sponsor').length;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Mentor Directory</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            {mentorsList.length} registered mentors ({mentorsList.filter((m) => m.isAvailable).length} available for 1:1 blind allotment)
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-primary text-xs px-5 py-2.5 flex items-center gap-2 shrink-0 self-start sm:self-auto shadow-xs cursor-pointer"
        >
          <Plus size={16} /> Onboard Mentor
        </button>
      </div>

      {/* Pool Breakdown Stats (Strict 4 Colors) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <GraduationCap size={16} /> BS Alumni Pool
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{bsAlumniCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Primary Pool (~75% target)</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-yellow-500 dark:text-yellow-400 text-xs font-bold">
            <GraduationCap size={16} className="text-yellow-500 dark:text-yellow-400" /> IITM B.Tech
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{btechCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Core Systems / SWE</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-yellow-500 dark:text-yellow-400 text-xs font-bold">
            <Award size={16} className="text-yellow-500 dark:text-yellow-400" /> IITM MS / Research
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{msCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">R&D / Higher Studies</p>
        </div>

        <div className="card p-4 hover-lift">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            <Building2 size={16} /> IIC / CSR Sponsors
          </div>
          <p className="text-2xl font-bold text-black dark:text-white mt-1 font-mono tracking-tight">{csrCount}</p>
          <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5 font-medium">Corporate CSR Partners</p>
        </div>
      </div>

      {/* Onboard Mentor Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddMentor}
          className="card p-6 animate-in fade-in"
        >
          <h2 className="font-bold text-black dark:text-white text-base mb-1">Onboard & Register Mentor</h2>
          <p className="text-xs text-black/50 dark:text-white/50 mb-4">
            Select the appropriate alumni category or corporate CSR sponsor relationship.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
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
              <label className="label">Official Email</label>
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
              <label className="label">Mentor Category / Affiliation</label>
              <select
                name="category"
                value={newMentor.category}
                onChange={handleChange}
                className="input"
              >
                <option value="bs_alumni">IITM BS Degree Alumni (Primary Pool)</option>
                <option value="btech_alumni">IITM B.Tech Alumni</option>
                <option value="ms_alumni">IITM MS / Research Alumni</option>
                <option value="iic_csr_sponsor">IIC Corporate Partner / CSR Sponsor</option>
              </select>
            </div>

            {newMentor.category === 'iic_csr_sponsor' ? (
              <div>
                <label className="label">CSR Partner Organization</label>
                <input
                  name="csrPartnerOrg"
                  value={newMentor.csrPartnerOrg}
                  onChange={handleChange}
                  className="input"
                  placeholder="e.g. TCS Foundation, L&T CSR"
                />
              </div>
            ) : (
              <div>
                <label className="label">Degree Track & Graduation Year</label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    name="degreeTrack"
                    value={newMentor.degreeTrack}
                    onChange={handleChange}
                    className="input col-span-2"
                    placeholder="e.g. BS Data Science"
                  />
                  <input
                    name="graduationYear"
                    type="number"
                    value={newMentor.graduationYear}
                    onChange={handleChange}
                    className="input font-mono"
                    placeholder="2022"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label">Current Professional Role</label>
              <input
                name="role"
                value={newMentor.role}
                onChange={handleChange}
                className="input"
                placeholder="e.g. Staff Research Scientist"
              />
            </div>
            <div>
              <label className="label">Company / Organization</label>
              <input
                name="company"
                value={newMentor.company}
                onChange={handleChange}
                className="input"
                placeholder="e.g. Google, Microsoft, Adobe"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label">Technical Skills (comma-separated)</label>
              <input
                name="skills"
                value={newMentor.skills}
                onChange={handleChange}
                className="input"
                placeholder="Machine Learning, Python, DSA, System Design"
              />
            </div>
          </div>

          <div className="mb-4">
            <label className="label">Mentorship Bio & Guidance Scope</label>
            <textarea
              name="bio"
              value={newMentor.bio}
              onChange={handleChange}
              rows={3}
              className="input resize-none"
              placeholder="Brief background and career areas they are willing to mentor on..."
            />
          </div>

          <div className="flex gap-3">
            <button type="submit" className="btn-primary text-xs py-2 px-5 shadow-xs">
              Register & Auto-Verify Mentor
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

      {/* Category Tabs */}
      <div className="card p-3 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider pl-2 pr-1">Category:</span>
          {categoryFilters.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 cursor-pointer',
                selectedCategory === cat.id
                  ? 'bg-emerald-600 text-white font-bold border border-white/20 shadow-xs'
                  : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/20 dark:hover:border-white/20 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
              )}
            >
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="card p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentors by name, role, company, or technical skill…"
            className="input pl-10 text-xs"
          />
        </div>
      </div>

      {/* Mentor Cards */}
      <div className="space-y-4">
        {filtered.map((mentor) => (
          <div key={mentor.id} className="card p-5 hover-lift">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-black text-lg shrink-0 bg-yellow-400 shadow-xs">
                {mentor.name.charAt(0)}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-black dark:text-white text-base tracking-tight">{mentor.name}</h3>
                      {mentor.isVerified && (
                        <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                          <Shield size={10} className="text-white" /> Verified
                        </span>
                      )}

                      {/* Category Badges in 4 Colors */}
                      {mentor.category === 'bs_alumni' && (
                        <span className="badge-emerald text-[10px] flex items-center gap-1 font-bold">
                          <GraduationCap size={11} className="text-white" /> BS Degree Alum ({mentor.graduationYear})
                        </span>
                      )}
                      {mentor.category === 'btech_alumni' && (
                        <span className="badge-yellow text-[10px] flex items-center gap-1 font-bold">
                          <GraduationCap size={11} className="text-black" /> IITM B.Tech Alum ({mentor.graduationYear})
                        </span>
                      )}
                      {mentor.category === 'ms_alumni' && (
                        <span className="badge-yellow text-[10px] flex items-center gap-1 font-bold">
                          <Award size={11} className="text-black" /> IITM MS Research ({mentor.graduationYear})
                        </span>
                      )}
                      {mentor.category === 'iic_csr_sponsor' && (
                        <span className="badge-black text-[10px] flex items-center gap-1 font-bold">
                          <Building2 size={11} /> IIC CSR Sponsor Partner
                        </span>
                      )}

                      <span className="badge-black text-[10px] font-bold">
                        {mentor.isAvailable ? 'Capacity Open' : 'Capacity Full (1/1)'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-xs text-black/50 dark:text-white/50 flex-wrap">
                      <span className="flex items-center gap-1 text-black dark:text-white font-medium">
                        <Briefcase size={12} className="text-black/40 dark:text-white/40" /> {mentor.role} at {mentor.company}
                      </span>
                      <span>•</span>
                      <span>{mentor.industry}</span>
                      {mentor.degreeTrack && (
                        <>
                          <span>•</span>
                          <span className="text-black dark:text-white font-medium">{mentor.degreeTrack}</span>
                        </>
                      )}
                      {mentor.csrPartnerOrg && (
                        <>
                          <span>•</span>
                          <span className="text-black dark:text-white font-medium">{mentor.csrPartnerOrg}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-black/50 dark:text-white/50">
                      {mentor.activeMentees} / {mentor.maxMentees} active mentee (1:1 Invariant)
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
