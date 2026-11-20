import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, Calendar, MessageSquare, Video,
  FileText, Plus, Check, Trash2, X, Target, Clock, ShieldCheck
} from 'lucide-react';
import {
  getAssignedMentees,
  AssignedMentee,
  allotTaskToMentee,
  toggleMenteeTask,
  deleteMenteeTask,
  confirmMeeting,
} from '@/mock/mentorData';
import { mentorsApi } from '@/api/mentors';

export default function MentorMentees() {
  const [mentees, setMentees] = useState<AssignedMentee[]>([]);

  // Task Allotment Modal State
  const [taskModalMenteeId, setTaskModalMenteeId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('Architecture');

  // Log Session Modal State
  const [logModalMenteeId, setLogModalMenteeId] = useState<string | null>(null);
  const [logTopic, setLogTopic] = useState('');
  const [logDuration, setLogDuration] = useState('45');
  const [logNotes, setLogNotes] = useState('');

  useEffect(() => {
    let isMounted = true;
    async function loadMentees() {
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
              goal: st.mentoring_needs || st.career_interests?.join(', ') || 'Career transition & mentoring',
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
          return;
        }
      } catch (err) {
        console.warn('Could not fetch mentees from backend', err);
      }
      if (isMounted) setMentees([]);
    }

    loadMentees();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleConfirmMeeting(id: string) {
    if (id.includes('-') && id.length > 30) {
      try {
        await mentorsApi.confirmAttendance(id);
      } catch (err) {
        console.warn('API confirmAttendance failed', err);
      }
    }
    setMentees((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, meetingCount: m.meetingCount + 1, pendingMeetingConfirm: false } : m
      )
    );
  }

  async function handleSaveSessionLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTopic.trim() || !logModalMenteeId) return;

    if (logModalMenteeId.includes('-') && logModalMenteeId.length > 30) {
      try {
        await mentorsApi.createSession(logModalMenteeId, {
          topic: logTopic.trim(),
          scheduled_at: new Date(Date.now() + 86400000).toISOString(),
          duration_minutes: Number(logDuration) || 45,
          notes: logNotes.trim(),
        });
      } catch (err) {
        console.warn('API createSession failed', err);
      }
    }

    setMentees((prev) =>
      prev.map((m) =>
        m.id === logModalMenteeId
          ? { ...m, meetingCount: m.meetingCount + 1, pendingMeetingConfirm: false }
          : m
      )
    );
    setLogModalMenteeId(null);
    setLogTopic('');
    setLogNotes('');
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim() || !taskModalMenteeId) return;

    if (taskModalMenteeId.includes('-') && taskModalMenteeId.length > 30) {
      try {
        await mentorsApi.createProgressUpdate(taskModalMenteeId, {
          goal_title: newTaskTitle.trim(),
          milestone: newTaskCategory,
          notes: newTaskDue.trim() || 'Upcoming Review',
          task_completed: false,
          progress_percent: 0,
        });
      } catch (err) {
        console.warn('Failed to allot task to backend', err);
      }
    } else {
      allotTaskToMentee(taskModalMenteeId, {
        title: newTaskTitle.trim(),
        due: newTaskDue.trim() || 'Upcoming Review',
        category: newTaskCategory,
      });
    }

    setMentees((prev) =>
      prev.map((m) =>
        m.id === taskModalMenteeId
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

    setTaskModalMenteeId(null);
    setNewTaskTitle('');
    setNewTaskDue('');
  }

  function handleToggleTask(menteeId: string, taskId: string) {
    setMentees((prev) =>
      prev.map((m) =>
        m.id === menteeId
          ? {
              ...m,
              tasks: m.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
            }
          : m
      )
    );
  }

  function handleDeleteTask(menteeId: string, taskId: string) {
    setMentees((prev) =>
      prev.map((m) =>
        m.id === menteeId
          ? {
              ...m,
              tasks: m.tasks.filter((t) => t.id !== taskId),
            }
          : m
      )
    );
  }

  const targetTaskMentee = mentees.find((m) => m.id === taskModalMenteeId);
  const targetLogMentee = mentees.find((m) => m.id === logModalMenteeId);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">
            My Mentee Roster
          </h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Active dedicated mentees &bull; Allot individual tasks, track milestones, and verify sessions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge-emerald text-xs">
            {mentees.length} Active Mentees Allotted
          </span>
        </div>
      </div>

      {/* Mentees Cards */}
      <div className="space-y-6">
        {mentees.map((mentee) => {
          const completedCount = mentee.tasks.filter((t) => t.done).length;
          const totalCount = mentee.tasks.length;
          const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

          return (
            <div key={mentee.id} className="card p-6 space-y-5 hover-lift">
              {/* Mentee Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-white text-xl shrink-0 ${mentee.avatarColor} shadow-md`}>
                    {mentee.initial}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-black dark:text-white text-lg tracking-tight">
                        {mentee.studentName}
                      </h3>
                      <span className="text-xs text-black/50 dark:text-white/50 font-mono">
                        ({mentee.roll})
                      </span>
                      <span className="badge-emerald text-[10px]">
                        {mentee.term}
                      </span>
                    </div>

                    <p className="text-xs text-black/70 dark:text-white/70 mt-1">
                      <strong className="text-black dark:text-white">{mentee.degree}</strong>
                    </p>

                    <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                      <strong>Career Goal:</strong> {mentee.goal}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/dashboard/mentor/messages?mentee=${mentee.id}`}
                    className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <MessageSquare size={14} />
                    <span>Chat with {mentee.studentName.split(' ')[0]}</span>
                  </Link>

                  <a
                    href="https://meet.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video size={14} className="text-emerald-500" />
                    <span>Meet</span>
                  </a>
                </div>
              </div>

              {/* Mentee Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3.5 border-y border-black/10 dark:border-white/10 text-center">
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Allotted On</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.startDate}</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Sessions Held</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.meetingCount} Completed</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Next Meeting</p>
                  <p className="text-xs font-bold text-black dark:text-white font-mono">{mentee.nextMeeting}</p>
                </div>
                <div>
                  <p className="text-[11px] text-black/50 dark:text-white/50 mb-0.5">Task Progress</p>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">{pct}% ({completedCount}/{totalCount})</p>
                </div>
              </div>

              {/* Tasks Allotted to this Specific Mentee */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target size={15} className="text-emerald-500" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                      Tasks Allotted to {mentee.studentName}
                    </h4>
                    <span className="text-[10px] font-mono text-black/40 dark:text-white/40">
                      ({completedCount}/{totalCount} Completed)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTaskModalMenteeId(mentee.id)}
                    className="btn-secondary py-1 px-2.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Allot New Task</span>
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {mentee.tasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2 group hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(mentee.id, task.id)}
                          aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                          className={`w-5 h-5 rounded-md flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                            task.done
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'border border-black/20 dark:border-white/30 hover:border-emerald-500'
                          }`}
                        >
                          {task.done && <Check size={12} />}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${task.done ? 'line-through text-black/40 dark:text-white/40' : 'text-black dark:text-white'}`}>
                            {task.title}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] text-black/40 dark:text-white/40 font-mono mt-0.5">
                            <span>Due: {task.due}</span>
                            <span>&bull;</span>
                            <span>{task.category}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteTask(mentee.id, task.id)}
                        aria-label="Delete task"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-black/40 hover:text-red-500 dark:text-white/40 dark:hover:text-red-400 transition cursor-pointer shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}

                  {mentee.tasks.length === 0 && (
                    <div className="col-span-2 py-4 text-center text-xs text-black/40 dark:text-white/40">
                      No tasks currently allotted. Click &ldquo;Allot New Task&rdquo; to assign one.
                    </div>
                  )}
                </div>
              </div>

              {/* Session Verification Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10 dark:border-white/10">
                {mentee.pendingMeetingConfirm ? (
                  <button
                    onClick={() => handleConfirmMeeting(mentee.id)}
                    className="btn-yellow text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 size={14} />
                    <span>Confirm Session Attendance</span>
                  </button>
                ) : (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 size={14} />
                    <span>Attendance Verified</span>
                  </span>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => setLogModalMenteeId(mentee.id)}
                    className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={13} />
                    <span>Log Session</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ══ Allot Task Modal ══ */}
      {taskModalMenteeId && targetTaskMentee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl animate-in zoom-in-95">
            <button
              onClick={() => setTaskModalMenteeId(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">
                Allot Task to {targetTaskMentee.studentName}
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                This task will be assigned specifically to this mentee&apos;s milestone tracker.
              </p>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3">
              <div>
                <label className="label">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement Dockerized API & benchmark latency"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="input text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Due Date</label>
                  <input
                    type="text"
                    placeholder="e.g. Nov 30, 2026"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="input text-xs"
                  />
                </div>

                <div>
                  <label className="label">Category</label>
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

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalMenteeId(null)}
                  className="btn-ghost py-2 px-3 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer shadow-md"
                >
                  Allot Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══ Log Session Modal ══ */}
      {logModalMenteeId && targetLogMentee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl animate-in zoom-in-95">
            <button
              onClick={() => setLogModalMenteeId(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-lg font-bold text-black dark:text-white">
                Log Mentorship Session &bull; {targetLogMentee.studentName}
              </h3>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Voluntary IIT Madras Mentorship Verification
              </p>
            </div>

            <form onSubmit={handleSaveSessionLog} className="space-y-3">
              <div>
                <label className="label">Discussion Topic</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed Cache Design & Mock Technical Round"
                  value={logTopic}
                  onChange={(e) => setLogTopic(e.target.value)}
                  className="input text-xs"
                />
              </div>

              <div>
                <label className="label">Duration (minutes)</label>
                <select
                  value={logDuration}
                  onChange={(e) => setLogDuration(e.target.value)}
                  className="input text-xs font-mono"
                >
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                  <option value="90">90 minutes</option>
                </select>
              </div>

              <div>
                <label className="label">Action Items / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Milestones agreed for next review..."
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  className="input text-xs resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLogModalMenteeId(null)}
                  className="btn-ghost py-2 px-3 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary py-2 px-4 text-xs font-bold cursor-pointer shadow-md"
                >
                  Save &amp; Verify Log
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
