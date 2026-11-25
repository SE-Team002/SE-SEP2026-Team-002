import type { DiscoveryMentor } from '@/mock/mentorshipFlow';
import type { StudentProfileForm } from '@/mock/studentProfile';
import { topMentorMatches, type MentorMatch } from '@/utils/mentorMatch';

export interface AssistantReply {
  text: string;
  matches?: MentorMatch[];
}

const HOW = /how (does|do)|how matching|how it works|what do you (use|compare)/i;
const FLOW = /approv|what happens|after i (send|request)|how (do i|to) request|who decides/i;
const ABOUT = /who is|tell me about|about /i;
const OWN_GOAL = /who fits|my goal|recommend|suggest|best mentor|who should|match me|for me/i;

function findNamedMentor(message: string, pool: DiscoveryMentor[]) {
  const haystack = message.toLowerCase();
  return pool.find((mentor) => {
    const [first, last] = mentor.name.toLowerCase().split(' ');
    return haystack.includes(mentor.name.toLowerCase()) || (last ? haystack.includes(first) && haystack.includes(last) : haystack.includes(first));
  });
}

export function replyToStudent(
  message: string,
  profile: StudentProfileForm,
  pool: DiscoveryMentor[] = []
): AssistantReply {
  const text = message.trim();

  if (HOW.test(text)) {
    return {
      text: 'Matching ranks verified mentors using skill overlap (x3), matching weekly slots (x2), and career goal alignment (x2). Open Mentors shows live ranked suggestions.',
    };
  }

  if (FLOW.test(text)) {
    return {
      text: 'Choose Request mentorship and describe your problem statement, career goal, and expected outcome. As soon as the mentor accepts, your pair workspace and chat activate immediately.',
    };
  }

  if (pool.length === 0) {
    return {
      text: 'No live verified mentors are available in the directory yet. Open Browse Mentors to check updated availability.',
    };
  }

  if (ABOUT.test(text)) {
    const named = findNamedMentor(text, pool);
    if (named) {
      const [match] = topMentorMatches(profile.careerGoal, profile.skills, pool.length, pool).filter((item) => item.mentor.id === named.id);
      const fit = match ? ` Against your saved goal this is a ${match.fit.toLowerCase()} fit. ${match.reason}` : '';
      return {
        text: `${named.name} is a ${named.role} at ${named.company}. ${named.bio}${fit}`,
        matches: match ? [match] : undefined,
      };
    }
  }

  const goal = OWN_GOAL.test(text) || text.length < 12 ? profile.careerGoal : text;
  const matches = topMentorMatches(goal, profile.skills, 3, pool);
  const lead = matches.some((item) => item.fit === 'Strong')
    ? 'Top alumni matches from the live directory, strongest first. Acceptance activates the mentorship right away.'
    : 'No exact strong match in the current pool. Here are the closest mentors available right now.';

  return { text: lead, matches };
}
