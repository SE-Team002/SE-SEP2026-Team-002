import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X, Search, Bell, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { sharedSkillCount, useStudentProfile } from '@/mock/studentProfile';
import { topMentorMatches } from '@/utils/mentorMatch';
import { studentsApi } from '@/api/students';
import {
  discoveryMentors as mockDiscoveryMentors,
  submitMentorshipRequest,
  useFlowRequests,
  useNotifyMentorIds,
  toggleMentorNotify,
  type DiscoveryMentor,
} from '@/mock/mentorshipFlow';
import { cn } from '@/utils/cn';

export default function MentorDiscovery() {
  const { user } = useAuth();
  const profile = useStudentProfile();
  const mockRequests = useFlowRequests();
  const notifyIds = useNotifyMentorIds();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mentorsList, setMentorsList] = useState<DiscoveryMentor[]>([]);
  const [loadingMentors, setLoadingMentors] = useState(false);
  const [realRequests, setRealRequests] = useState<any[]>([]);

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [activeMentor, setActiveMentor] = useState<DiscoveryMentor | null>(null);
  const [problemStatement, setProblemStatement] = useState('');
  const [careerGoal, setCareerGoal] = useState(profile.careerGoal);
  const [goalDraft, setGoalDraft] = useState(profile.careerGoal);
  const [goalTouched, setGoalTouched] = useState(false);
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Fetch real verified mentors from the backend
  useEffect(() => {
    let mounted = true;
    setLoadingMentors(true);

    studentsApi.browseMentors()
      .then((res) => {
        if (!mounted || !res.mentors) return;
        const mapped: DiscoveryMentor[] = res.mentors.map((m: any) => ({
          id: m.id,
          name: m.name || m.display_name || 'Mentor',
          role: m.current_role || 'Mentor',
          company: m.company || 'Tech Partner',
          industry: m.industry || 'Technology',
          skills: m.skills || ['Python'],
          yearsExperience: m.years_experience || 3,
          graduationYear: m.graduation_year || 2021,
          isAvailable: m.is_available ?? m.is_open ?? ((m.available_slots || 0) > 0),
          maxMentees: m.max_mentees || 3,
          activeMenteeCount: m.active_mentee_count || 0,
          bio: m.bio || `${m.current_role || 'Alumni'} at ${m.company || 'Tech Partner'}. Available for BS mentorship.`,
        }));
        setMentorsList(mapped);
      })
      .catch((err) => {
        console.warn('Could not load mentors from backend', err);
      })
      .finally(() => {
        if (mounted) setLoadingMentors(false);
      });

    return () => { mounted = false; };
  }, []);

  // Fetch real mentorship requests
  useEffect(() => {
    studentsApi.getRequests()
      .then((reqs) => {
        if (Array.isArray(reqs) && reqs.length > 0) {
          setRealRequests(reqs);
        }
      })
      .catch(() => {});
  }, [submittedId]);

  const allSkills = useMemo(() => {
    return Array.from(new Set(mentorsList.flatMap((m) => m.skills))).sort();
  }, [mentorsList]);

  useEffect(() => {
    if (!goalTouched) setGoalDraft(profile.careerGoal);
  }, [profile.careerGoal, goalTouched]);

  const suggestions = useMemo(
    () => topMentorMatches(goalDraft, profile.skills, 3),
    [goalDraft, profile.skills],
  );
  const noStrongFit = suggestions.length > 0 && suggestions.every((match) => match.fit !== 'Strong');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return mentorsList.filter((mentor) => {
      const skillMatch = selectedSkills.length === 0 || selectedSkills.every((skill) => mentor.skills.includes(skill));
      const textMatch = !needle || [mentor.name, mentor.role, mentor.company, mentor.industry, ...mentor.skills]
        .join(' ')
        .toLowerCase()
        .includes(needle);
      return skillMatch && textMatch;
    });
  }, [mentorsList, query, selectedSkills]);

  const ranked = useMemo(() => {
    return [...filtered].sort((a, b) => sharedSkillCount(b.skills, profile.skills) - sharedSkillCount(a.skills, profile.skills));
  }, [filtered, profile.skills]);
  const bestMatchId = ranked.length > 0 && sharedSkillCount(ranked[0].skills, profile.skills) > 0 ? ranked[0].id : null;

  const myRequests = useMemo(() => {
    if (realRequests.length > 0) {
      return realRequests.map((r: any) => ({
        id: r.id,
        mentorId: r.mentor_id,
        mentorName: r.mentor_name || r.mentor?.name || 'Mentor',
        careerGoal: r.career_goal || '',
        status: r.flow_status || r.status || 'submitted',
      }));
    }
    return [];
  }, [realRequests]);

  function openRequest(mentor: DiscoveryMentor, goalOverride?: string) {
    setActiveMentor(mentor);
    setSubmittedId(null);
    setSubmitError(null);
    setProblemStatement('');
    setCareerGoal((goalOverride ?? goalDraft).trim() || profile.careerGoal);
    setExpectedOutcome('');
  }

  useEffect(() => {
    const requestId = searchParams.get('request');
    if (!requestId) return;
    const mentor = mentorsList.find((item) => item.id === requestId);
    if (mentor) openRequest(mentor);
    const next = new URLSearchParams(searchParams);
    next.delete('request');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, mentorsList]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!activeMentor) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await studentsApi.sendRequest({
        mentorId: activeMentor.id,
        problemStatement: problemStatement.trim(),
        careerGoal: careerGoal.trim(),
        expectedOutcome: expectedOutcome.trim(),
      });
      setSubmittedId(created.id || 'submitted');
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to submit request to mentor.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  function existingRequest(mentorId: string) {
    return myRequests.find((request) => request.mentorId === mentorId && request.status !== 'rejected');
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mentor Discovery</h1>
        <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
          Describe the help you want. Three alumni are ranked on this device, then you can still browse the full list.
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-bold text-base tracking-tight">Suggested for your goal</h2>
          <p className="text-[11px] text-black/40 dark:text-white/40">On this device</p>
        </div>
        <label className="block">
          <span className="label">What do you want help with?</span>
          <textarea
            value={goalDraft}
            rows={2}
            onChange={(event) => {
              setGoalTouched(true);
              setGoalDraft(event.target.value);
            }}
            className="input resize-none text-sm leading-relaxed"
            placeholder="Example: I want to become an ML engineer at a product company"
          />
        </label>
        {noStrongFit && (
          <p className="text-xs text-black/60 dark:text-white/60">
            No strong fit in this pool. Edit the goal, or request a partial match.
          </p>
        )}
        <div className="grid lg:grid-cols-3 gap-4">
          {suggestions.map((match) => {
            const sent = existingRequest(match.mentor.id);
            return (
              <article key={match.mentor.id} className="card p-5 space-y-3 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm">{match.mentor.name}</h3>
                    <p className="text-[11px] text-black/50 dark:text-white/50">{match.mentor.role} · {match.mentor.company}</p>
                  </div>
                  <span className={match.fit === 'Strong' ? 'badge-emerald text-[10px]' : match.fit === 'Partial' ? 'badge-yellow text-[10px]' : 'badge-black text-[10px]'}>
                    {match.fit}
                  </span>
                </div>
                {match.sharedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {match.sharedSkills.slice(0, 3).map((skill) => (
                      <span key={skill} className="badge-emerald px-2 py-0.5 text-[10px]">{skill}</span>
                    ))}
                  </div>
                )}
                <p className="text-sm leading-relaxed text-black/75 dark:text-white/75">{match.reason}</p>
                <button
                  type="button"
                  disabled={Boolean(sent) || !match.open}
                  onClick={() => openRequest(match.mentor, goalDraft)}
                  className="btn-primary text-xs py-2 mt-auto disabled:opacity-40"
                >
                  {sent ? 'Request sent' : !match.open ? 'Not accepting' : 'Request this mentor'}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <div className="card p-4 space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, company, or skill"
            className="input pl-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSkills([])}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold cursor-pointer',
              selectedSkills.length === 0 ? 'bg-emerald-600 text-white' : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10'
            )}
          >
            All skills
          </button>
          {allSkills.map((skill) => {
            const active = selectedSkills.includes(skill);
            return (
              <button
                key={skill}
                type="button"
                onClick={() => setSelectedSkills((prev) => (prev.includes(skill) ? prev.filter((item) => item !== skill) : [...prev, skill]))}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold cursor-pointer border',
                  active
                    ? 'bg-yellow-400 text-black border-yellow-300'
                    : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70'
                )}
              >
                {skill}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-black/40 dark:text-white/40">
          {ranked.length} mentor{ranked.length === 1 ? '' : 's'} · ranked by overlap with {profile.skills.slice(0, 3).join(', ')}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {ranked.map((mentor) => {
          const sent = existingRequest(mentor.id);
          const atCapacity = !mentor.isAvailable || mentor.activeMenteeCount >= mentor.maxMentees;
          const overlap = sharedSkillCount(mentor.skills, profile.skills);
          const isBest = mentor.id === bestMatchId;
          const watching = notifyIds.includes(mentor.id);
          return (
            <article key={mentor.id} className="card p-5 space-y-3 hover-lift flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-yellow-400 text-black flex items-center justify-center font-bold shrink-0">
                    {mentor.name.charAt(0)}
                  </div>
                  <div>
                    <h2 className="font-bold text-sm">{mentor.name}</h2>
                    <p className="text-[11px] text-black/50 dark:text-white/50">{mentor.role} · {mentor.company}</p>
                    {isBest && <span className="badge-yellow text-[10px] mt-1 inline-flex">Best match</span>}
                  </div>
                </div>
                <span className={mentor.isAvailable && !atCapacity ? 'badge-emerald text-[10px]' : 'badge-yellow text-[10px]'}>
                  {mentor.isAvailable && !atCapacity ? 'Open' : 'At capacity'}
                </span>
              </div>
              <p className="text-xs text-black/70 dark:text-white/70 leading-relaxed">{mentor.bio}</p>
              <div className="flex flex-wrap gap-1.5">
                {mentor.skills.map((skill) => {
                  const shared = profile.skills.some((item) => item.toLowerCase() === skill.toLowerCase());
                  return (
                    <span key={skill} className={`${shared ? 'badge-yellow' : 'badge-emerald'} px-2 py-0.5 text-[10px]`}>{skill}</span>
                  );
                })}
              </div>
              <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">
                {overlap} shared skill{overlap === 1 ? '' : 's'} · Class of {mentor.graduationYear} · {mentor.activeMenteeCount}/{mentor.maxMentees} mentees
              </p>
              {atCapacity ? (
                <button
                  type="button"
                  onClick={() => toggleMentorNotify(mentor.id)}
                  className={`text-xs py-2 mt-auto flex items-center justify-center gap-1.5 cursor-pointer ${watching ? 'btn-secondary' : 'btn-primary'}`}
                >
                  <Bell size={13} />
                  {watching ? 'You’ll be notified' : 'Notify me'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(sent)}
                  onClick={() => openRequest(mentor)}
                  className="btn-primary text-xs py-2 mt-auto disabled:opacity-40"
                >
                  {sent ? 'Request sent' : 'Request mentorship'}
                </button>
              )}
            </article>
          );
        })}
      </div>

      {ranked.length === 0 && (
        <div className="card p-10 text-center text-xs text-black/50 dark:text-white/50">
          No mentors match those skills. Clear a filter to see the full pool.
        </div>
      )}

      {myRequests.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-bold text-base">Your requests</h2>
          {myRequests.map((request) => (
            <div key={request.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm">{request.mentorName}</p>
                <p className="text-xs text-black/50 dark:text-white/50">{request.careerGoal}</p>
              </div>
              <span className={request.status === 'approved' ? 'badge-emerald' : request.status === 'rejected' ? 'badge-black' : 'badge-yellow'}>
                {request.status === 'admin_review' ? 'Awaiting admin' : request.status === 'pending' ? 'With mentor' : request.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-lg p-6 relative space-y-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setActiveMentor(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>
            <div>
              <h2 className="text-lg font-bold tracking-tight pr-6">Request {activeMentor.name}</h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                {activeMentor.role} at {activeMentor.company}. The mentor reviews this before administration approves the match.
              </p>
            </div>

            {submittedId ? (
              <div className="space-y-3">
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  Mentorship request submitted successfully! It is now waiting for mentor review.
                </p>
                <button type="button" onClick={() => setActiveMentor(null)} className="btn-primary w-full py-2 text-xs">
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                {submitError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
                    {submitError}
                  </div>
                )}
                <div>
                  <label className="label">Problem statement *</label>
                  <textarea
                    required
                    rows={3}
                    value={problemStatement}
                    onChange={(event) => setProblemStatement(event.target.value)}
                    className="input resize-none"
                    placeholder="What you need help with"
                  />
                </div>
                <div>
                  <label className="label">Career goal *</label>
                  <input required value={careerGoal} onChange={(event) => setCareerGoal(event.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">Expected outcome *</label>
                  <textarea
                    required
                    rows={2}
                    value={expectedOutcome}
                    onChange={(event) => setExpectedOutcome(event.target.value)}
                    className="input resize-none"
                    placeholder="What a successful mentorship looks like"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button type="submit" disabled={submitting} className="btn-primary flex-1 py-2 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50">
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    {submitting ? 'Submitting...' : 'Submit request'}
                  </button>
                  <button type="button" onClick={() => setActiveMentor(null)} className="btn-secondary py-2 text-xs">Cancel</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}