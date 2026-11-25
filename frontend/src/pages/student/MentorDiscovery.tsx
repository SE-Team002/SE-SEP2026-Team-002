import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X, Search, Bell, Loader2, Clock, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { sharedSkillCount, useStudentProfile } from '@/mock/studentProfile';
import { topMentorMatches } from '@/utils/mentorMatch';
import { studentsApi, type MentorCandidate } from '@/api/students';
import {
  useNotifyMentorIds,
  toggleMentorNotify,
  type DiscoveryMentor,
} from '@/mock/mentorshipFlow';
import { cn } from '@/utils/cn';

interface EnrichedMentor extends DiscoveryMentor {
  matchScore?: number;
  matchPercent?: number;
  matchedSlots?: string[];
  availableSlots?: string[];
  sharedSkills?: string[];
  pendingRequestsCount?: number;
  remainingRequestSlots?: number;
  isInboxFrozen?: boolean;
  isOpen?: boolean;
}

function toEnrichedMentor(m: MentorCandidate): EnrichedMentor {
  const emptySlots = m.available_slots_count ?? Math.max((m.max_mentees || 3) - (m.active_mentee_count || 0), 0);
  const pendingCount = m.pending_requests_count ?? 0;
  const remainingSlots = m.remaining_request_slots ?? Math.max(emptySlots - pendingCount, 0);
  const isInboxFrozen = m.is_inbox_frozen ?? (emptySlots > 0 && remainingSlots === 0);
  const isOpen = m.is_open ?? Boolean((m.is_available ?? true) && remainingSlots > 0);
  return {
    id: m.id,
    name: m.name || m.display_name || 'Mentor',
    role: m.current_role || 'Mentor',
    company: m.company || 'Tech Partner',
    industry: m.industry || 'Technology',
    skills: m.skills?.length ? m.skills : ['Python'],
    yearsExperience: (m as any).years_experience || 3,
    graduationYear: m.graduation_year || 2021,
    isAvailable: m.is_available ?? isOpen,
    maxMentees: m.max_mentees || 3,
    activeMenteeCount: m.active_mentee_count || 0,
    pendingRequestsCount: pendingCount,
    remainingRequestSlots: remainingSlots,
    isInboxFrozen,
    isOpen,
    bio: m.bio || `${m.current_role || 'Alumni'} at ${m.company || 'Tech Partner'}. Available for BS mentorship.`,
    matchScore: m.match_score ?? 0,
    matchPercent: m.match_percent ?? 50,
    matchedSlots: m.matched_slots || [],
    availableSlots: Array.isArray(m.available_slots) ? m.available_slots : [],
    sharedSkills: m.shared_skills || [],
  };
}

