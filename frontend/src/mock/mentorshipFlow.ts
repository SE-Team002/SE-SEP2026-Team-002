import { useEffect, useState } from 'react';

export type FlowStatus = 'pending' | 'mentor_accepted' | 'admin_review' | 'approved' | 'rejected';

export interface DiscoveryMentor {
  id: string;
  name: string;
  role: string;
  company: string;
  industry: string;
  skills: string[];
  bio: string;
  yearsExperience: number;
  graduationYear: number;
  isAvailable: boolean;
  maxMentees: number;
  activeMenteeCount: number;
}

export interface FlowRequest {
  id: string;
  studentName: string;
  studentRoll: string;
  degree: string;
  mentorId: string;
  mentorName: string;
  mentorRole: string;
  mentorCompany: string;
  problemStatement: string;
  careerGoal: string;
  expectedOutcome: string;
  skills: string[];
  status: FlowStatus;
  createdAt: string;
  mentorResponse?: string;
  adminNotes?: string;
}

export const DEMO_MENTOR_ID = 'mentor-rahul';

export const discoveryMentors: DiscoveryMentor[] = [
  {
    id: DEMO_MENTOR_ID,
    name: 'Rahul Verma',
    role: 'ML Engineer',
    company: 'Google',
    industry: 'Technology',
    skills: ['Machine Learning', 'Python', 'System Design', 'TensorFlow'],
    bio: 'BS alumnus (2021) working on recommendation systems. Helps students ship production ML projects and prepare for interviews.',
    yearsExperience: 4,
    graduationYear: 2021,
    isAvailable: true,
    maxMentees: 3,
    activeMenteeCount: 1,
  },
  {
    id: 'mentor-sneha',
    name: 'Sneha Kulkarni',
    role: 'SWE II',
    company: 'Microsoft',
    industry: 'Technology',
    skills: ['System Design', 'Distributed Systems', 'C++', 'DSA'],
    bio: 'Works on distributed storage. Focuses on system design interviews and backend project reviews.',
    yearsExperience: 5,
    graduationYear: 2020,
    isAvailable: true,
    maxMentees: 2,
    activeMenteeCount: 1,
  },
  {
    id: 'mentor-arjun',
    name: 'Arjun Mehta',
    role: 'Data Scientist',
    company: 'PhonePe',
    industry: 'Finance',
    skills: ['SQL', 'Data Analytics', 'Statistics', 'Python'],
    bio: 'Fintech data scientist. Guides students on analytics case studies and quantitative roles.',
    yearsExperience: 3,
    graduationYear: 2022,
    isAvailable: true,
    maxMentees: 2,
    activeMenteeCount: 2,
  },
  {
    id: 'mentor-priya',
    name: 'Priya Nair',
    role: 'Product Manager',
    company: 'Swiggy',
    industry: 'Consumer Tech',
    skills: ['Product Management', 'User Research', 'Analytics'],
    bio: 'Product mentor for students pivoting from coursework into PM and consumer-tech roles.',
    yearsExperience: 6,
    graduationYear: 2019,
    isAvailable: true,
    maxMentees: 2,
    activeMenteeCount: 0,
  },
  {
    id: 'mentor-karthik',
    name: 'Karthik S',
    role: 'Embedded Engineer',
    company: 'Texas Instruments',
    industry: 'Hardware',
    skills: ['Embedded Systems', 'C++', 'System Design'],
    bio: 'Hardware and firmware mentor. Currently at mentee capacity, so new requests stay closed.',
    yearsExperience: 7,
    graduationYear: 2018,
    isAvailable: false,
    maxMentees: 1,
    activeMenteeCount: 1,
  },
  {
    id: 'mentor-anika',
    name: 'Anika Bose',
    role: 'Data Engineer',
    company: 'Amazon',
    industry: 'Technology',
    skills: ['Data Engineering', 'SQL', 'Cloud Architecture', 'Python'],
    bio: 'Builds streaming pipelines. Mentors students targeting data engineering and cloud roles.',
    yearsExperience: 4,
    graduationYear: 2021,
    isAvailable: true,
    maxMentees: 2,
    activeMenteeCount: 0,
  },
];

const STORAGE_KEY = 'mentorlink_flow_requests_v1';
const EVENT_NAME = 'mentorlink-flow';

