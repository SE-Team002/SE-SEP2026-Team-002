import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Calendar, CheckCircle2, Clock, ArrowUpRight,
  Video, Target, Play, Pause, Square, Plus, Check,
  Cpu, Code2, FileText, ShieldCheck, UserCheck
} from 'lucide-react';

const weeklyPills = [
  { day: 'M', height: 'h-14', type: 'striped', label: 'Mon' },
  { day: 'T', height: 'h-24', type: 'solid', label: 'Tue' },
  { day: 'W', height: 'h-28', type: 'active', percent: '85%', label: 'Wed' },
  { day: 'T', height: 'h-16', type: 'solid', label: 'Thu' },
  { day: 'F', height: 'h-20', type: 'solid', label: 'Fri' },
  { day: 'S', height: 'h-32', type: 'active', percent: '92%', label: 'Sat' },
  { day: 'S', height: 'h-12', type: 'striped', label: 'Sun' },
];

const menteeMilestones = [
  { id: '1', title: 'System Design Architecture', due: 'Nov 15, 2026', icon: Cpu, done: true },
  { id: '2', title: 'FastAPI Model Serving API', due: 'Nov 20, 2026', icon: Code2, done: true },
  { id: '3', title: 'Redis Cache Layer Integration', due: 'Nov 26, 2026', icon: FileText, done: false },
  { id: '4', title: 'Mock Technical Interview', due: 'Nov 30, 2026', icon: Target, done: false },
  { id: '5', title: 'Resume Review & Final Signoff', due: 'Dec 05, 2026', icon: ShieldCheck, done: false },
];

