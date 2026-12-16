import { useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Code2,
  ExternalLink,
  Github,
  GraduationCap,
  Linkedin,
  Mail,
  MessageSquare,
  Sparkles,
  X,
} from 'lucide-react';
import { useDialogModal } from '@/hooks/useDialogModal';
import { parseMentorAvailability } from '@/utils/mentorAvailability';
import { toSafeExternalUrl } from '@/utils/url';

export interface MentorProfileDetails {
  id?: string | null;
  display_name?: string | null;
  email?: string | null;
  category?: string | null;
  degree_track?: string | null;
  graduation_year?: number | null;
  csr_partner_org?: string | null;
  current_role?: string | null;
  company?: string | null;
  industry?: string | null;
  years_experience?: number | null;
  skills?: string[];
  specializations?: string[];
  bio?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  preferred_communication?: string | null;
  is_verified?: boolean;
  is_available?: boolean;
  availability?: Record<string, unknown> | null;
  available_slots?: string[];
}

interface MentorProfileModalProps {
  mentor: MentorProfileDetails | null;
  open: boolean;
  onClose: () => void;
}

function getInitials(name?: string | null): string {
  const parts = String(name || 'Mentor')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'M';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function readStoredMentorGithubUrl(mentorId?: string | null): string {
  if (!mentorId) return '';
  try {
    return window.localStorage.getItem(`mentorlink_mentor_github_url_${mentorId}`) || '';
  } catch {
    return '';
  }
}

function formatCommunicationPreference(raw?: string | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  return clean
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function formatCategory(raw?: string | null): string {
  const normalized = String(raw || '')
    .trim()
    .toLowerCase();
  if (!normalized) return '';
  if (normalized === 'alumni') return 'IITM Alumni Mentor';
  if (normalized === 'industry_expert' || normalized === 'industry') return 'Industry Mentor';
  if (normalized === 'csr_partner' || normalized === 'csr') return 'CSR Partner Mentor';
  return formatCommunicationPreference(raw);
}

/** Read-only mentor profile dialog opened from the Student Dashboard mentor card. */
export default function MentorProfileModal({ mentor, open, onClose }: MentorProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = Boolean(open && mentor);

  useDialogModal(dialogRef, isOpen, onClose);

  const availGithub =
    mentor?.availability && typeof mentor.availability.github_url === 'string'
      ? mentor.availability.github_url
      : '';
  const githubUrl = toSafeExternalUrl(
    mentor?.github_url || availGithub || readStoredMentorGithubUrl(mentor?.id),
  );
  const linkedinUrl = toSafeExternalUrl(mentor?.linkedin_url);

  const specialties = Array.isArray(mentor?.specializations)
    ? mentor.specializations.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const skills = Array.isArray(mentor?.skills)
    ? mentor.skills.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const parsedAvailability = mentor
    ? parseMentorAvailability(mentor.availability, mentor.available_slots)
    : { days: [], timeSlots: [], slots: [] };

  const roleSummary = [mentor?.current_role, mentor?.company].filter(Boolean).join(' @ ');
  const metadataItems: Array<{ label: string; value: string; icon: typeof GraduationCap }> = [];

  if (typeof mentor?.graduation_year === 'number' && mentor.graduation_year > 0) {
    metadataItems.push({
      label: 'Graduating Year',
      value: `Class of ${mentor.graduation_year}`,
      icon: GraduationCap,
    });
  }
  if (mentor?.degree_track) {
    metadataItems.push({
      label: 'Degree / Track',
      value: mentor.degree_track,
      icon: Award,
    });
  }
  if (mentor?.industry) {
    metadataItems.push({
      label: 'Industry',
      value: mentor.industry,
      icon: Building2,
    });
  }
  if (typeof mentor?.years_experience === 'number' && mentor.years_experience >= 0) {
    metadataItems.push({
      label: 'Experience',
      value: `${mentor.years_experience} ${mentor.years_experience === 1 ? 'year' : 'years'}`,
      icon: Briefcase,
    });
  }
  if (mentor?.csr_partner_org) {
    metadataItems.push({
      label: 'Partner Org',
      value: mentor.csr_partner_org,
      icon: Building2,
    });
  }
  const commFormatted = formatCommunicationPreference(mentor?.preferred_communication);
  if (commFormatted) {
    metadataItems.push({
      label: 'Preferred Format',
      value: commFormatted,
      icon: MessageSquare,
    });
  }

  const categoryLabel = formatCategory(mentor?.category);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,36rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {mentor && (
        <div className="card w-full p-6 relative space-y-5 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
            aria-label="Close mentor profile"
          >
            <X size={18} />
          </button>

          {/* Header */}
          <div className="flex items-start gap-3.5 pr-8">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-xs">
              {getInitials(mentor.display_name)}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 id={titleId} className="text-lg font-bold tracking-tight break-words">
                  {mentor.display_name || 'Assigned Mentor'}
                </h1>
                {mentor.is_verified && (
                  <span className="badge-emerald text-[10px] inline-flex items-center gap-1">
                    <CheckCircle2 size={11} /> Verified
                  </span>
                )}
                {categoryLabel && <span className="badge-black text-[10px]">{categoryLabel}</span>}
              </div>

              {roleSummary && (
                <p className="text-xs font-medium text-black/75 dark:text-white/80 break-words">
                  {roleSummary}
                </p>
              )}

              {mentor.email && (
                <p className="text-[11px] text-black/55 dark:text-white/55 inline-flex items-center gap-1.5 break-all">
                  <Mail size={11} className="shrink-0" />
                  <span>{mentor.email}</span>
                </p>
              )}
            </div>
          </div>

          {/* Profile Highlights */}
          {metadataItems.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {metadataItems.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 flex items-start gap-2.5"
                >
                  <Icon
                    size={15}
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

          {/* External Profiles & Direct Message */}
          <div className="flex flex-wrap items-center gap-2">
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
            <Link
              to="/dashboard/student/messages"
              onClick={onClose}
              className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 ml-auto"
            >
              <MessageSquare size={13} />
              <span>Message Mentor</span>
            </Link>
          </div>

          {/* Bio */}
          {mentor.bio && mentor.bio.trim() && (
            <div className="space-y-1.5">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                About Mentor
              </h2>
              <p className="text-xs text-black/80 dark:text-white/85 leading-relaxed whitespace-pre-line break-words p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10">
                {mentor.bio}
              </p>
            </div>
          )}

          {/* Specialties */}
          {specialties.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 flex items-center gap-1.5">
                <Sparkles size={12} className="text-emerald-600 dark:text-emerald-400" />
                <span>Specialties</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {specialties.map((item) => (
                  <span
                    key={item}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25 break-words"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Skills */}
          {skills.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 flex items-center gap-1.5">
                <Code2 size={12} className="text-black/60 dark:text-white/60" />
                <span>Technical Skills</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/5 dark:bg-white/10 text-black/80 dark:text-white/85 border border-black/10 dark:border-white/10 break-words"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Weekly Slots */}
          {parsedAvailability.slots.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 flex items-center gap-1.5">
                <CalendarClock size={12} className="text-emerald-600 dark:text-emerald-400" />
                <span>Weekly Mentoring Slots</span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {parsedAvailability.slots.map((slot) => (
                  <span
                    key={slot}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-black/[0.04] dark:bg-white/[0.06] text-black/75 dark:text-white/80 border border-black/10 dark:border-white/10"
                  >
                    {slot}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
