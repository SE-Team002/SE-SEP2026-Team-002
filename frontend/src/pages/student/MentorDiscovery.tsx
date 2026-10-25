import { useState } from 'react';
import { Search, Briefcase, CheckCircle2, Sparkles, X, ArrowRight, GraduationCap, Building2, Award } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/utils/cn';

export type MentorCategory = 'bs_alumni' | 'btech_alumni' | 'ms_alumni' | 'iic_csr_sponsor';

interface MentorItem {
  id: string;
  name: string;
  role: string;
  company: string;
  industry: string;
  skills: string[];
  yearsExp: number;
  isAvailable: boolean;
  bio: string;
  matchScore: number;
  matchReason: string;
  category: MentorCategory;
  degreeTrack?: string;
  graduationYear?: number;
  csrPartnerOrg?: string;
  isMajorityPool?: boolean;
}

const mockMentors: MentorItem[] = [
  {
    id: '1',
    name: 'Rahul Verma',
    role: 'ML Engineer',
    company: 'Google',
    industry: 'Technology',
    skills: ['Machine Learning', 'Python', 'TensorFlow', 'Data Engineering'],
    yearsExp: 5,
    isAvailable: true,
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2021,
    isMajorityPool: true,
    bio: 'IITM BS Degree alumnus (Batch 2021). Completed the foundational to degree level while working full-time. Now designing real-time recommendation engines at Google. Guides on ML transitions.',
    matchScore: 96,
    matchReason: 'Top skill overlap in Machine Learning, Python & production ML architecture',
  },
  {
    id: '2',
    name: 'Sneha Kulkarni',
    role: 'SWE II',
    company: 'Microsoft',
    industry: 'Technology',
    skills: ['DSA', 'System Design', 'C++', 'Distributed Systems'],
    yearsExp: 4,
    isAvailable: true,
    category: 'btech_alumni',
    degreeTrack: 'B.Tech in Computer Science (IIT Madras)',
    graduationYear: 2020,
    bio: 'IIT Madras B.Tech alumna (2020). Cracked top-tier SWE coding & system design rounds. Active volunteer helping BS students bridge core systems programming concepts.',
    matchScore: 91,
    matchReason: 'Direct alignment with Core Software Engineering and interview preparation',
  },
  {
    id: '3',
    name: 'Priya Nair',
    role: 'Product Manager',
    company: 'Swiggy',
    industry: 'Consumer Tech',
    skills: ['Product Strategy', 'Data Analysis', 'Agile', 'User Research'],
    yearsExp: 4,
    isAvailable: true,
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2022,
    isMajorityPool: true,
    bio: 'IITM BS Degree alumna (2022). Leveraged BS coursework to transition from software development to Product Management. Guides students on PM casing and product metrics.',
    matchScore: 84,
    matchReason: 'Ideal match for career transition into Tech Product Management',
  },
  {
    id: '4',
    name: 'Dr. Anand Rajan',
    role: 'Staff Research Scientist',
    company: 'Adobe Research',
    industry: 'Technology',
    skills: ['Computer Vision', 'Deep Learning', 'PyTorch', 'Research Publications'],
    yearsExp: 7,
    isAvailable: true,
    category: 'ms_alumni',
    degreeTrack: 'MS by Research (IIT Madras)',
    graduationYear: 2018,
    bio: 'IIT Madras MS by Research graduate (2018). Focuses on Generative AI and visual computing. Guides BS students interested in higher studies, MS/PhD applications, and R&D roles.',
    matchScore: 88,
    matchReason: 'Strong alignment with Deep Learning research and academic career pathways',
  },
  {
    id: '5',
    name: 'Vikram Seth',
    role: 'VP & Technical Lead',
    company: 'TCS Innovation Labs',
    industry: 'Technology',
    skills: ['Cloud Architecture', 'Enterprise Solutions', 'DevOps', 'Mentorship'],
    yearsExp: 12,
    isAvailable: true,
    category: 'iic_csr_sponsor',
    csrPartnerOrg: 'TCS Foundation & IIC CSR Initiative',
    bio: 'Industry leader and volunteer mentor through the IIC Corporate CSR partnership sponsoring the IITM BS Degree program. Focuses on enterprise readiness and career mentorship.',
    matchScore: 80,
    matchReason: 'Corporate CSR sponsor offering deep enterprise architectural perspective',
  },
  {
    id: '6',
    name: 'Arjun Mehta',
    role: 'Data Scientist',
    company: 'PhonePe',
    industry: 'Fintech',
    skills: ['Statistics', 'SQL', 'Python', 'A/B Testing', 'Tableau'],
    yearsExp: 3,
    isAvailable: false,
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2022,
    isMajorityPool: true,
    bio: 'IITM BS alumnus working in Fintech analytics. Passionate about using experimental design and causal inference. (Full capacity: Available via default algorithm routing).',
    matchScore: 82,
    matchReason: 'Strong overlap in statistical modeling & SQL analytics',
  },
  {
    id: '7',
    name: 'Kiran Sharma',
    role: 'Quant Analyst',
    company: 'Goldman Sachs',
    industry: 'Finance',
    skills: ['Quantitative Finance', 'Python', 'Risk Modeling', 'Statistics'],
    yearsExp: 4,
    isAvailable: true,
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science (Dual Track)',
    graduationYear: 2021,
    isMajorityPool: true,
    bio: 'IITM BS alumnus who transitioned directly into quantitative finance. Mentors students on mathematical modeling, derivatives pricing, and algorithmic trading interviews.',
    matchScore: 78,
    matchReason: 'Matches mathematical modeling and financial data science goals',
  },
];

