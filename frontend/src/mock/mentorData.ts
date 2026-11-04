export interface MenteeTask {
  id: string;
  title: string;
  due: string;
  done: boolean;
  category: string;
  notes?: string;
}

export interface MenteeChatMessage {
  id: string;
  senderName: string;
  content: string;
  sentAt: string;
  isOwn: boolean;
}

export interface AssignedMentee {
  id: string;
  studentName: string;
  roll: string;
  degree: string;
  term: string;
  cgpa: number;
  initial: string;
  avatarColor: string;
  goal: string;
  startDate: string;
  meetingCount: number;
  nextMeeting: string;
  meetingTime: string;
  pendingMeetingConfirm: boolean;
  status: 'In Progress' | 'On Track' | 'Review Needed';
  unreadCount: number;
  tasks: MenteeTask[];
  messages: MenteeChatMessage[];
}

const STORAGE_KEY = 'mentorlink_assigned_mentees_v1';

const DEFAULT_MENTEES: AssignedMentee[] = [
  {
    id: 'm-1',
    studentName: 'Ananya Sharma',
    roll: '23F3001882',
    degree: 'BS in Data Science & Applications',
    term: 'Term 9 (Approaching Graduation)',
    cgpa: 8.9,
    initial: 'AS',
    avatarColor: 'bg-emerald-600',
    goal: 'Transition from BS coursework into an industry ML Engineering role',
    startDate: 'Oct 19, 2026',
    meetingCount: 3,
    nextMeeting: 'Nov 05, 2026',
    meetingTime: '03:00 PM • Google Meet',
    pendingMeetingConfirm: true,
    status: 'On Track',
    unreadCount: 0,
    tasks: [
      { id: 't-101', title: 'System Design Architecture for High-QPS ML Serving', due: 'Nov 15, 2026', done: true, category: 'Architecture' },
      { id: 't-102', title: 'FastAPI Model Serving API with Docker & OpenAPI', due: 'Nov 20, 2026', done: true, category: 'Engineering' },
      { id: 't-103', title: 'Redis Cache Layer Integration & Benchmark', due: 'Nov 26, 2026', done: false, category: 'Database' },
      { id: 't-104', title: 'Mock Technical Interview: ML Ops & Distributed Serving', due: 'Nov 30, 2026', done: false, category: 'Interview' },
      { id: 't-105', title: 'Resume Review & Final Milestone Signoff', due: 'Dec 05, 2026', done: false, category: 'Career' },
    ],
    messages: [
      { id: 'msg-1', senderName: 'Me', content: 'Hi Ananya! Looking forward to our mentoring journey. What specific areas would you like to focus on first?', sentAt: '10:00 AM', isOwn: true },
      { id: 'msg-2', senderName: 'Ananya Sharma', content: 'Hi Rahul! I want to start with building an end-to-end ML project to add to my portfolio.', sentAt: '10:05 AM', isOwn: false },
      { id: 'msg-3', senderName: 'Me', content: "Great! I'd suggest a recommendation system project — it covers deep learning and real-time serving.", sentAt: '10:08 AM', isOwn: true },
      { id: 'msg-4', senderName: 'Ananya Sharma', content: 'That sounds perfect! Should I use PyTorch or TensorFlow?', sentAt: '10:10 AM', isOwn: false },
      { id: 'msg-5', senderName: 'Me', content: "PyTorch is great for production. Let's review the architecture in our Friday sync!", sentAt: '10:13 AM', isOwn: true },
    ],
  },
  {
    id: 'm-2',
    studentName: 'Rohan Iyer',
    roll: '23F2004521',
    degree: 'BS in Electronic Systems',
    term: 'Term 8',
    cgpa: 8.4,
    initial: 'RI',
    avatarColor: 'bg-yellow-500',
    goal: 'Embedded Linux & IoT systems architecture preparation for hardware tech',
    startDate: 'Oct 22, 2026',
    meetingCount: 2,
    nextMeeting: 'Nov 07, 2026',
    meetingTime: '05:30 PM • Google Meet',
    pendingMeetingConfirm: false,
    status: 'In Progress',
    unreadCount: 1,
    tasks: [
      { id: 't-201', title: 'Linux Kernel Device Driver Module Setup & Cross-Compile', due: 'Nov 12, 2026', done: true, category: 'Systems' },
      { id: 't-202', title: 'FreeRTOS Task Scheduling Benchmark on ESP32', due: 'Nov 22, 2026', done: false, category: 'Firmware' },
      { id: 't-203', title: 'I2C & SPI Protocol Bus Analyzer Verification', due: 'Nov 28, 2026', done: false, category: 'Hardware' },
      { id: 't-204', title: 'Firmware Security Checklist & Encrypted OTA Flashing', due: 'Dec 04, 2026', done: false, category: 'Security' },
    ],
    messages: [
      { id: 'msg-201', senderName: 'Rohan Iyer', content: 'Hello Rahul Sir! I set up the FreeRTOS priority queues on the ESP32 board as discussed.', sentAt: '02:15 PM', isOwn: false },
      { id: 'msg-202', senderName: 'Me', content: 'Excellent progress Rohan! Did you check for any mutex priority inversion issues?', sentAt: '02:20 PM', isOwn: true },
      { id: 'msg-203', senderName: 'Rohan Iyer', content: 'Yes! Enabled priority inheritance on the mutex and latency dropped to under 4ms.', sentAt: '02:22 PM', isOwn: false },
      { id: 'msg-204', senderName: 'Me', content: 'Great work. Push the repo commits so I can review before our Thursday call!', sentAt: '02:25 PM', isOwn: true },
    ],
  },
  {
    id: 'm-3',
    studentName: 'Priya Patel',
    roll: '23F3002914',
    degree: 'BS in Data Science & Applications',
    term: 'Term 7',
    cgpa: 9.1,
    initial: 'PP',
    avatarColor: 'bg-emerald-700',
    goal: 'Distributed data engineering pipelines with PySpark and streaming analytics',
    startDate: 'Oct 25, 2026',
    meetingCount: 2,
    nextMeeting: 'Nov 08, 2026',
    meetingTime: '04:00 PM • Google Meet',
    pendingMeetingConfirm: false,
    status: 'On Track',
    unreadCount: 0,
    tasks: [
      { id: 't-301', title: 'PostgreSQL B-Tree & Hash Index Optimization', due: 'Nov 14, 2026', done: true, category: 'Database' },
      { id: 't-302', title: 'PySpark Streaming Window Aggregations Pipeline', due: 'Nov 24, 2026', done: false, category: 'Pipelines' },
      { id: 't-303', title: 'Multi-Node Kafka Producer Cluster on AWS', due: 'Dec 01, 2026', done: false, category: 'Cloud' },
      { id: 't-304', title: 'Mock Coding Round: Hard LeetCode Trees & Graphs', due: 'Dec 08, 2026', done: false, category: 'Algorithms' },
    ],
    messages: [
      { id: 'msg-301', senderName: 'Priya Patel', content: 'Hi Rahul! Could you review my Spark aggregation logic when you get time?', sentAt: '11:40 AM', isOwn: false },
      { id: 'msg-302', senderName: 'Me', content: 'Checking it out now Priya. Look at using reduceByKey instead of groupByKey to avoid wide shuffle.', sentAt: '11:45 AM', isOwn: true },
      { id: 'msg-303', senderName: 'Priya Patel', content: 'That made it 3x faster, thank you so much! See you in Friday session.', sentAt: '11:49 AM', isOwn: false },
    ],
  },
];

