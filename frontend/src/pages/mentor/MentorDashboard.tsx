import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Video, Target, Play, Pause, Square, Plus, Check, Trash2,
  Cpu, Code2, FileText, ArrowUpRight, MessageSquare,
  Users, CheckCircle2, Sparkles, Clock, Calendar
} from 'lucide-react';
import {
  getAssignedMentees,
  AssignedMentee,
  allotTaskToMentee,
  toggleMenteeTask,
  deleteMenteeTask,
} from '@/mock/mentorData';
import IncomingRequestsPanel from '@/components/mentor/IncomingRequestsPanel';
import { mentorsApi } from '@/api/mentors';

function formatTime(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const mins = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function MentorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mentees, setMentees] = useState<AssignedMentee[]>([]);
  const [selectedMenteeId, setSelectedMenteeId] = useState<string>('m-1');

  // Task Allotment Form State
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Architecture');
  const [isAddingTask, setIsAddingTask] = useState(false);

  // Live Timer State
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(5048);

  useEffect(() => {
    let isMounted = true;

    async function loadBackendMentees() {
      try {
        const apiMentees = await mentorsApi.getMentees();
        if (Array.isArray(apiMentees) && isMounted) {
          const mapped: AssignedMentee[] = apiMentees.map((m: any, idx: number) => {
            const st = m.student || {};
            const rel = m.relationship || {};
            const name = st.display_name || 'Student Mentee';
            const initial = name.split(' ').map((p: string) => p[0]).join('').toUpperCase().slice(0, 2);
            return {
              id: rel.id || `m-backend-${idx}`,
              studentName: name,
              roll: st.email || st.cohort || 'IITM BS',
              degree: st.program ? `${st.program}${st.academic_level ? ' (' + st.academic_level + ')' : ''}` : 'BS Data Science',
              term: st.academic_level || 'Degree Level',
              cgpa: 8.7,
              initial: initial || 'SM',
              avatarColor: idx % 2 === 0 ? 'bg-emerald-600' : 'bg-yellow-500',
              goal: st.mentoring_needs || st.career_interests?.join(', ') || 'Career transition and guidance',
              startDate: rel.started_at ? rel.started_at.split('T')[0] : 'Recent',
              meetingCount: m.session_summary?.completed || 0,
              nextMeeting: 'To be scheduled',
              meetingTime: 'Google Meet',
              pendingMeetingConfirm: false,
              status: 'On Track',
              unreadCount: 0,
              tasks: [],
              messages: [],
            };
          });

          setMentees(mapped);
          if (mapped.length > 0 && !mapped.some((m) => m.id === selectedMenteeId)) {
            setSelectedMenteeId(mapped[0].id);
          }
          return;
        }
      } catch (err) {
        console.warn('Could not load mentees from backend', err);
      }

      if (isMounted) {
        setMentees([]);
      }
    }

    loadBackendMentees();
    return () => {
      isMounted = false;
    };
  }, [selectedMenteeId]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const activeMentee = mentees.find((m) => m.id === selectedMenteeId) || mentees[0];

  useEffect(() => {
    if (!activeMentee?.id || !activeMentee.id.includes('-') || activeMentee.id.length < 30) return;
    let isMounted = true;

    async function loadTasks() {
      try {
        const updates = await mentorsApi.getProgressUpdates(activeMentee.id);
        if (Array.isArray(updates) && isMounted) {
          const mappedTasks = updates.map((p: any) => ({
            id: p.id,
            title: p.goal_title,
            due: p.notes || 'Ongoing',
            category: p.milestone || 'General',
            done: p.task_completed || p.progress_percent === 100,
          }));
          setMentees((prev) =>
            prev.map((m) => (m.id === activeMentee.id ? { ...m, tasks: mappedTasks } : m))
          );
        }
      } catch (err) {
        console.warn('Could not load mentee progress tasks from backend', err);
      }
    }

    loadTasks();
    return () => {
      isMounted = false;
    };
  }, [activeMentee?.id]);

  async function handleAllotTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !activeMentee) return;

    if (activeMentee.id.includes('-') && activeMentee.id.length > 30) {
      try {
        await mentorsApi.createProgressUpdate(activeMentee.id, {
          goal_title: newTaskTitle.trim(),
          milestone: newTaskCategory,
          notes: newTaskDue.trim() || 'Upcoming Review',
          task_completed: false,
          progress_percent: 0,
        });
        const updates = await mentorsApi.getProgressUpdates(activeMentee.id);
        if (Array.isArray(updates)) {
          const newTasks = updates.map((p: any) => ({
            id: p.id,
            title: p.goal_title,
            due: p.notes || 'Upcoming Review',
            category: p.milestone || 'General',
            done: p.task_completed || p.progress_percent === 100,
          }));
          setMentees((prev) =>
            prev.map((m) => (m.id === activeMentee.id ? { ...m, tasks: newTasks } : m))
          );
        }
      } catch (err) {
        console.warn('Failed to allot task to backend', err);
      }
    } else {
      allotTaskToMentee(activeMentee.id, {
        title: newTaskTitle.trim(),
        due: newTaskDue.trim() || 'Upcoming Review',
        category: newTaskCategory,
      });
      setMentees((prev) =>
        prev.map((m) =>
          m.id === activeMentee.id
            ? {
                ...m,
                tasks: [
                  ...m.tasks,
                  {
                    id: `task-${Date.now()}`,
                    title: newTaskTitle.trim(),
                    due: newTaskDue.trim() || 'Upcoming Review',
                    category: newTaskCategory,
                    done: false,
                  },
                ],
              }
            : m
        )
      );
    }

    setNewTaskTitle('');
    setNewTaskDue('');
    setIsAddingTask(false);
  }

  function handleToggleTask(taskId: string) {
    if (!activeMentee) return;
    setMentees((prev) =>
      prev.map((m) =>
        m.id === activeMentee.id
          ? {
              ...m,
              tasks: m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : m
      )
    );
  }

  function handleDeleteTask(taskId: string) {
    if (!activeMentee) return;
    setMentees((prev) =>
      prev.map((m) =>
        m.id === activeMentee.id
          ? {
              ...m,
              tasks: m.tasks.filter((t) => t.id !== taskId),
            }
          : m
      )
    );
  }

  // Calculate stats
  const totalTasks = activeMentee?.tasks.length || 0;
  const completedTasks = activeMentee?.tasks.filter((t) => t.done).length || 0;
  const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const totalSessionsHeld = mentees.reduce((acc, m) => acc + m.meetingCount, 0);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      {/* ══ Header ══ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">
            Mentor Workspace
          </h1>
          <p className="text-xs text-black/60 dark:text-white/50 mt-0.5">
            Manage your assigned mentees, allot personalized tasks, and conduct 1-on-1 sessions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/dashboard/mentor/mentees"
            className="btn-secondary py-2 px-3.5 text-xs font-bold flex items-center gap-1.5"
          >
            <Users size={14} />
            <span>Manage All Mentees</span>
          </Link>
          <Link
            to={`/dashboard/mentor/messages?mentee=${selectedMenteeId}`}
            className="btn-primary py-2 px-3.5 text-xs font-bold flex items-center gap-1.5 shadow-md"
          >
            <MessageSquare size={14} />
            <span>Chat with {activeMentee?.studentName.split(' ')[0]}</span>
          </Link>
        </div>
      </div>

      <IncomingRequestsPanel compact />

      {/* ══ Mentee Selector Bar (Multi-Mentee Support) ══ */}
      <div className="card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-black/50 dark:text-white/50 pl-2">
            Select Mentee:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {mentees.map((mentee) => {
              const isSelected = mentee.id === selectedMenteeId;
              return (
                <button
                  key={mentee.id}
                  type="button"
                  onClick={() => setSelectedMenteeId(mentee.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-md ring-1 ring-emerald-400/50'
                      : 'bg-black/5 dark:bg-white/5 text-black/70 dark:text-white/70 hover:bg-black/10 dark:hover:bg-white/10'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-black/10 dark:bg-white/10 text-black dark:text-white'}`}>
                    {mentee.initial}
                  </span>
                  <span>{mentee.studentName}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${isSelected ? 'bg-white/20 text-white' : 'text-black/50 dark:text-white/50'}`}>
                    {mentee.tasks.filter((t) => t.done).length}/{mentee.tasks.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 pl-2 sm:pl-0 text-xs text-black/60 dark:text-white/60">
          <span className="badge-emerald text-[10px]">
            {mentees.length} Active Mentees Allotted
          </span>
        </div>
      </div>

      {/* ══ Top Metric Cards ══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Selected Mentee Info */}
        <div className="rounded-2xl p-5 bg-emerald-600 text-white relative flex flex-col justify-between hover-lift border border-white/20 backdrop-blur-xl shadow-[0_8px_30px_rgba(5,150,105,0.35)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white/90">Selected Mentee</span>
            <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <ArrowUpRight size={14} className="text-white" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-2xl font-bold truncate">{activeMentee?.studentName}</p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/20 text-white font-mono">
                {activeMentee?.roll}
              </span>
              <span className="text-xs text-white/80 truncate">{activeMentee?.degree.split('in ')[1] || activeMentee?.degree}</span>
            </div>
          </div>
        </div>

        {/* Total Sessions Conducted */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Sessions Held</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <Calendar size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">
              {String(totalSessionsHeld).padStart(2, '0')}
            </p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 font-mono">
                {activeMentee?.meetingCount} with {activeMentee?.studentName.split(' ')[0]}
              </span>
            </div>
          </div>
        </div>

        {/* Next Scheduled Sync */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Next Sync</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <Clock size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-2xl font-bold font-mono text-black dark:text-white">
              {activeMentee?.nextMeeting}
            </p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-yellow-600 dark:text-yellow-400 font-semibold truncate">
                {activeMentee?.meetingTime}
              </span>
            </div>
          </div>
        </div>

        {/* Task Completion Rate */}
        <div className="card p-5 flex flex-col justify-between hover-lift">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">Tasks Complete</span>
            <div className="w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
              <Target size={14} className="text-black/70 dark:text-white/70" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-bold font-mono text-black dark:text-white">
              {completionPercentage}%
            </p>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                {completedTasks} of {totalTasks} milestones met
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ══ Main Interactive Grid ══ */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* ── COLUMN 1: MENTEE TASK ALLOTMENT (Replaces Engagement Analytics) ── */}
        <div className="lg:col-span-7 card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-black dark:text-white text-base">
                  Allotted Tasks &amp; Milestones
                </h3>
                <span className="badge-emerald text-[10px]">
                  {activeMentee?.studentName}
                </span>
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Allot, track, and check off tailored goals for this specific student.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAddingTask(!isAddingTask)}
              className="btn-primary py-1.5 px-3 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus size={13} />
              <span>{isAddingTask ? 'Cancel' : 'Allot Task'}</span>
            </button>
          </div>

          {/* Inline Allot New Task Form */}
          {isAddingTask && (
            <form onSubmit={handleAllotTask} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-black dark:text-white flex items-center gap-1.5">
                  <Plus size={13} className="text-emerald-500" />
                  Allot New Task to {activeMentee?.studentName}
                </span>
                <span className="text-[10px] text-black/50 dark:text-white/50 font-mono">
                  Assigned only to this mentee
                </span>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Task title (e.g. Implement Redis caching layer & benchmark latency)"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="input text-xs w-full"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Due date (e.g. Nov 30, 2026)"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="input text-xs"
                  />
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value)}
                    className="input text-xs"
                  >
                    <option value="Architecture">Architecture</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Interview">Interview Prep</option>
                    <option value="Database">Database / Cache</option>
                    <option value="Systems">Systems &amp; Kernel</option>
                    <option value="Career">Career &amp; Resume</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddingTask(false)}
                  className="btn-ghost py-1.5 px-3 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-1.5 px-4 text-xs font-bold cursor-pointer shadow-sm"
                >
                  Confirm &amp; Allot Task
                </button>
              </div>
            </form>
          )}

          {/* Task List for Active Mentee */}
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {activeMentee?.tasks.map((task) => (
              <div
                key={task.id}
                className="p-3 rounded-xl border border-black/10 dark:border-white/10 flex items-center justify-between bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task.id)}
                    aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      task.done
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-black/20 dark:border-white/30 hover:border-emerald-500'
                    }`}
                  >
                    {task.done && <Check size={14} />}
                  </button>

                  <div className="min-w-0">
                    <p className={`text-xs font-semibold leading-snug truncate ${task.done ? 'line-through text-black/40 dark:text-white/40' : 'text-black dark:text-white'}`}>
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-mono text-black/50 dark:text-white/50">
                        Due: {task.due}
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-black/10 dark:bg-white/10 text-black/70 dark:text-white/70">
                        {task.category}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteTask(task.id)}
                  aria-label="Delete task"
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-black/40 hover:text-red-500 dark:text-white/40 dark:hover:text-red-400 transition cursor-pointer shrink-0 ml-2"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}

            {activeMentee?.tasks.length === 0 && (
              <div className="py-8 text-center text-xs text-black/40 dark:text-white/40">
                No tasks allotted yet for {activeMentee.studentName}. Click &ldquo;Allot Task&rdquo; to assign one.
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs text-black/50 dark:text-white/50">
            <span>Student Goal: <strong className="text-black dark:text-white">{activeMentee?.goal}</strong></span>
          </div>
        </div>

        {/* ── COLUMN 2: UPCOMING SYNC & MULTI-MENTEE ROSTER ── */}
        <div className="lg:col-span-5 space-y-5">
          {/* Active Meeting Reminder */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-black/50 dark:text-white/50 uppercase tracking-wider">
                Scheduled Session
              </span>
              <span className="badge-yellow">Confirmed</span>
            </div>

            <div>
              <h4 className="text-lg font-bold text-black dark:text-white leading-tight">
                1-on-1 with {activeMentee?.studentName}
              </h4>
              <p className="text-xs text-black/60 dark:text-white/60 mt-1 font-mono">
                {activeMentee?.nextMeeting} &bull; {activeMentee?.meetingTime}
              </p>
              <p className="text-xs text-black/70 dark:text-white/70 mt-2 leading-relaxed bg-black/5 dark:bg-white/5 p-2.5 rounded-xl border border-black/10 dark:border-white/10">
                Discussing current milestone deliverables &amp; unblocking technical questions.
              </p>
            </div>

            <div className="pt-2 flex gap-2">
              <a
                href="https://meet.google.com"
                target="_blank"
                rel="noreferrer"
                className="btn-primary flex-1 py-2.5 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer shadow-md"
              >
                <Video size={15} />
                <span>Join Google Meet</span>
              </a>
              <Link
                to={`/dashboard/mentor/messages?mentee=${selectedMenteeId}`}
                className="btn-secondary py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <MessageSquare size={14} />
                <span>Chat</span>
              </Link>
            </div>
          </div>

          {/* All Assigned Mentees Quick Overview */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-black dark:text-white text-sm">
                My Allotted Mentees
              </h4>
              <Link to="/dashboard/mentor/mentees" className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                View Details &rarr;
              </Link>
            </div>

            <div className="space-y-2">
              {mentees.map((mentee) => {
                const isSelected = mentee.id === selectedMenteeId;
                return (
                  <div
                    key={mentee.id}
                    className={`p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                      isSelected
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : 'border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMenteeId(mentee.id)}
                      className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer flex-1"
                    >
                      <div className={`w-8 h-8 rounded-lg ${mentee.avatarColor} text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs`}>
                        {mentee.initial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-black dark:text-white truncate">
                          {mentee.studentName}
                        </p>
                        <p className="text-[10px] text-black/50 dark:text-white/50 truncate">
                          {mentee.term} &bull; {mentee.tasks.filter((t) => t.done).length}/{mentee.tasks.length} tasks
                        </p>
                      </div>
                    </button>

                    <Link
                      to={`/dashboard/mentor/messages?mentee=${mentee.id}`}
                      className="p-1.5 rounded-lg text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/15 transition shrink-0 ml-2"
                      title={`Message ${mentee.studentName}`}
                    >
                      <MessageSquare size={14} />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ══ Bottom Row: Progress & Session Tracker ══ */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Mentee Progress Gauge */}
        <div className="card p-5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between mb-1">
            <div>
              <h3 className="font-bold text-black dark:text-white text-sm">
                Curriculum &amp; Milestone Progress
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50">
                {activeMentee?.studentName} &bull; {activeMentee?.degree}
              </p>
            </div>
            <span className="badge-emerald">{activeMentee?.status}</span>
          </div>

          <div className="relative w-48 h-28 flex flex-col items-center justify-end my-3">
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
                strokeDashoffset={251.2 * (1 - (completionPercentage / 100))}
                strokeLinecap="round"
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute bottom-2 flex flex-col items-center">
              <span className="text-3xl font-black text-black dark:text-white leading-none">
                {completionPercentage}%
              </span>
              <span className="text-[10px] text-black/50 dark:text-white/50 font-bold tracking-wider mt-1 uppercase">
                Milestones Met
              </span>
            </div>
          </div>

          <div className="w-full pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-center gap-4 text-[11px] text-black/60 dark:text-white/60">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Completed ({completedTasks})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              Pending ({totalTasks - completedTasks})
            </span>
          </div>
        </div>

        {/* Live Session Tracker Stopwatch */}
        <div className="tracker-card rounded-2xl p-5 bg-gradient-to-br from-emerald-950 via-zinc-950 to-black border border-emerald-500/40 text-white flex flex-col justify-between relative overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.8)]">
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
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                Session Stopwatch
              </span>
              <p className="text-[10px] text-emerald-300 font-mono mt-0.5">
                Active: {activeMentee?.studentName}
              </p>
            </div>
            <span className="badge-emerald text-[9px] py-0 px-2 font-mono">Live Sync</span>
          </div>

          <div className="relative z-10 my-4 text-center">
            <p className="text-4xl font-mono font-bold tracking-wider text-white drop-shadow-[0_2px_12px_rgba(16,185,129,0.5)]">
              {formatTime(timerSeconds)}
            </p>
            <p className="text-xs text-white/60 mt-1">Verified Mentorship Interaction</p>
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
