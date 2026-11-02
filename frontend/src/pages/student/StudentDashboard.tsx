import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar, CheckCircle2, Clock, ArrowUpRight,
  Video, Sparkles, Target, Zap, Play, Pause, Square,
  Plus, Check, ChevronRight, FileText, Code2, Cpu, ShieldCheck,
  MessageSquare
} from 'lucide-react';

const analyticsDays = [
  { day: 'S', height: 'h-14', type: 'striped', label: 'Sun' },
  { day: 'M', height: 'h-24', type: 'solid', label: 'Mon' },
  { day: 'T', height: 'h-20', type: 'active', percent: '74%', label: 'Tue' },
  { day: 'W', height: 'h-32', type: 'solid', label: 'Wed' },
  { day: 'T', height: 'h-16', type: 'striped', label: 'Thu' },
  { day: 'F', height: 'h-12', type: 'striped', label: 'Fri' },
  { day: 'S', height: 'h-14', type: 'striped', label: 'Sat' },
];

const actionItems = [
  { id: '1', title: 'System Design Architecture', due: 'Nov 15, 2026', icon: Cpu, done: true },
  { id: '2', title: 'FastAPI Model Serving API', due: 'Nov 20, 2026', icon: Code2, done: true },
  { id: '3', title: 'Redis Cache Layer Integration', due: 'Nov 26, 2026', icon: FileText, done: false },
  { id: '4', title: 'Mock Technical Interview', due: 'Nov 30, 2026', icon: Target, done: false },
  { id: '5', title: 'Final Portfolio & Resume Review', due: 'Dec 05, 2026', icon: ShieldCheck, done: false },
];

const mentorGuidance = {
  mentorName: 'Rahul Verma',
  mentorRole: 'Staff ML Engineer • Google',
  mentorInitial: 'RV',
  affiliation: 'IITM BS Alumni • Skill-Matched',
  latestNote: 'Great progress on FastAPI serving layer! Focus next on caching latency and prepare 2 system design questions for Thursday.',
  focusAreas: ['System Design', 'Redis Caching', 'Mock Interview'],
  nextSession: 'Thu, Nov 12 • 03:00 PM',
};

const allottedTasks = {
  total: 8,
  completed: 6,
  inProgress: 1,
  pending: 1,
  assignedBy: 'Rahul Verma',
};