export function getAssignedMentees(): AssignedMentee[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_MENTEES));
      return DEFAULT_MENTEES;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_MENTEES;
  }
}

export function saveAssignedMentees(mentees: AssignedMentee[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mentees));
  } catch {
    // fallback
  }
}

export function getAssignedMentee(id: string): AssignedMentee | undefined {
  const mentees = getAssignedMentees();
  return mentees.find((m) => m.id === id) || mentees[0];
}

export function allotTaskToMentee(
  menteeId: string,
  task: { title: string; due: string; category?: string; notes?: string }
): MenteeTask {
  const mentees = getAssignedMentees();
  const newTask: MenteeTask = {
    id: `t-${Date.now()}`,
    title: task.title.trim(),
    due: task.due || 'Upcoming Term',
    done: false,
    category: task.category || 'Mentorship Goal',
    notes: task.notes,
  };

  const updated = mentees.map((m) => {
    if (m.id === menteeId) {
      return { ...m, tasks: [newTask, ...m.tasks] };
    }
    return m;
  });

  saveAssignedMentees(updated);
  return newTask;
}

export function toggleMenteeTask(menteeId: string, taskId: string): void {
  const mentees = getAssignedMentees();
  const updated = mentees.map((m) => {
    if (m.id === menteeId) {
      return {
        ...m,
        tasks: m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
      };
    }
    return m;
  });
  saveAssignedMentees(updated);
}

export function deleteMenteeTask(menteeId: string, taskId: string): void {
  const mentees = getAssignedMentees();
  const updated = mentees.map((m) => {
    if (m.id === menteeId) {
      return { ...m, tasks: m.tasks.filter((t) => t.id !== taskId) };
    }
    return m;
  });
  saveAssignedMentees(updated);
}

export function sendMenteeMessage(menteeId: string, content: string): MenteeChatMessage {
  const mentees = getAssignedMentees();
  const newMsg: MenteeChatMessage = {
    id: `msg-${Date.now()}`,
    senderName: 'Me',
    content: content.trim(),
    sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    isOwn: true,
  };

  const updated = mentees.map((m) => {
    if (m.id === menteeId) {
      return { ...m, messages: [...m.messages, newMsg] };
    }
    return m;
  });

  saveAssignedMentees(updated);
  return newMsg;
}

export function confirmMeeting(menteeId: string): void {
  const mentees = getAssignedMentees();
  const updated = mentees.map((m) => {
    if (m.id === menteeId) {
      return { ...m, meetingCount: m.meetingCount + 1, pendingMeetingConfirm: false };
    }
    return m;
  });
  saveAssignedMentees(updated);
}
