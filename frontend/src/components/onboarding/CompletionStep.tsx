import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, Users } from 'lucide-react';
import type { Role } from './types';

interface Props {
  role: Role;
  mentorCapacity: number;
  mentorDays: string[];
  mentorTimeSlots: string[];
  mentorSlots: string[];
  mentorExpertise: string[];
  authError: string;
  /** False while an admin still has to verify the mentor. */
  mentorVerified?: boolean;
  /** Mentor signed up and waits for admin approval: no dashboard yet. */
  awaitingApproval?: boolean;
  onEditMentorProfile: () => void;
  handleCompleteAndGoDashboard: () => void;
}

export default function CompletionStep({
  role,
  mentorCapacity,
  mentorDays,
  mentorTimeSlots,
  mentorSlots,
  mentorExpertise,
  authError,
  mentorVerified = false,
  awaitingApproval = false,
  onEditMentorProfile,
  handleCompleteAndGoDashboard,
}: Props) {
  return (
    <div className="hazy-glass-card p-5 sm:p-6 space-y-4 text-center relative z-10">
      <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
        <CheckCircle2 size={26} />
      </div>

      <div>
        <h3 className="text-xl font-semibold hazy-title">
          {role === 'mentor'
            ? awaitingApproval
              ? 'Profile Submitted — Waiting for Admin Approval'
              : 'Mentor Schedule & Capacity Saved'
            : 'Student Profile Ready'}
        </h3>
        <p className="text-xs hazy-subtitle mt-1">
          {role === 'mentor' && awaitingApproval
            ? 'Your profile is saved. An admin will review your mentor account. You’ll be able to sign in and use the mentor dashboard once your account is approved.'
            : role === 'mentor'
            ? mentorVerified
              ? 'Students can now discover your profile and send requests for these times.'
              : 'An admin will verify your profile. Students can discover you and send requests once it is approved.'
            : 'Your academic profile and career preferences are active for mentor matching.'}
        </p>
      </div>

      {role === 'mentor' ? (
        <div className="p-4 rounded-xl hazy-control space-y-2.5 text-left text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="hazy-subtitle flex items-center gap-1.5">
              <Users size={13} className="text-emerald-600 dark:text-emerald-400" />
              Student Capacity
            </span>
            <span className="font-mono font-bold hazy-title">
              {mentorCapacity} student{mentorCapacity === 1 ? '' : 's'} max
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="hazy-subtitle flex items-center gap-1.5">
              <Calendar size={13} className="text-emerald-600 dark:text-emerald-400" />
              Preferred Days
            </span>
            <span className="font-semibold hazy-title">
              {mentorDays.length > 0 ? mentorDays.join(', ') : 'None selected'}
            </span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <span className="hazy-subtitle">Time Slots (IST)</span>
            <span className="font-mono text-right hazy-title">
              {mentorTimeSlots.length > 0 ? mentorTimeSlots.join(', ') : 'None selected'} ({mentorSlots.length} slot{mentorSlots.length === 1 ? '' : 's'})
            </span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <span className="hazy-subtitle">Domains</span>
            <span className="text-right font-semibold hazy-title">
              {mentorExpertise.length > 0 ? mentorExpertise.join(', ') : 'None selected'}
            </span>
          </div>
          <p className="text-[11px] hazy-subtitle pt-1 border-t border-black/10 dark:border-white/10">
            Requests pause automatically once active mentees plus pending requests reach {mentorCapacity}. You can adjust these anytime in Mentor Profile.
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-xl hazy-control py-5">
          <p className="text-xs hazy-subtitle">
            Browse suggested mentors matched to your career goals and submit a structured mentorship request from your dashboard.
          </p>
        </div>
      )}

      {authError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400 text-center">
          {authError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        {role === 'mentor' && (
          <button
            type="button"
            onClick={onEditMentorProfile}
            className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
          >
            {awaitingApproval ? 'Edit Profile' : 'Edit in Mentor Profile'}
          </button>
        )}
        <button
          type="button"
          onClick={handleCompleteAndGoDashboard}
          className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
        >
          <span>{awaitingApproval ? 'Done (Sign out)' : 'Go to Dashboard'}</span>
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="pt-2 text-center text-xs hazy-subtitle">
        <Link to="/login" className="hover:underline">
          Return to Sign In
        </Link>
      </div>
    </div>
  );
}
