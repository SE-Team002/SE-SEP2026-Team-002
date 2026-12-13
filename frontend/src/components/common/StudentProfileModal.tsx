import { useState } from 'react';
import { X, FileText, Briefcase, GraduationCap, ExternalLink } from 'lucide-react';
import { studentsApi, type StudentDetails } from '@/api/students';

interface StudentProfileModalProps {
  student: StudentDetails;
  onClose: () => void;
}

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

function Chips({ items }: { items?: string[] }) {
  if (!items || items.length === 0) return <span className="text-black/40 dark:text-white/40">—</span>;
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

/** Read-only student profile for mentors and admins, with a checked resume link. */
export default function StudentProfileModal({ student, onClose }: StudentProfileModalProps) {
  const [checking, setChecking] = useState(false);
  const [resumeMessage, setResumeMessage] = useState('');

  async function openResume() {
    setChecking(true);
    setResumeMessage('');
    // Open the tab inside the click so pop-up blockers allow it, then point it
    // at the resume once the link has been re-checked (or close it).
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

  const rows: Array<[string, React.ReactNode]> = [
    ['Target roles', <Chips key="roles" items={student.target_roles} />],
    ['Career interests', <Chips key="interests" items={student.career_interests} />],
    ['Industries', <Chips key="industries" items={student.target_industries} />],
    ['Mentoring needs', student.mentoring_needs || '—'],
    ['Preferred slots', <Chips key="slots" items={student.preferred_slots} />],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
      <div className="card w-full max-w-lg p-6 relative space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto text-black dark:text-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 text-black/50 dark:text-white/50"
        >
          <X size={18} />
        </button>
        <div>
          <h2 className="text-lg font-bold">{student.display_name}</h2>
          {student.email && <p className="text-xs text-black/50 dark:text-white/50 font-mono">{student.email}</p>}
          <p className="text-xs text-black/60 dark:text-white/60 mt-1 flex items-center gap-1.5">
            <GraduationCap size={13} />
            {student.program || 'Program not set'}
            {student.academic_level ? ` · ${student.academic_level}` : ''}
            {student.cgpa != null ? ` · CGPA ${student.cgpa}` : ''}
          </p>
          {student.current_position && (
            <p className="text-xs text-black/60 dark:text-white/60 mt-0.5 flex items-center gap-1.5">
              <Briefcase size={13} /> {student.current_position}
            </p>
          )}
        </div>

        {student.bio && <p className="text-xs text-black/70 dark:text-white/70 whitespace-pre-line">{student.bio}</p>}

        {(student.linkedin_url || student.github_url) && (
          <div className="flex flex-wrap gap-3 text-xs">
            {[
              ['LinkedIn', student.linkedin_url],
              ['GitHub', student.github_url],
            ].map(([label, url]) =>
              url ? (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <ExternalLink size={12} /> {label}
                </a>
              ) : null,
            )}
          </div>
        )}

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-black/60 dark:text-white/60">Skills</p>
          <Chips items={student.skills} />
        </div>

        <dl className="space-y-2.5 text-xs">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[120px_1fr] gap-2 items-start">
              <dt className="text-[11px] font-semibold text-black/60 dark:text-white/60">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1.5">
          {student.resume_url ? (
            <button
              type="button"
              onClick={openResume}
              disabled={checking}
              className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileText size={13} /> {checking ? 'Checking link…' : 'View resume'}
            </button>
          ) : (
            <p className="text-xs text-black/50 dark:text-white/50">No resume added yet.</p>
          )}
          {resumeMessage && <p className="text-[11px] text-amber-600 dark:text-amber-400">{resumeMessage}</p>}
        </div>
      </div>
    </div>
  );
}