const categoryFilters = [
  { id: 'all', label: 'All Mentors', count: mockMentors.length },
  { id: 'bs_alumni', label: 'BS Degree Alumni (Majority ~75%)', count: mockMentors.filter((m) => m.category === 'bs_alumni').length },
  { id: 'btech_alumni', label: 'IITM B.Tech Alumni', count: mockMentors.filter((m) => m.category === 'btech_alumni').length },
  { id: 'ms_alumni', label: 'IITM MS / Research', count: mockMentors.filter((m) => m.category === 'ms_alumni').length },
  { id: 'iic_csr_sponsor', label: 'IIC / CSR Sponsors', count: mockMentors.filter((m) => m.category === 'iic_csr_sponsor').length },
];

const industries = ['All', 'Technology', 'Consumer Tech', 'Fintech', 'Finance'];
const skillTags = ['Machine Learning', 'Python', 'DSA', 'System Design', 'Product Strategy', 'SQL'];

export default function MentorDiscovery() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedIndustry, setSelectedIndustry] = useState('All');
  const [selectedSkill, setSelectedSkill] = useState('');
  const [allottedMentorId, setAllottedMentorId] = useState<string | null>('1');

  // Confirmation Modal
  const [modalMentor, setModalMentor] = useState<MentorItem | null>(null);
  const [allotmentSuccess, setAllotmentSuccess] = useState(false);

  const filtered = mockMentors.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.role.toLowerCase().includes(search.toLowerCase()) ||
      m.company.toLowerCase().includes(search.toLowerCase()) ||
      m.skills.some((s) => s.toLowerCase().includes(search.toLowerCase()));
    const matchCategory = selectedCategory === 'all' || m.category === selectedCategory;
    const matchIndustry = selectedIndustry === 'All' || m.industry === selectedIndustry;
    const matchSkill = !selectedSkill || m.skills.includes(selectedSkill);
    return matchSearch && matchCategory && matchIndustry && matchSkill;
  });

  function handleInstantAllot(mentor: MentorItem) {
    setModalMentor(mentor);
  }

  function confirmAllotment() {
    if (!modalMentor) return;
    setAllottedMentorId(modalMentor.id);
    setAllotmentSuccess(true);
    setTimeout(() => {
      setModalMentor(null);
      setAllotmentSuccess(false);
      navigate('/student/mentorship');
    }, 1200);
  }

  function renderCategoryBadge(mentor: MentorItem) {
    switch (mentor.category) {
      case 'bs_alumni':
        return (
          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
            <GraduationCap size={12} className="text-black" />
            IITM BS Alum ({mentor.graduationYear}) • Primary Pool
          </span>
        );
      case 'btech_alumni':
        return (
          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
            <GraduationCap size={12} className="text-black" />
            IITM B.Tech Alum ({mentor.graduationYear})
          </span>
        );
      case 'ms_alumni':
        return (
          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
            <Award size={12} className="text-black" />
            IITM MS Research ({mentor.graduationYear})
          </span>
        );
      case 'iic_csr_sponsor':
        return (
          <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1 bg-zinc-100 border border-zinc-300 text-zinc-900">
            <Building2 size={12} className="text-black" />
            IIC / CSR Partner Sponsor
          </span>
        );
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 bg-white text-black">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="badge bg-black text-white text-[10px] font-bold">Automated Skill Matching</span>
            <span className="text-xs text-zinc-500 font-semibold">• Instant Allotment Policy</span>
          </div>
          <h1 className="text-2xl font-extrabold text-black mt-1">Discover Mentors & Instant Allotment</h1>
          <p className="text-zinc-600 text-sm mt-0.5">
            Connect with recent IITM graduates and corporate sponsors who guide students based on firsthand experience.
          </p>
        </div>
      </div>

      {/* Origin Composition Note */}
      <div className="p-5 rounded-3xl bg-zinc-50 border border-zinc-200">
        <div className="flex items-start gap-3.5">
          <Sparkles size={20} className="text-black shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h3 className="font-bold text-black text-sm">Alumni-Led Mentorship Ecosystem</h3>
            <p className="text-xs text-zinc-700 leading-relaxed">
              • <strong>Majority Alumni Pool (~75%):</strong> Most mentors are graduates of the <strong>IITM Online BS Degree Program</strong>. Having navigated the coursework, projects, and career transitions themselves, they provide the most relevant peer advice.<br />
              • <strong>Specialized IITM Networks:</strong> Complemented by <strong>IIT Madras B.Tech & MS Research alumni</strong> for advanced systems & academia, plus <strong>IIC Corporate CSR Partners</strong> (e.g. TCS Foundation) offering industry-scale guidance.<br />
              • <strong>Automated Allotment:</strong> Matching is automated based on your technical goals. If top matches are full, default allotment pairs you immediately.
            </p>
          </div>
        </div>
      </div>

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
              <span className={cn(
                'text-[10px] px-1.5 py-0.2 rounded-full',
                selectedCategory === cat.id ? 'bg-zinc-800 text-white' : 'bg-zinc-200 text-zinc-700'
              )}>
                {cat.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Search & Sub-Filters */}
      <div className="card p-5 space-y-4 bg-white border border-zinc-200">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search mentors by name, role, company, or technical skill…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>

        {/* Industry Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-1">Industry:</span>
          {industries.map((ind) => (
            <button
              key={ind}
              onClick={() => setSelectedIndustry(ind)}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-semibold transition',
                selectedIndustry === ind
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
              )}
            >
              {ind}
            </button>
          ))}
        </div>

        {/* Skills Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-1">Skill:</span>
          {skillTags.map((skill) => (
            <button
              key={skill}
              onClick={() => setSelectedSkill(selectedSkill === skill ? '' : skill)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition',
                selectedSkill === skill
                  ? 'bg-black text-white font-bold shadow-sm'
                  : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
              )}
            >
              {skill}
            </button>
          ))}
        </div>
      </div>

      {/* Mentor Cards List */}
      <div className="space-y-4">
        {filtered.map((mentor) => {
          const isCurrentlyAllotted = allottedMentorId === mentor.id;
          return (
            <div key={mentor.id} className="card p-5 hover-lift bg-white border border-zinc-200">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {/* Avatar */}
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-white text-xl shrink-0 bg-black shadow-sm">
                  {mentor.name.charAt(0)}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-black text-base">{mentor.name}</h3>

                        {/* Category Badge */}
                        {renderCategoryBadge(mentor)}

                        {/* Match Score */}
                        <span className="badge bg-zinc-100 text-zinc-900 border-zinc-300 flex items-center gap-1 font-bold text-xs">
                          <Sparkles size={11} className="text-black" /> {mentor.matchScore}% Skill Match
                        </span>

                        {mentor.isAvailable ? (
                          <span className="badge bg-zinc-100 text-zinc-800 border-zinc-300 text-[10px]">
                            Accepting Mentees
                          </span>
                        ) : (
                          <span className="badge bg-zinc-100 text-zinc-500 border-zinc-200 text-[10px]">
                            Auto-Routing Active
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-600 flex-wrap">
                        <span className="flex items-center gap-1 font-medium text-black">
                          <Briefcase size={12} className="text-black" /> {mentor.role} at {mentor.company}
                        </span>
                        <span>•</span>
                        <span>{mentor.industry}</span>
                        <span>•</span>
                        <span className="text-black font-semibold">{mentor.yearsExp} Years Exp</span>
                        {mentor.degreeTrack && (
                          <>
                            <span>•</span>
                            <span className="text-zinc-600 italic">{mentor.degreeTrack}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 pt-2 sm:pt-0">
                      {isCurrentlyAllotted ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white bg-black shadow-sm">
                          <CheckCircle2 size={14} /> Currently Allotted
                        </span>
                      ) : (
                        <button
                          onClick={() => handleInstantAllot(mentor)}
                          className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                        >
                          <Sparkles size={13} /> Instant Allotment
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-zinc-600 leading-relaxed">{mentor.bio}</p>

                  <p className="text-[11px] text-zinc-700 font-medium flex items-center gap-1">
                    <Sparkles size={11} className="text-black" /> <strong>Recommendation Basis:</strong> {mentor.matchReason}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {mentor.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-zinc-100 border border-zinc-200 text-zinc-800"
                      >
                        {skill}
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
            No mentors found matching your filters. Try selecting "All Mentors" or clearing the skill tag.
          </div>
        )}
      </div>

      {/* Confirmation & Instant Allotment Modal */}
      {modalMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="card w-full max-w-lg p-6 shadow-xl relative space-y-4 bg-white border border-zinc-300">
            <button
              onClick={() => setModalMentor(null)}
              className="absolute right-4 top-4 text-zinc-400 hover:text-black"
            >
              <X size={20} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="badge bg-black text-white text-[10px] font-bold">Instant Allotment</span>
                <span className="text-xs text-zinc-500 font-semibold">• Direct Connection</span>
              </div>
              <h2 className="text-lg font-bold text-black mt-1">
                Confirm Allotment with {modalMentor.name}
              </h2>
              <p className="text-xs text-zinc-600">
                {modalMentor.role} at {modalMentor.company} • {modalMentor.matchScore}% Skill Overlap
              </p>
            </div>

            <div className="p-4 rounded-2xl space-y-2 text-xs bg-zinc-50 border border-zinc-200">
              <p className="text-zinc-800">
                <strong>System Policy:</strong> The platform will immediately assign {modalMentor.name} as your 1:1 mentor.
              </p>
              <p className="text-zinc-600">
                Your direct private communication thread and meeting tracker will be instantiated without waiting for admin review.
              </p>
            </div>

            {allotmentSuccess ? (
              <div className="p-3 rounded-2xl bg-zinc-100 border border-zinc-300 text-black text-center text-xs font-bold flex items-center justify-center gap-2">
                <CheckCircle2 size={16} /> Allotment Confirmed! Redirecting to Mentorship Portal…
              </div>
            ) : (
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={confirmAllotment}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2"
                >
                  Confirm & Start Mentorship <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setModalMentor(null)}
                  className="btn-secondary py-2.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
