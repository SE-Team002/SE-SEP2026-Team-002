import { useId, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  ExternalLink,
  FileText,
  FolderGit2,
  Github,
  GraduationCap,
  Hash,
  Linkedin,
  Mail,
  X,
} from 'lucide-react';
import { studentsApi, type StudentDetails } from '@/api/students';
import { useDialogModal } from '@/hooks/useDialogModal';
import type { PinnedArtifactItem } from '@/utils/syncBriefArtifacts';
import { toSafeExternalUrl } from '@/utils/url';

interface StudentProfileModalProps {
  student: StudentDetails | null;
  open?: boolean;
  pinnedArtifacts?: PinnedArtifactItem[];
  onClose: () => void;
  /** Mentorship request profiles hide preferred slots. Scheduling views keep them. */
  showPreferredSlots?: boolean;
}

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

function getInitials(name?: string | null): string {
  const parts = String(name || 'Student')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'S';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function Chips({ items }: { items?: string[] }) {
  if (!items || items.length === 0) {
    return <span className="text-black/40 dark:text-white/40">Not specified</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="badge-yellow px-2 py-0.5 text-[10px] font-semibold">
          {item}
        </span>
      ))}
    </div>
  );
}

/** Read-only student profile modal for mentors and admins with links, academic context, and resume verification. */
export default function StudentProfileModal({
  student,
  open,
  pinnedArtifacts = [],
  onClose,
  showPreferredSlots = true,
}: StudentProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = Boolean((open ?? true) && student);
  useDialogModal(dialogRef, isOpen, onClose);

  const [checking, setChecking] = useState(false);
  const [resumeMessage, setResumeMessage] = useState('');

  async function openResume() {
    if (!student) return;
    setChecking(true);
    setResumeMessage('');
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const result = await studentsApi.getStudentResume(student.id);
      if (result.accessible && result.resume_url) {
        if (tab) tab.location.href = result.resume_url;
        else window.open(result.resume_url, '_blank', 'noopener,noreferrer');
        if (result.message) setResumeMessage(result.message);
      } else {
        tab?.close();
        setResumeMessage(result.message || 'This resume cannot be opened.');
      }
    } catch (err) {
      tab?.close();
      setResumeMessage(errorMessage(err, 'Unable to open the resume.'));
    } finally {
      setChecking(false);
    }
  }

  const linkedinUrl = toSafeExternalUrl(student?.linkedin_url);
  const githubUrl = toSafeExternalUrl(student?.github_url);
  const linkedArtifacts = pinnedArtifacts.filter((item) => item.kind === 'proof' && item.url);

  const highlightItems: Array<{ label: string; value: string; icon: typeof GraduationCap }> = [];
  if (student?.program) {
    highlightItems.push({ label: 'Degree Program', value: student.program, icon: GraduationCap });
  }
  if (student?.academic_level) {
    highlightItems.push({ label: 'Academic Level', value: student.academic_level, icon: Award });
  }
  if (student?.cohort) {
    highlightItems.push({ label: 'Cohort / Roll No.', value: student.cohort, icon: Hash });
  }
  if (student?.cgpa != null) {
    highlightItems.push({ label: 'CGPA', value: `${student.cgpa} / 10`, icon: Award });
  }
  if (student?.current_position) {
    highlightItems.push({ label: 'Current Role', value: student.current_position, icon: Briefcase });
  }

  const rows: Array<[string, React.ReactNode]> = [
    ['Target roles', <Chips key="roles" items={student?.target_roles} />],
    ['Career interests', <Chips key="interests" items={student?.career_interests} />],
    ['Preferred domains', <Chips key="domains" items={student?.preferred_domains} />],
    ['Industries', <Chips key="industries" items={student?.target_industries} />],
    ['Mentoring needs', student?.mentoring_needs || 'Not specified'],
    ...(showPreferredSlots
      ? ([['Preferred slots', <Chips key="slots" items={student?.preferred_slots} />]] as Array<[string, React.ReactNode]>)
      : []),
  ];

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,38rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {student && (
        <div className="card w-full p-6 relative space-y-4 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* Header */}
          <div className="flex items-start gap-3.5 pr-8">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-xs">
              {getInitials(student.display_name)}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="text-lg font-bold tracking-tight break-words">
                  {student.display_name}
                </h2>
                {student.academic_level && (
                  <span className="badge-emerald text-[10px]">{student.academic_level}</span>
                )}
              </div>
              {student.email && (
                <p className="text-xs text-black/55 dark:text-white/55 font-mono inline-flex items-center gap-1.5 break-all">
                  <Mail size={11} className="shrink-0" />
                  <span>{student.email}</span>
                </p>
              )}
            </div>
          </div>

          {/* Academic & Cohort Highlights */}
          {highlightItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {highlightItems.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 flex items-start gap-2"
                >
                  <Icon
                    size={14}
                    className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                      {label}
                    </p>
                    <p className="text-xs font-semibold text-black dark:text-white break-words">
                      {value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Profile Links & Resume */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {linkedinUrl && (
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
              >
                <Linkedin size={13} />
                <span>LinkedIn</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>
            )}
            {githubUrl && (
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
              >
                <Github size={13} />
                <span>GitHub</span>
                <ExternalLink size={11} className="opacity-70" />
              </a>
            )}
            {student.resume_url && (
              <button
                type="button"
                onClick={openResume}
                disabled={checking}
                className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <FileText size={13} />
                <span>{checking ? 'Checking link…' : 'View resume'}</span>
              </button>
            )}
            {!linkedinUrl && !githubUrl && !student.resume_url && (
              <p className="text-xs text-black/50 dark:text-white/50">
                No LinkedIn, GitHub, or resume link added by student yet.
              </p>
            )}
          </div>
          {resumeMessage && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">{resumeMessage}</p>
          )}

          {linkedArtifacts.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 flex items-center gap-1.5">
                <FolderGit2 size={12} className="text-emerald-600 dark:text-emerald-400" />
                <span>Shared Projects &amp; Portfolio Links</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {linkedArtifacts.map((art) => (
                  <a
                    key={art.id}
                    href={art.url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 hover:bg-emerald-500/20 inline-flex items-center gap-1"
                  >
                    <span>{art.title}</span>
                    <ExternalLink size={10} />
                  </a>
                ))}
              </div>
            </div>
          )}

          {student.bio && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                About Student
              </p>
              <p className="text-xs text-black/80 dark:text-white/85 whitespace-pre-line break-words p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10">
                {student.bio}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
              Skills
            </p>
            <Chips items={student.skills} />
          </div>

          <dl className="space-y-2.5 text-xs pt-2 border-t border-black/10 dark:border-white/10">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[130px_1fr] gap-2 items-start">
                <dt className="text-[11px] font-semibold text-black/60 dark:text-white/60">
                  {label}
                </dt>
                <dd className="min-w-0 break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </dialog>
  );
}