const pairedMentee = [
  { name: 'Ananya Sharma', role: 'IITM BS Degree Mentee • Data Science', status: 'In Progress', initial: 'AS' },
  { name: 'Rahul Verma', role: 'Allotted Mentor • Google ML', status: 'Completed', initial: 'RV' },
  { name: 'IIC Administration', role: 'Program Oversight Coordinator', status: 'Active', initial: 'IIC' },
];

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function MentorDashboard() {
  const { user } = useAuth();
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(5048);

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
            Mentor Dashboard
          </h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Guide, review progress, and verify voluntary mentorship sessions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/mentor/mentees" className="btn-primary py-2 px-3.5">
            <Plus size={14} /> Log Session
          </Link>
          <Link to="/mentor/messages" className="btn-secondary py-2 px-3.5">
            Message Mentee
          </Link>
        </div>
      </div>

      {/* ══ Donezo Top Stats Row: 4 Metric Cards with Circular Arrow Button ══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Highlighted Solid Emerald Glass Card */}
        <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/90">Allotted Mentee</span>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-white" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-2xl font-bold truncate">Ananya Sharma</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white">
                1:1 Strict
              </span>
              <span className="text-xs text-white/80">IITM BS Degree</span>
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
              <span className="text-xs text-black/50 dark:text-white/50">Increased this month</span>
            </div>
          </div>
        </div>

        {/* Card 3: Next Sync */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Next Sync</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">Nov 05</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-yellow-400 font-semibold">03:00 PM • Google Meet</span>
            </div>
          </div>
        </div>

        {/* Card 4: Mentee Completion */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Milestones Met</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">67%</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-emerald-400 font-semibold">On Track for Graduation</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Donezo Middle Row: Activity Analytics | Reminders | Mentee Milestones ══ */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Donezo Card 1: Mentoring Analytics (Pill Bars with Tooltip) */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Engagement Analytics</h3>
              <span className="text-xs text-black/50 dark:text-white/50 font-medium">Cadence</span>
            </div>

            {/* Pill-Shaped Vertical Bars matching Donezo Reference */}
            <div className="flex items-end justify-between gap-2 h-44 px-2 pt-6 pb-2">
              {weeklyPills.map((col, idx) => (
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
            <span>Average: 4.2 hrs/wk</span>
            <span className="text-emerald-400 font-bold">+18% Cadence</span>
          </div>
        </div>

        {/* Donezo Card 2: Reminders Card */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Reminders</h3>
              <span className="badge-yellow">Confirmed</span>
            </div>

            <div className="mt-2 space-y-1">
              <h4 className="text-lg font-bold text-black dark:text-white leading-tight">
                Meeting with Ananya Sharma
              </h4>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                Time : 03.00 pm - 04.00 pm
              </p>
              <p className="text-xs text-black/70 dark:text-white/70 mt-2 leading-relaxed">
                Mock technical interview & system architecture evaluation.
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

        {/* Donezo Card 3: Mentee Milestones List */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-black dark:text-white text-sm">Mentee Milestones</h3>
              <Link to="/mentor/mentees" className="btn-secondary py-1 px-2.5 text-[11px]">
                <Plus size={12} /> New
              </Link>
            </div>

            <div className="space-y-2 mt-2">
              {menteeMilestones.map((item) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-black/10 dark:bg-white/10 flex items-center justify-center text-black dark:text-white shrink-0">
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
            to="/mentor/mentees"
            className="text-xs font-bold text-emerald-400 hover:underline pt-3 border-t border-black/10 dark:border-white/10 text-right block"
          >
            All Mentee Items →
          </Link>
        </div>
      </div>

      {/* ══ Donezo Bottom Row: Collaboration | Progress Semicircle | Time Tracker ══ */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Donezo Card 1: Team Collaboration */}
        <div className="card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-black dark:text-white text-sm">Mentorship Pair</h3>
              <Link to="/mentor/mentees" className="btn-secondary py-1 px-2.5 text-[11px]">
                View Roster
              </Link>
            </div>

            <div className="space-y-3 mt-1">
              {pairedMentee.map((member, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-black/10 dark:bg-white/15 flex items-center justify-center font-bold text-xs text-black dark:text-white shrink-0">
                      {member.initial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-black dark:text-white truncate">{member.name}</p>
                      <p className="text-[10px] text-black/50 dark:text-white/50 truncate">{member.role}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      member.status === 'Completed'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : member.status === 'In Progress'
                        ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
                        : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
                    }`}
                  >
                    {member.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-black/50 dark:text-white/50">
            <span>Voluntary Policy: Zero Star Ratings</span>
            <span className="badge-yellow text-[9px]">Verified</span>
          </div>
        </div>

        {/* Donezo Card 2: Mentee Progress Semicircle Gauge */}
        <div className="card p-5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between mb-1">
            <h3 className="font-bold text-black dark:text-white text-sm">Mentee Progress</h3>
            <span className="badge-emerald">Curriculum</span>
          </div>

          {/* Semicircle Gauge matching Donezo */}
          <div className="relative w-48 h-28 flex flex-col items-center justify-end my-2">
            <svg className="w-48 h-28" viewBox="0 0 200 110">
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="rgba(0, 0, 0, 0.08)"
                className="stroke-black/10 dark:stroke-white/10"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="#059669"
                strokeWidth="20"
                strokeDasharray="251.2"
                strokeDashoffset={251.2 * (1 - 0.67)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute bottom-2 flex flex-col items-center">
              <span className="text-3xl font-black text-black dark:text-white leading-none">67%</span>
              <span className="text-[10px] text-black/50 dark:text-white/50 font-bold tracking-wider mt-1 uppercase">Curriculum Done</span>
            </div>
          </div>

          {/* Donezo Legend */}
          <div className="w-full pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-center gap-4 text-[11px] text-black/60 dark:text-white/60">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Completed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              In Progress
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-black/30 dark:bg-white/30" />
              Pending
            </span>
          </div>
        </div>

        {/* Donezo Card 3: Time Tracker with Wavy Topographic Background */}
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-950 via-zinc-950 to-black border border-emerald-500/40 text-white flex flex-col justify-between relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)]">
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
            <span className="text-xs font-bold uppercase tracking-wider text-white/80">Session Tracker</span>
            <span className="badge-emerald text-[9px] py-0 px-2 font-mono">Live</span>
          </div>

          <div className="relative z-10 my-4 text-center">
            <p className="text-4xl font-mono font-bold tracking-wider text-white drop-shadow-[0_2px_12px_rgba(16,185,129,0.5)]">
              {formatTime(timerSeconds)}
            </p>
            <p className="text-xs text-white/60 mt-1">Verified Mentorship Sync</p>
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