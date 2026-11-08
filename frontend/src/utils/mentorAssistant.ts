import { discoveryMentors } from '@/mock/mentorshipFlow';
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

function findNamedMentor(message: string) {
  const haystack = message.toLowerCase();
  return discoveryMentors.find((mentor) => {
    const [first, last] = mentor.name.toLowerCase().split(' ');
    return haystack.includes(mentor.name.toLowerCase()) || (last ? haystack.includes(first) && haystack.includes(last) : haystack.includes(first));
  });
}

export function replyToStudent(message: string, profile: StudentProfileForm): AssistantReply {
  const text = message.trim();

  if (HOW.test(text)) {
    return {
      text: 'I compare your words with each alum’s role and skills, then check who still has an open mentee slot. Strong means the role or the skills line up closely. Partial means some overlap. Stretch means a change in direction. I only show three names, and I do this on your device.',
    };
  }

  if (FLOW.test(text)) {
    return {
      text: 'Choose Request this mentor and describe the problem, the goal, and the outcome you want. The mentor accepts or declines. Program administration approves the match before sessions start. I can rank people. I cannot assign one.',
    };
  }

  if (ABOUT.test(text)) {
    const named = findNamedMentor(text);
    if (named) {
      const [match] = topMentorMatches(profile.careerGoal, profile.skills, 6).filter((item) => item.mentor.id === named.id);
      const fit = match ? ` Against your saved goal this is a ${match.fit.toLowerCase()} fit. ${match.reason}` : '';
      return {
        text: `${named.name} is a ${named.role} at ${named.company}. ${named.bio}${fit}`,
        matches: match ? [match] : undefined,
      };
    }
  }

  const goal = OWN_GOAL.test(text) || text.length < 12 ? profile.careerGoal : text;
  const matches = topMentorMatches(goal, profile.skills, 3);
  const lead = matches.some((item) => item.fit === 'Strong')
    ? 'Three alumni, strongest first. Request the one you want. Administration still approves the match.'
    : 'Nobody in the current pool is a strong fit for that. These three are the closest. Edit the goal if the direction is wrong.';

  return { text: lead, matches };
}