const taskCompletionRate = Math.round((allottedTasks.completed / allottedTasks.total) * 100);

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(5048); // 01:24:08

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* ══ Donezo Header: Title + Subtitle + Action Buttons ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            Dashboard
          </h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Plan, prioritize, and accomplish your mentoring milestones with ease.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/student/mentorship" className="btn-primary py-2 px-3.5">
            <Plus size={14} /> Add Milestone
          </Link>
          <Link to="/student/messages" className="btn-secondary py-2 px-3.5">
            Sync Calendar
          </Link>
        </div>
      </div>

      {/* ══ Donezo Top Stats Row: 4 Metric Cards with Circular Arrow Button ══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Highlighted Solid Emerald Glass Card */}
        <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/90">Total Sessions</span>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-white" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono">12</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white">
                +4
              </span>
              <span className="text-xs text-white/80">Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 2: Conducted Sessions */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Conducted Sessions</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">08</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">
                +2
              </span>
              <span className="text-xs text-black/50 dark:text-white/50">Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 3: Active Milestones */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Active Milestones</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">04</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-400">
                +2
              </span>
              <span className="text-xs text-black/50 dark:text-white/50">Increased from last month</span>
            </div>
          </div>
        </div>

        {/* Card 4: Next Session */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Next Session</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">01</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-yellow-400 font-semibold">Nov 05 • In 3 days</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Donezo Middle Row: Project Analytics | Reminders | Project List ══ */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Donezo Card 1: Project Analytics (Pill Bars with Tooltip) */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Project Analytics</h3>
              <span className="text-xs text-black/50 dark:text-white/50 font-medium">Activity</span>
            </div>

            {/* Authentic Pill-Shaped Vertical Bars matching Donezo Reference */}
            <div className="flex items-end justify-between gap-2 h-44 px-2 pt-6 pb-2">
              {analyticsDays.map((col, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 relative">
                  {col.type === 'active' && (
                    <div className="absolute -top-6 px-1.5 py-0.5 rounded-md bg-black dark:bg-white text-white dark:text-black text-[9px] font-bold shadow-md animate-bounce">
                      {col.percent}
                    </div>
                  )}
                  <div className="w-full flex justify-center">
                    {col.type === 'striped' ? (
                      <div
                        className={`w-7 rounded-full border border-black/15 dark:border-white/20 ${col.height}`}
                        style={{
                          backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08), rgba(255,255,255,0.08) 3px, transparent 3px, transparent 6px)',
                        }}
                      />
                    ) : col.type === 'active' ? (
                      <div
                        className={`w-7 rounded-full bg-emerald-500/80 border border-emerald-400 shadow-[0_0_16px_rgba(5,150,105,0.5)] ${col.height}`}
                      />
                    ) : (
                      <div
                        className={`w-7 rounded-full bg-emerald-600 ${col.height}`}
                      />
                    )}
                  </div>
                  <span className="text-xs font-bold text-black/50 dark:text-white/50">{col.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-black/50 dark:text-white/50">
            <span>Weekly Target: 8 hrs</span>
            <span className="text-emerald-400 font-bold">+25%</span>
          </div>
        </div>

        {/* Donezo Card 2: Reminders Card */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Reminders</h3>
              <span className="badge-yellow">Upcoming</span>
            </div>

            <div className="mt-2 space-y-1">
              <h4 className="text-lg font-bold text-black dark:text-white leading-tight">
                Meeting with Rahul Verma
              </h4>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                Time : 03.00 pm - 04.00 pm
              </p>
              <p className="text-xs text-black/70 dark:text-white/70 mt-2 leading-relaxed">
                System design scaling & live mock technical interview review.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-black/10 dark:border-white/10">
            <a
              href="https://meet.google.com"
              target="_blank"
              rel="noreferrer"
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2"
            >
              <Video size={15} />
              <span>Start Meeting</span>
            </a>
          </div>
        </div>

        {/* Donezo Card 3: Allotted Tasks List */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-black dark:text-white text-sm">Allotted Tasks</h3>
              <Link to="/student/mentorship" className="btn-secondary py-1 px-2.5 text-[11px]">
                <Plus size={12} /> New
              </Link>
            </div>

            <div className="space-y-2 mt-2">
              {actionItems.map((item) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-black/5 dark:bg-white/10 flex items-center justify-center text-black dark:text-white shrink-0">
                        <IconComponent size={14} className={item.done ? 'text-emerald-400' : 'text-yellow-400'} />
                      </div>
                      <div className="min-w-0">
                        <p className={`text-xs font-semibold truncate ${item.done ? 'line-through text-black/40 dark:text-white/40' : 'text-black dark:text-white'}`}>
                          {item.title}
                        </p>
                        <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">
                          Due date: {item.due}
                        </p>
                      </div>
                    </div>
                    {item.done ? (
                      <Check size={14} className="text-emerald-400 shrink-0 ml-2" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-yellow-400 shrink-0 ml-2" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <Link
            to="/student/mentorship"
            className="text-xs font-bold text-emerald-400 hover:underline pt-3 border-t border-black/10 dark:border-white/10 text-right block"
          >
            All Tasks →
          </Link>
        </div>
      </div>

      {/* ══ Donezo Bottom Row: Mentor Guidance | Task Progress | Time Tracker ══ */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Card 1: Mentor Guidance & Directive */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-emerald-400" />
                <h3 className="font-bold text-black dark:text-white text-sm">Mentor Guidance</h3>
              </div>
              <span className="badge-emerald text-[10px] font-mono">1:1 Assigned</span>
            </div>

            {/* Mentor Overview Header */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs">
                  {mentorGuidance.mentorInitial}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-black dark:text-white truncate">{mentorGuidance.mentorName}</p>
                  <p className="text-[10px] text-black/60 dark:text-white/50 truncate">{mentorGuidance.mentorRole}</p>
                </div>
              </div>
              <Link
                to="/student/messages"
                className="p-1.5 rounded-lg text-xs hover:bg-black/5 dark:hover:bg-white/10 text-emerald-400 shrink-0 transition"
                title="Send Message"
              >
                <MessageSquare size={14} />
              </Link>
            </div>

            {/* Recent Directive / Feedback Quote */}
            <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-black/70 dark:text-white/70 uppercase tracking-wider">Latest Directive</span>
                <span className="text-emerald-400 font-mono">Oct 28</span>
              </div>
              <p className="text-xs text-black/80 dark:text-white/80 leading-relaxed italic">
                "{mentorGuidance.latestNote}"
              </p>
            </div>

            {/* Priority Focus Areas */}
            <div className="mt-3 flex items-center gap-1.5 flex-wrap">
              {mentorGuidance.focusAreas.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-black/50 dark:text-white/50 mt-3">
            <span>Next Check-in: {mentorGuidance.nextSession}</span>
            <Link to="/student/messages" className="text-emerald-400 font-bold hover:underline">
              Chat →
            </Link>
          </div>
        </div>

        {/* Card 2: Task Progress (Arch Semicircular Gauge) */}
        <div className="card p-5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between mb-1">
            <h3 className="font-bold text-black dark:text-white text-sm">Task Progress</h3>
            <span className="badge-emerald text-[10px]">Mentor Allotted</span>
          </div>

          {/* Semicircle Gauge showing Task Completion against Allotted */}
          <div className="relative w-48 h-28 flex flex-col items-center justify-end my-2">
            <svg className="w-48 h-28" viewBox="0 0 200 110">
              {/* Background Arch */}
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="rgba(0, 0, 0, 0.08)"
                className="stroke-black/10 dark:stroke-white/10"
                strokeWidth="20"
                strokeLinecap="round"
              />
              {/* Completed Emerald Arch */}
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="#059669"
                strokeWidth="20"
                strokeDasharray="251.2"
                strokeDashoffset={251.2 * (1 - taskCompletionRate / 100)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute bottom-2 flex flex-col items-center">
              <span className="text-3xl font-black text-black dark:text-white leading-none">
                {taskCompletionRate}%
              </span>
              <span className="text-[10px] text-black/50 dark:text-white/50 font-bold tracking-wider mt-1 uppercase">
                {allottedTasks.completed} of {allottedTasks.total} Tasks Done
              </span>
            </div>
          </div>

          {/* Task Legend */}
          <div className="w-full pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-center gap-4 text-[11px] text-black/60 dark:text-white/60">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Completed ({allottedTasks.completed})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              In Progress ({allottedTasks.inProgress})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-black/30 dark:bg-white/30" />
              Pending ({allottedTasks.pending})
            </span>
          </div>
        </div>

        {/* Donezo Card 3: Time Tracker with Wavy Topographic Background */}
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-950 via-zinc-950 to-black border border-emerald-500/40 text-white flex flex-col justify-between relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)]">
          {/* Subtle Topographic Wavy Line Overlay */}
          <svg
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            viewBox="0 0 300 200"
            preserveAspectRatio="none"
          >
            <path d="M0,60 Q75,30 150,60 T300,60" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,100 Q75,70 150,100 T300,100" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,140 Q75,110 150,140 T300,140" fill="none" stroke="#10b981" strokeWidth="2" />
            <path d="M0,180 Q75,150 150,180 T300,180" fill="none" stroke="#10b981" strokeWidth="2" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/80">Time Tracker</span>
            <span className="badge-emerald text-[9px] py-0 px-2 font-mono">Live</span>
          </div>

          <div className="relative z-10 my-4 text-center">
            <p className="text-4xl font-mono font-bold tracking-wider text-white drop-shadow-[0_2px_12px_rgba(16,185,129,0.5)]">
              {formatTime(timerSeconds)}
            </p>
            <p className="text-xs text-white/60 mt-1">Interactive Mentoring Session</p>
          </div>

          <div className="relative z-10 flex items-center justify-center gap-3">
            <button
              onClick={() => setTimerRunning(!timerRunning)}
              className="p-3 rounded-full bg-white text-black hover:bg-white/90 transition shadow-lg cursor-pointer"
              title={timerRunning ? 'Pause' : 'Start'}
            >
              {timerRunning ? <Pause size={16} /> : <Play size={16} className="ml-0.5 fill-black" />}
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(0);
              }}
              className="p-3 rounded-full bg-yellow-400 text-black hover:bg-yellow-500 transition shadow-lg cursor-pointer"
              title="Reset"
            >
              <Square size={16} className="fill-black" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}