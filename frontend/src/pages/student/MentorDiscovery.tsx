import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { X, Search, Sparkles, Calendar } from 'lucide-react';
import {
  studentsApi,
  type BackendMentorshipRequest,
  type SuggestedMentorItem,
} from '@/api/students';
import { cn } from '@/utils/cn';
import MentorAssistant from '@/components/ai/MentorAssistant';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function MentorDiscovery() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mentors, setMentors] = useState<SuggestedMentorItem[]>([]);
  const [studentSkills, setStudentSkills] = useState<string[]>([]);
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [pendingMentorName, setPendingMentorName] = useState<string | null>(null);
  const [activeMentorName, setActiveMentorName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [activeMentor, setActiveMentor] = useState<SuggestedMentorItem | null>(null);
  const [problemStatement, setProblemStatement] = useState('');
  const [careerGoal, setCareerGoal] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function refreshData() {
    setLoading(true);
    setLoadError('');
    try {
      const [suggested, profile, myReqs, mentorship] = await Promise.all([
        studentsApi.getMeSuggestedMentors(50),
        studentsApi.getMeProfile().catch(() => null),
        studentsApi.getMeRequests().catch(() => []),
        studentsApi.getMeMentorship().catch(() => null),
      ]);
      setMentors(suggested);
      setRequests(myReqs);
      setPendingMentorName(
        mentorship?.pendingMentor
          ? String(mentorship.pendingMentor.display_name || 'your assigned mentor')
          : null,
      );
      setActiveMentorName(
        mentorship?.relationship && mentorship.mentor
          ? String(mentorship.mentor.display_name || 'your mentor')
          : null,
      );
      if (profile) {
        setStudentSkills(Array.isArray(profile.skills) ? profile.skills : []);
        if (Array.isArray(profile.career_interests) && profile.career_interests.length > 0) {
          setCareerGoal((prev) => prev || profile.career_interests.join(', '));
        }
      }
    } catch (error) {
      setLoadError(errorMessage(error, 'Unable to load mentor recommendations.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshData();
  }, []);

  const allSkills = useMemo(
    () => Array.from(new Set(mentors.flatMap((m) => m.skills || []))).sort(),
    [mentors],
  );

  const topSuggestions = useMemo(() => mentors.slice(0, 3), [mentors]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return mentors.filter((mentor) => {
      const mSkills = mentor.skills || [];
      const skillMatch =
        selectedSkills.length === 0 ||
        selectedSkills.every((skill) => mSkills.includes(skill));
      const textMatch =
        !needle ||
        [
          mentor.display_name,
          mentor.current_role || '',
          mentor.company || '',
          mentor.industry || '',
          ...mSkills,
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle);
      return skillMatch && textMatch;
    });
  }, [mentors, query, selectedSkills]);

  function openRequest(mentor: SuggestedMentorItem) {
    setActiveMentor(mentor);
    setSubmittedId(null);
    setSubmitError('');
    setProblemStatement('');
    setExpectedOutcome('');
  }

  useEffect(() => {
    const requestId = searchParams.get('request');
    if (!requestId || mentors.length === 0) return;
    const mentor = mentors.find((item) => item.id === requestId);
    if (mentor) openRequest(mentor);
    const next = new URLSearchParams(searchParams);
    next.delete('request');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, mentors]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!activeMentor) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const created = await studentsApi.sendMeRequest({
        mentor_id: activeMentor.id,
        problem_statement: problemStatement.trim(),
        career_goal: careerGoal.trim(),
        expected_outcome: expectedOutcome.trim(),
        requested_skills: activeMentor.shared_skills?.length
          ? activeMentor.shared_skills
          : activeMentor.skills?.slice(0, 3) || [],
      });
      setSubmittedId(created.id);
      await refreshData();
    } catch (error) {
      setSubmitError(errorMessage(error, 'Failed to submit mentorship request.'));
    } finally {
      setSubmitting(false);
    }
  }

  function existingOpenRequest(mentorId: string) {
    return requests.find(
      (r) =>
        r.mentor_id === mentorId &&
        r.status !== 'declined' &&
        r.status !== 'cancelled',
    );
  }

  const pairingBlocked = Boolean(pendingMentorName || activeMentorName);

  function requestLabel(sent: boolean, isOpen: boolean) {
    if (pendingMentorName) return 'Allotment pending';
    if (activeMentorName) return 'Already matched';
    if (sent) return 'Request sent';
    return isOpen ? 'Request mentorship' : 'Inbox full';
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mentor Discovery</h1>
        <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
          See live mentor recommendations based on your skills, career goals, and availability.
        </p>
      </div>

      {loadError && (
        <div className="card p-4 border-red-500/30 text-xs text-red-600 dark:text-red-400">
          {loadError}
        </div>
      )}

      {pendingMentorName && (
        <div className="card p-4 space-y-1 bg-yellow-50 dark:bg-yellow-500/10 border-yellow-300/60 dark:border-yellow-500/30">
          <span className="badge-yellow text-[10px] font-bold">Pending Allotment</span>
          <p className="text-xs text-black/70 dark:text-white/70">
            Your mentor match with <strong className="text-black dark:text-white">{pendingMentorName}</strong> is
            waiting for the mentor to accept. You can request another mentor once this allotment is resolved.
          </p>
        </div>
      )}

      {activeMentorName && (
        <div className="card p-4 space-y-1">
          <span className="badge-emerald text-[10px] font-bold">Active Mentorship</span>
          <p className="text-xs text-black/70 dark:text-white/70">
            You are already paired with <strong className="text-black dark:text-white">{activeMentorName}</strong>.
            Use My Mentorship to request a change.
          </p>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-xs text-black/50 dark:text-white/50">
          Loading mentor recommendations...
        </div>
      ) : (
        <>
          {topSuggestions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <h2 className="font-bold text-base tracking-tight flex items-center gap-1.5">
                  <Sparkles size={16} className="text-emerald-500" />
                  Top Suggested Mentors
                </h2>
                <p className="text-[11px] text-black/40 dark:text-white/40">Recommended for you</p>
              </div>
              <div className="grid lg:grid-cols-3 gap-4">
                {topSuggestions.map((mentor) => {
                  const sent = existingOpenRequest(mentor.id) || mentor.has_open_request;
                  return (
                    <article key={mentor.id} className="card p-5 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-sm">{mentor.display_name}</h3>
                          <p className="text-[11px] text-black/50 dark:text-white/50">
                            {mentor.current_role} · {mentor.company}
                          </p>
                        </div>
                        <span className="badge-emerald text-[10px] shrink-0">
                          {mentor.match_percent}% match
                        </span>
                      </div>
                      <p className="text-[11px] text-black/60 dark:text-white/60 font-mono">
                        Match fit: {(mentor.cosine_similarity ?? 0).toFixed(2)} · Shared skills: {mentor.shared_skill_count} · Available slots: {mentor.remaining_request_slots}
                      </p>
                      <button
                        type="button"
                        disabled={Boolean(sent) || pairingBlocked || !mentor.is_open}
                        onClick={() => openRequest(mentor)}
                        className="btn-primary text-xs py-2 mt-auto disabled:opacity-40"
                      >
                        {requestLabel(Boolean(sent), mentor.is_open)}
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          <div className="card p-4 space-y-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, role, company, or skill..."
                className="input pl-9 text-xs"
              />
            </div>
            {allSkills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {allSkills.map((skill) => {
                  const active = selectedSkills.includes(skill);
                  return (
                    <button
                      key={skill}
                      type="button"
                      onClick={() =>
                        setSelectedSkills((prev) =>
                          prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
                        )
                      }
                      className={cn(
                        'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10',
                      )}
                    >
                      {skill}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((mentor, idx) => {
              const sent = existingOpenRequest(mentor.id) || mentor.has_open_request;
              return (
                <article key={mentor.id} className="card p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-yellow-400 text-black flex items-center justify-center font-bold shrink-0">
                        {mentor.display_name.charAt(0)}
                      </div>
                      <div>
                        <h2 className="font-bold text-sm">{mentor.display_name}</h2>
                        <p className="text-[11px] text-black/50 dark:text-white/50">
                          {mentor.current_role} · {mentor.company}
                        </p>
                        {idx === 0 && mentor.match_score > 0 && (
                          <span className="badge-yellow text-[10px] mt-1 inline-flex">Best match</span>
                        )}
                      </div>
                    </div>
                    <span className={mentor.is_open ? 'badge-emerald text-[10px]' : 'badge-yellow text-[10px]'}>
                      {mentor.is_open ? 'Open' : mentor.is_inbox_frozen ? 'Inbox full' : 'At capacity'}
                    </span>
                  </div>
                  <p className="text-xs text-black/70 dark:text-white/70 leading-relaxed">
                    {mentor.bio || `${mentor.industry || 'Industry'} mentor`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(mentor.skills || []).map((skill) => {
                      const shared = studentSkills.some((item) => item.toLowerCase() === skill.toLowerCase());
                      return (
                        <span key={skill} className={`${shared ? 'badge-yellow' : 'badge-emerald'} px-2 py-0.5 text-[10px]`}>
                          {skill}
                        </span>
                      );
                    })}
                  </div>
                  {Array.isArray(mentor.available_slots) && mentor.available_slots.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <Calendar size={12} className="text-black/45 dark:text-white/45 shrink-0 mr-0.5" />
                      {mentor.available_slots.slice(0, 4).map((slot) => (
                        <span
                          key={slot}
                          className="rounded-full px-2 py-0.5 text-[10px] font-mono bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/75 dark:text-white/75"
                        >
                          {slot}
                        </span>
                      ))}
                      {mentor.available_slots.length > 4 && (
                        <span className="text-[10px] font-mono text-black/45 dark:text-white/45">
                          +{mentor.available_slots.length - 4} more
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">
                    {mentor.shared_skill_count} shared skills · Match fit: {(mentor.cosine_similarity ?? 0).toFixed(2)} · {mentor.active_mentee_count}/{mentor.max_mentees} mentees
                    {typeof mentor.remaining_request_slots === 'number'
                      ? ` · ${mentor.remaining_request_slots} open`
                      : ''}
                  </p>
                  <button
                    type="button"
                    disabled={Boolean(sent) || pairingBlocked || !mentor.is_open}
                    onClick={() => openRequest(mentor)}
                    className="btn-primary text-xs py-2 mt-auto disabled:opacity-40"
                  >
                    {requestLabel(Boolean(sent), mentor.is_open)}
                  </button>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="card p-10 text-center text-xs text-black/50 dark:text-white/50">
              No mentors match those filters. Clear a filter to see all available mentors.
            </div>
          )}

          {requests.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-bold text-base">Your requests</h2>
              {requests.map((request) => (
                <div key={request.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm">{request.mentor?.display_name || request.mentor_id}</p>
                    <p className="text-xs text-black/50 dark:text-white/50">{request.career_goal || request.problem_statement}</p>
                  </div>
                  <span className={request.status === 'accepted' ? 'badge-emerald' : request.status === 'declined' ? 'badge-black' : 'badge-yellow'}>
                    {request.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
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
              <h2 className="text-lg font-bold tracking-tight pr-6">Request {activeMentor.display_name}</h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                {activeMentor.current_role} at {activeMentor.company}. Accepting this request activates your mentorship immediately.
              </p>
              {Array.isArray(activeMentor.available_slots) && activeMentor.available_slots.length > 0 && (
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 mt-1.5">
                  Available (IST): {activeMentor.available_slots.slice(0, 5).join(', ')}
                  {activeMentor.available_slots.length > 5 ? ` (+${activeMentor.available_slots.length - 5} more)` : ''}
                </p>
              )}
            </div>

            {submittedId ? (
              <div className="space-y-3">
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  Request submitted! It is now in the mentor&apos;s inbox.
                </p>
                <button type="button" onClick={() => setActiveMentor(null)} className="btn-primary w-full py-2 text-xs">
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                {submitError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{submitError}</p>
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
                  <button type="submit" disabled={submitting} className="btn-primary flex-1 py-2 text-xs font-bold disabled:opacity-50">
                    {submitting ? 'Submitting...' : 'Submit request'}
                  </button>
                  <button type="button" onClick={() => setActiveMentor(null)} className="btn-secondary py-2 text-xs">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <MentorAssistant />
    </div>
  );
}
