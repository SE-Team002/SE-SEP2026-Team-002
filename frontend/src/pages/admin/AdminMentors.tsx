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
    skills: ['Product Strategy', 'Agile', 'User Research', 'Analytics'],
    bio: 'Transitioned from SWE to PM using BS degree learnings. Passionate about helping students break into tech PM.',
  },
  {
    id: '3',
    name: 'Arjun Mehta',
    email: 'arjun.mehta@alumni.iitm.ac.in',
    role: 'Data Scientist',
    company: 'PhonePe',
    industry: 'Fintech',
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2022,
    source: 'bs_alumni_portal',
    isVerified: true,
    isAvailable: false,
    activeMentees: 1,
    maxMentees: 1,
    skills: ['Statistics', 'SQL', 'A/B Testing', 'Python'],
    bio: 'Fintech data science specialist. Guides students on experimental testing and business analytics.',
  },
  {
    id: '4',
    name: 'Sneha Kulkarni',
    email: 'sneha.k@alumni.iitm.ac.in',
    role: 'SWE II',
    company: 'Microsoft',
    industry: 'Technology',
    category: 'btech_alumni',
    degreeTrack: 'B.Tech Computer Science (IIT Madras)',
    graduationYear: 2020,
    source: 'iitm_alumni_association',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 2,
    skills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
    bio: 'IIT Madras B.Tech alumna. Mentors students on DSA problem solving and distributed architectures.',
  },
  {
    id: '5',
    name: 'Dr. Anand Rajan',
    email: 'anand.rajan@adobe.com',
    role: 'Staff Research Scientist',
    company: 'Adobe Research',
    industry: 'Technology',
    category: 'ms_alumni',
    degreeTrack: 'MS by Research (IIT Madras)',
    graduationYear: 2018,
    source: 'iitm_alumni_association',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 2,
    skills: ['Computer Vision', 'Deep Learning', 'PyTorch', 'Research Publications'],
    bio: 'IITM MS alumnus focusing on generative visual computing. Guides students interested in R&D and research publications.',
  },
  {
    id: '6',
    name: 'Vikram Seth',
    email: 'vikram.seth@tcs.com',
    role: 'VP & Technical Lead',
    company: 'TCS Innovation Labs',
    industry: 'Technology',
    category: 'iic_csr_sponsor',
    csrPartnerOrg: 'TCS Foundation & IIC CSR',
    source: 'csr_partner',
    isVerified: true,
    isAvailable: true,
    activeMentees: 1,
    maxMentees: 2,
    skills: ['Cloud Architecture', 'Enterprise Solutions', 'DevOps'],
    bio: 'Industry leader volunteering through corporate CSR partnership with IIC for the IITM BS Degree.',
  },
];

const categoryFilters = [
  { id: 'all', label: 'All Mentors' },
  { id: 'bs_alumni', label: 'BS Degree Alumni (Majority)' },
  { id: 'btech_alumni', label: 'IITM B.Tech Alumni' },
  { id: 'ms_alumni', label: 'IITM MS / Research' },
  { id: 'iic_csr_sponsor', label: 'IIC / CSR Sponsors' },
];

