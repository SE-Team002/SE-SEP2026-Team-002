import { Link } from 'react-router-dom';
import BrandMark from '@/components/common/BrandMark';

const CONTACT_EMAIL = 'mentorlink.tt002@gmail.com';
const LAST_UPDATED = '19 December 2026';

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: 'Who we are',
    body: [
      'MentorLink is a mentoring platform built by Team Tech Titans for the IIT Madras BS Degree programme. It connects students with mentors, and lets admins manage mentor allotments.',
    ],
  },
  {
    title: 'What we collect',
    body: [
      'Account details: your name, email address and role (student, mentor or admin). If you sign in with Google we receive only your name, email address and whether it is verified. We never see your Google password.',
      'Profile details you enter: degree, level, cohort, skills, goals, interests and, for mentors, role, company and expertise. Students may upload a CV.',
      'Mentorship activity: mentorship and reallotment requests, scheduled sessions, session notes, progress updates and notifications.',
      'Messages and attachments you send to your mentor or mentee.',
    ],
  },
  {
    title: 'How we use it',
    body: [
      'To run the platform: matching students with suitable mentors, scheduling sessions, showing progress and sending notifications.',
      'To send emails about your account and sessions, such as session invites, reschedules and reminders.',
      'To produce cohort-level reports for admins, such as the number of sessions and mentor capacity. These do not include message content.',
    ],
  },
  {
    title: 'Who can see your data',
    body: [
      'Chats and chat attachments are visible only to the two people in that mentorship. Admins cannot read them.',
      'A student’s CV is visible to the student, to admins, and to mentors the student has sent a request to.',
      'Admins can see account and profile details, requests, sessions and reports so they can manage the programme.',
      'We do not sell your data or show advertising.',
    ],
  },
  {
    title: 'Services we rely on',
    body: [
      'The app and its database are hosted on Google Cloud in the Mumbai (asia-south1) region.',
      'Emails are sent through Gmail.',
      'If you use the optional AI helper (Spark) or AI drafts, the text needed for that request is sent from our server to Anthropic to generate a reply. It is not used for anything else.',
    ],
  },
  {
    title: 'Cookies and local storage',
    body: [
      'We use one secure, HTTP-only cookie to keep you signed in. Your browser also stores your theme and text-size choices and a small flag that you are signed in.',
      'We do not use analytics or tracking cookies.',
    ],
  },
  {
    title: 'Keeping and deleting data',
    body: [
      'We keep your data while your account is active and the programme needs it. To correct your data or delete your account, email us and we will act on it.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f4f7f4] dark:bg-[#050706] text-[#09090b] dark:text-white transition-colors duration-300">
      <header className="border-b border-black/15 dark:border-white/10 bg-white/80 dark:bg-black/60 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5" aria-label="MentorLink home">
            <BrandMark className="h-6 w-8" />
            <span className="font-extrabold tracking-tight">MentorLink</span>
          </Link>
          <Link
            to="/login"
            className="text-xs font-semibold hover:text-[#059669] dark:hover:text-emerald-400 transition-colors"
          >
            Sign In
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-8 py-10">
        <h1 className="text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-[#143026]/80 dark:text-white/60">Last updated: {LAST_UPDATED}</p>

        <div className="mt-8 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-bold text-[#064e3b] dark:text-emerald-300">{section.title}</h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#143026]/90 dark:text-white/75 list-disc pl-5">
                {section.body.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          ))}

          <section>
            <h2 className="text-lg font-bold text-[#064e3b] dark:text-emerald-300">Contact</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#143026]/90 dark:text-white/75">
              Questions or requests about your data:{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-semibold text-[#059669] dark:text-emerald-400 hover:underline"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