export default function MentorDiscovery() {
  const { user } = useAuth();
  const profile = useStudentProfile();
  const notifyIds = useNotifyMentorIds();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mentorsList, setMentorsList] = useState<EnrichedMentor[]>([]);
  const [backendSuggested, setBackendSuggested] = useState<EnrichedMentor[]>([]);
  const [studentSkills, setStudentSkills] = useState<string[]>(profile.skills);
  const [loadingMentors, setLoadingMentors] = useState(false);
  const [realRequests, setRealRequests] = useState<any[]>([]);

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [activeMentor, setActiveMentor] = useState<EnrichedMentor | null>(null);
  const [problemStatement, setProblemStatement] = useState('');
  const [careerGoal, setCareerGoal] = useState(profile.careerGoal);
  const [goalDraft, setGoalDraft] = useState(profile.careerGoal);
  const [goalTouched, setGoalTouched] = useState(false);
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Fetch live mentors, multi-factor recommendations, and student profile
  useEffect(() => {
    let mounted = true;
    setLoadingMentors(true);

    Promise.all([
      studentsApi.browseMentors().catch(() => null),
      studentsApi.getSuggestedMentors(6).catch(() => null),
      studentsApi.getProfile().catch(() => null),
    ])
      .then(([browseRes, suggestedRes, profileRes]) => {
        if (!mounted) return;
        if (browseRes?.mentors) {
          setMentorsList(browseRes.mentors.map(toEnrichedMentor));
        }
        if (Array.isArray(suggestedRes)) {
          setBackendSuggested(suggestedRes.map(toEnrichedMentor));
        }
        const prof = profileRes?.profile || profileRes;
        if (prof) {
          if (Array.isArray(prof.skills) && prof.skills.length > 0) {
            setStudentSkills(prof.skills);
          }
          if (Array.isArray(prof.career_interests) && prof.career_interests.length > 0 && !goalTouched) {
            setGoalDraft(prof.career_interests.join(', '));
          }
        }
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

  const suggestions = useMemo(() => {
    if (!goalTouched && backendSuggested.length > 0) {
      return backendSuggested.slice(0, 3).map((m) => ({
        mentor: m,
        fit: (m.matchPercent || 0) >= 65 ? ('Strong' as const) : (m.matchScore || 0) > 0 ? ('Partial' as const) : ('Stretch' as const),
        sharedSkills: m.sharedSkills?.length ? m.sharedSkills : m.skills.filter((s) => studentSkills.some((sk) => sk.toLowerCase() === s.toLowerCase())),
        reason: m.matchedSlots?.length
          ? `${m.role} at ${m.company}. Matches ${m.matchedSlots.slice(0, 2).join(', ')}.`
          : `${m.role} at ${m.company}. ${m.bio}`,
        open: m.isAvailable && m.activeMenteeCount < m.maxMentees,
        matchPercent: m.matchPercent,
        matchedSlots: m.matchedSlots || [],
      }));
    }
    return topMentorMatches(goalDraft, studentSkills, 3, mentorsList).map((match) => ({
      ...match,
      matchPercent: (match.mentor as EnrichedMentor).matchPercent,
      matchedSlots: (match.mentor as EnrichedMentor).matchedSlots || [],
    }));
  }, [goalTouched, backendSuggested, goalDraft, studentSkills, mentorsList]);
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
    return [...filtered].sort((a, b) => {
      const scoreDiff = (b.matchScore || 0) - (a.matchScore || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return sharedSkillCount(b.skills, studentSkills) - sharedSkillCount(a.skills, studentSkills);
    });
  }, [filtered, studentSkills]);
  const bestMatchId = ranked.length > 0 && ((ranked[0].matchScore || 0) > 0 || sharedSkillCount(ranked[0].skills, studentSkills) > 0) ? ranked[0].id : null;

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
    const skillParam = searchParams.get('skill');
    if (!requestId && !skillParam) return;
    if (requestId) {
      const mentor = mentorsList.find((item) => item.id === requestId);
      if (mentor) openRequest(mentor);
    }
    if (skillParam) {
      const matched = allSkills.find((s) => s.toLowerCase() === skillParam.toLowerCase());
      if (matched) {
        setSelectedSkills([matched]);
      } else {
        setQuery(skillParam);
      }
    }
    const next = new URLSearchParams(searchParams);
    next.delete('request');
    next.delete('skill');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, mentorsList, allSkills]);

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
          <h2 className="font-bold text-base tracking-tight">Top Recommended Mentors</h2>
          <p className="text-[11px] text-black/40 dark:text-white/40">Ranked by Skills, Time Slots &amp; Goals</p>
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
        {loadingMentors && suggestions.length === 0 && (
          <p className="text-xs text-black/50 dark:text-white/50 flex items-center gap-2">
            <Loader2 size={14} className="animate-spin text-emerald-500" /> Loading mentor recommendations...
          </p>
        )}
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
                  <div className="flex items-center gap-1.5 shrink-0">
                    {typeof match.matchPercent === 'number' && match.matchPercent > 0 && (
                      <span className="badge-emerald text-[10px] font-bold flex items-center gap-1">
                        <Sparkles size={10} /> {match.matchPercent}%
                      </span>
                    )}
                    <span className={match.fit === 'Strong' ? 'badge-emerald text-[10px]' : match.fit === 'Partial' ? 'badge-yellow text-[10px]' : 'badge-black text-[10px]'}>
                      {match.fit}
                    </span>
                  </div>
                </div>
                {match.sharedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {match.sharedSkills.slice(0, 3).map((skill) => (
                      <span key={skill} className="badge-emerald px-2 py-0.5 text-[10px]">{skill}</span>
                    ))}
                  </div>
                )}
                {match.matchedSlots && match.matchedSlots.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-yellow-600 dark:text-yellow-300 font-semibold">
                    <Clock size={11} />
                    <span>Matches: {match.matchedSlots.slice(0, 2).join(', ')}</span>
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
          {ranked.length} mentor{ranked.length === 1 ? '' : 's'} · ranked by live skills, slots &amp; goal fit ({studentSkills.slice(0, 3).join(', ')})
        </p>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {ranked.map((mentor) => {
          const sent = existingRequest(mentor.id);
          const fullCapacity = !mentor.isAvailable || mentor.activeMenteeCount >= mentor.maxMentees;
          const inboxFrozen = Boolean(!fullCapacity && (mentor.isInboxFrozen || mentor.isOpen === false));
          const blockedFromRequest = fullCapacity || inboxFrozen;
          const overlap = sharedSkillCount(mentor.skills, studentSkills);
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
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      {isBest && <span className="badge-yellow text-[10px] inline-flex">Best match</span>}
                      {typeof mentor.matchPercent === 'number' && mentor.matchPercent > 0 && (
                        <span className="badge-emerald text-[10px] inline-flex">{mentor.matchPercent}% Match</span>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`${!blockedFromRequest ? 'badge-emerald' : 'badge-yellow'} text-[10px] whitespace-nowrap shrink-0`}>
                  {fullCapacity ? 'At capacity' : inboxFrozen ? 'Inbox frozen' : 'Open'}
                </span>
              </div>
              <p className="text-xs text-black/70 dark:text-white/70 leading-relaxed">{mentor.bio}</p>
              <div className="flex flex-wrap gap-1.5">
                {mentor.skills.map((skill) => {
                  const shared = studentSkills.some((item) => item.toLowerCase() === skill.toLowerCase());
                  return (
                    <span key={skill} className={`${shared ? 'badge-yellow' : 'badge-emerald'} px-2 py-0.5 text-[10px]`}>{skill}</span>
                  );
                })}
              </div>
              {mentor.availableSlots && mentor.availableSlots.length > 0 && (
                <p className="text-[11px] text-black/55 dark:text-white/55 flex items-center gap-1.5 flex-wrap">
                  <Clock size={11} className="text-emerald-500" />
                  <span>Slots: {mentor.availableSlots.slice(0, 3).join(', ')}</span>
                </p>
              )}
              <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">
                {overlap} shared skill{overlap === 1 ? '' : 's'} · Class of {mentor.graduationYear} · {mentor.activeMenteeCount}/{mentor.maxMentees} mentees
                {typeof mentor.pendingRequestsCount === 'number' && mentor.pendingRequestsCount > 0
                  ? ` · ${mentor.pendingRequestsCount} pending`
                  : ''}
              </p>
              {blockedFromRequest ? (
                <button
                  type="button"
                  onClick={() => toggleMentorNotify(mentor.id)}
                  className={`text-xs py-2 mt-auto flex items-center justify-center gap-1.5 cursor-pointer ${watching ? 'btn-secondary' : 'btn-primary'}`}
                >
                  <Bell size={13} />
                  {watching ? 'You’ll be notified' : inboxFrozen ? 'Inbox frozen · Notify me' : 'Notify me'}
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
                {activeMentor.role} at {activeMentor.company}. Acceptance activates your mentorship workspace immediately.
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