export default function AdminMentors() {
  const [mentorsList, setMentorsList] = useState<MentorRecord[]>(initialMentors);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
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
    if (!newMentor.name || !newMentor.email) return;

    const created: MentorRecord = {
      id: Date.now().toString(),
      name: newMentor.name,
      email: newMentor.email,
      role: newMentor.role || 'Senior Professional',
      company: newMentor.company || 'Tech Partner',
      industry: newMentor.industry,
      category: newMentor.category,
      degreeTrack: newMentor.category === 'iic_csr_sponsor' ? undefined : newMentor.degreeTrack,
      graduationYear: newMentor.category === 'iic_csr_sponsor' ? undefined : Number(newMentor.graduationYear),
      csrPartnerOrg: newMentor.category === 'iic_csr_sponsor' ? newMentor.csrPartnerOrg : undefined,
      source: newMentor.category === 'iic_csr_sponsor' ? 'csr_partner' : 'bs_alumni_portal',
      isVerified: true,
      isAvailable: true,
      activeMentees: 0,
      maxMentees: 1,
      skills: newMentor.skills.split(',').map((s) => s.trim()).filter(Boolean),
      bio: newMentor.bio || 'Voluntary mentor dedicated to guiding IITM BS degree students.',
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
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-black">Mentor Directory</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            {mentorsList.length} registered mentors ({mentorsList.filter((m) => m.isAvailable).length} available for allotment)
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-primary text-sm px-5 py-2.5 flex items-center gap-2 shrink-0 self-start sm:self-auto"
        >
          <Plus size={16} /> Onboard Mentor
        </button>
      </div>

      {/* Pool Breakdown Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card p-3.5 bg-white border border-zinc-200">
          <div className="flex items-center gap-2 text-black text-xs font-bold">
            <GraduationCap size={16} /> BS Alumni Pool
          </div>
          <p className="text-xl font-extrabold text-black mt-1">{bsAlumniCount}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">Primary Pool (~75% target)</p>
        </div>

        <div className="card p-3.5 bg-white border border-zinc-200">
          <div className="flex items-center gap-2 text-black text-xs font-bold">
            <GraduationCap size={16} /> IITM B.Tech
          </div>
          <p className="text-xl font-extrabold text-black mt-1">{btechCount}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">Core Systems / SWE</p>
        </div>

        <div className="card p-3.5 bg-white border border-zinc-200">
          <div className="flex items-center gap-2 text-black text-xs font-bold">
            <Award size={16} /> IITM MS / Research
          </div>
          <p className="text-xl font-extrabold text-black mt-1">{msCount}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">R&D / Higher Studies</p>
        </div>

        <div className="card p-3.5 bg-white border border-zinc-200">
          <div className="flex items-center gap-2 text-black text-xs font-bold">
            <Building2 size={16} /> IIC / CSR Sponsors
          </div>
          <p className="text-xl font-extrabold text-black mt-1">{csrCount}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-medium">Corporate CSR Partners</p>
        </div>
      </div>

      {/* Onboard Mentor Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddMentor}
          className="card p-6 bg-zinc-50 border border-zinc-300"
        >
          <h2 className="font-bold text-black text-base mb-1">Onboard & Register Mentor</h2>
          <p className="text-xs text-zinc-600 mb-4">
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
                    className="input"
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
            <button type="submit" className="btn-primary text-xs py-2 px-4">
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
      <div className="card p-3 overflow-x-auto bg-white border border-zinc-200">
        <div className="flex items-center gap-2 min-w-max">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider pl-2 pr-1">Category:</span>
          {categoryFilters.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-semibold transition flex items-center gap-1.5',
                selectedCategory === cat.id
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
              )}
            >
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div className="card p-4 bg-white border border-zinc-200">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentors by name, role, company, or technical skill…"
            className="input pl-10 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Mentor Cards */}
      <div className="space-y-4">
        {filtered.map((mentor) => {
          return (
            <div key={mentor.id} className="card p-5 hover-lift bg-white border border-zinc-200">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-white text-lg shrink-0 bg-black shadow-sm">
                  {mentor.name.charAt(0)}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-black text-base">{mentor.name}</h3>
                        {mentor.isVerified && (
                          <span className="badge bg-zinc-100 border border-zinc-300 text-black text-[10px] flex items-center gap-1 font-bold">
                            <Shield size={10} className="text-black" /> Verified
                          </span>
                        )}

                        {/* Category Badge */}
                        {mentor.category === 'bs_alumni' && (
                          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
                            <GraduationCap size={11} className="text-black" /> BS Degree Alum ({mentor.graduationYear})
                          </span>
                        )}
                        {mentor.category === 'btech_alumni' && (
                          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
                            <GraduationCap size={11} className="text-black" /> IITM B.Tech Alum ({mentor.graduationYear})
                          </span>
                        )}
                        {mentor.category === 'ms_alumni' && (
                          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
                            <Award size={11} className="text-black" /> IITM MS Research ({mentor.graduationYear})
                          </span>
                        )}
                        {mentor.category === 'iic_csr_sponsor' && (
                          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
                            <Building2 size={11} className="text-black" /> IIC CSR Sponsor Partner
                          </span>
                        )}

                        <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-zinc-100 border border-zinc-300 text-black">
                          {mentor.isAvailable ? 'Capacity Open' : 'Capacity Full (1/1)'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-600 flex-wrap">
                        <span className="flex items-center gap-1 text-black font-medium">
                          <Briefcase size={12} className="text-black" /> {mentor.role} at {mentor.company}
                        </span>
                        <span>•</span>
                        <span>{mentor.industry}</span>
                        {mentor.degreeTrack && (
                          <>
                            <span>•</span>
                            <span className="text-zinc-700 font-semibold">{mentor.degreeTrack}</span>
                          </>
                        )}
                        {mentor.csrPartnerOrg && (
                          <>
                            <span>•</span>
                            <span className="text-zinc-700 font-semibold">{mentor.csrPartnerOrg}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-zinc-600">
                        {mentor.activeMentees} / {mentor.maxMentees} active mentee allotment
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

                  <p className="text-xs text-zinc-600">{mentor.bio}</p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {mentor.skills.map((s) => (
                      <span
                        key={s}
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-800"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="card p-8 text-center text-zinc-500 text-sm bg-white border border-zinc-200">
            No mentors found matching your filters.
          </div>
        )}
      </div>
    </div>
  );
}