const SEED_REQUESTS: FlowRequest[] = [
  {
    id: 'flow-1',
    studentName: 'Kavya Rao',
    studentRoll: '23F3002210',
    degree: 'BS Data Science, Level 3',
    mentorId: DEMO_MENTOR_ID,
    mentorName: 'Rahul Verma',
    mentorRole: 'ML Engineer',
    mentorCompany: 'Google',
    problemStatement: 'I can train models in coursework, but I have not deployed one. I need a review of a small recommendation-service project before placement season.',
    careerGoal: 'ML Engineer at a product company',
    expectedOutcome: 'A reviewed portfolio project and two mock system-design interviews.',
    skills: ['Machine Learning', 'Python', 'TensorFlow'],
    status: 'pending',
    createdAt: '2026-11-02',
  },
  {
    id: 'flow-2',
    studentName: 'Dev Patel',
    studentRoll: '23F2004488',
    degree: 'BS Data Science, Level 2',
    mentorId: DEMO_MENTOR_ID,
    mentorName: 'Rahul Verma',
    mentorRole: 'ML Engineer',
    mentorCompany: 'Google',
    problemStatement: 'I want structured feedback on how to present ML projects in interviews and which gaps to close this term.',
    careerGoal: 'Applied scientist internship, then a full-time ML role',
    expectedOutcome: 'A 6-week plan covering project scope, resume bullets, and interview practice.',
    skills: ['Machine Learning', 'Python'],
    status: 'pending',
    createdAt: '2026-11-04',
  },
  {
    id: 'flow-3',
    studentName: 'Vikram Joshi',
    studentRoll: '23F3001882',
    degree: 'BS Data Science, Level 3',
    mentorId: 'mentor-sneha',
    mentorName: 'Sneha Kulkarni',
    mentorRole: 'SWE II',
    mentorCompany: 'Microsoft',
    problemStatement: 'Mentor accepted a request for distributed-systems interview prep. The match is waiting for program approval before sessions start.',
    careerGoal: 'Software Engineer specializing in distributed systems',
    expectedOutcome: 'Biweekly system-design sessions through the placement window.',
    skills: ['System Design', 'Distributed Systems', 'C++'],
    status: 'admin_review',
    createdAt: '2026-10-28',
    mentorResponse: 'Happy to take this on. Goals are specific and within my capacity.',
  },
];

function readRequests(): FlowRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_REQUESTS));
      return SEED_REQUESTS;
    }
    const parsed = JSON.parse(raw) as FlowRequest[];
    if (!Array.isArray(parsed)) return SEED_REQUESTS;
    return parsed;
  } catch {
    return SEED_REQUESTS;
  }
}

function writeRequests(next: FlowRequest[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Demo still works in memory for this tab via the dispatched snapshot.
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function getFlowRequests(): FlowRequest[] {
  return readRequests();
}

export function submitMentorshipRequest(input: Omit<FlowRequest, 'id' | 'status' | 'createdAt'>): FlowRequest {
  const created: FlowRequest = {
    ...input,
    id: `flow-${Date.now()}`,
    status: 'pending',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  writeRequests([created, ...readRequests()]);
  return created;
}

export function mentorRespond(requestId: string, decision: 'accept' | 'reject', message?: string) {
  const next = readRequests().map((request) => {
    if (request.id !== requestId || request.status !== 'pending') return request;
    return {
      ...request,
      status: decision === 'accept' ? 'admin_review' as const : 'rejected' as const,
      mentorResponse: message || (decision === 'accept' ? 'Accepted. Waiting for program approval.' : 'Unable to take this request right now.'),
    };
  });
  writeRequests(next);
}

export function adminReviewMatch(requestId: string, decision: 'approve' | 'reject', notes?: string) {
  const next = readRequests().map((request) => {
    if (request.id !== requestId || request.status !== 'admin_review') return request;
    return {
      ...request,
      status: decision === 'approve' ? 'approved' as const : 'rejected' as const,
      adminNotes: notes || (decision === 'approve' ? 'Approved by program administration.' : 'Declined by program administration.'),
    };
  });
  writeRequests(next);
}

export function useFlowRequests(): FlowRequest[] {
  const [requests, setRequests] = useState<FlowRequest[]>(() => readRequests());

  useEffect(() => {
    const sync = () => setRequests(readRequests());
    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return requests;
}

const NOTIFY_KEY = 'mentorlink_notify_v1';
const NOTIFY_EVENT = 'mentorlink-notify';

export function getNotifyMentorIds(): string[] {
  try {
    const raw = localStorage.getItem(NOTIFY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function toggleMentorNotify(mentorId: string) {
  const current = getNotifyMentorIds();
  const next = current.includes(mentorId)
    ? current.filter((id) => id !== mentorId)
    : [...current, mentorId];
  try {
    localStorage.setItem(NOTIFY_KEY, JSON.stringify(next));
  } catch {
    // Demo still updates this tab through the event below.
  }
  window.dispatchEvent(new CustomEvent(NOTIFY_EVENT));
}

export function useNotifyMentorIds(): string[] {
  const [ids, setIds] = useState<string[]>(() => getNotifyMentorIds());

  useEffect(() => {
    const sync = () => setIds(getNotifyMentorIds());
    window.addEventListener(NOTIFY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(NOTIFY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return ids;
}
