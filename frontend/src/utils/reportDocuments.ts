import type { ProfessionalReportDoc, ReportSheet } from '@/utils/professionalReport';

type Narrative = {
  narrative?: string;
  highlights?: string[];
  generated_with?: string;
};

function text(value: unknown, fallback = '-'): string {
  if (value === null || value === undefined || value === '') return fallback;
  return String(value);
}

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function shortDate(value?: string | null): string {
  if (!value) return 'Not recorded';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function narrativeOf(pack: { narrative?: Narrative }): { narrative: string; highlights: string[] } {
  return {
    narrative: pack.narrative?.narrative || 'MentorLink prepared this report from the live programme records.',
    highlights: pack.narrative?.highlights || [],
  };
}

function metricSheet(name: string, rows: Array<[string, string | number]>): ReportSheet {
  return {
    name,
    columns: ['Metric', 'Value'],
    rows,
  };
}

export function executiveReportDoc(pack: Record<string, unknown>, windowLabel: string): ProfessionalReportDoc {
  const summary = (pack.summary || {}) as Record<string, any>;
  const participation = summary.participation || {};
  const sessions = summary.sessions || {};
  const health = summary.connection_health || {};
  const progress = summary.progress_reports || {};
  const domains = summary.domain_breakdown || {};
  const recent = Array.isArray(pack.recent_reports) ? pack.recent_reports : [];
  const copy = narrativeOf(pack as { narrative?: Narrative });
  const students = Number(participation.total_students || 0);
  const mentors = Number(participation.total_mentors || 0);

  const domainRows = Object.entries(domains.student_domains || {}).map(([name, count]) => [
    titleCase(String(name)),
    String(count),
  ]);
  const industryRows = Object.entries(domains.mentor_industries || {}).map(([name, count]) => [
    titleCase(String(name)),
    String(count),
  ]);
  const pipelineRows = ['pending', 'active', 'completed', 'cancelled', 'paused'].map((key) => [
    titleCase(key),
    String(health[key] ?? 0),
  ]);
  const recentRows = recent.map((row: Record<string, any>) => [
    text(row.student?.display_name, 'Student'),
    text(row.mentor?.display_name, 'Mentor'),
    text(row.goal_title, 'Progress update'),
    titleCase(text(row.overall_progress, 'not stated')),
    row.progress_percent != null ? `${row.progress_percent}%` : '-',
    shortDate(row.created_at),
  ]);

  return {
    filename: 'mentorlink_executive_summary.html',
    title: 'Executive Summary',
    subtitle: 'Participation, delivery, and programme risk',
    audience: 'Programme administration',
    windowLabel,
    generatedAt: shortDate(String(pack.generated_at || summary.generated_at || '')),
    narrative: copy.narrative,
    highlights: copy.highlights,
    kpis: [
      { label: 'Participants', value: String(students + mentors), hint: `${students} students, ${mentors} mentors` },
      { label: 'Active pairs', value: String(health.active ?? 0), hint: `${health.pending ?? 0} pending review` },
      {
        label: 'Students matched',
        value: String(participation.students_with_active_mentor ?? 0),
        hint: 'Currently paired',
      },
      {
        label: 'Mentor capacity',
        value: `${participation.mentors_at_capacity ?? 0}/${mentors}`,
        hint: 'Mentors at capacity',
      },
      {
        label: 'Attendance',
        value: `${sessions.attendance_rate ?? 0}%`,
        hint: `${sessions.attendance_confirmed ?? 0} confirmed sessions`,
      },
      {
        label: 'Progress logged',
        value: String(progress.total ?? 0),
        hint: `${sessions.feedback_logged ?? 0} session notes`,
      },
    ],
    sections: [
      {
        heading: 'Mentorship pipeline',
        tables: [{ title: 'Pairs by status', columns: ['Status', 'Count'], rows: pipelineRows }],
      },
      {
        heading: 'Session delivery',
        tables: [
          {
            title: 'Sessions',
            columns: ['Measure', 'Value'],
            rows: [
              ['Total sessions', String(sessions.total ?? 0)],
              ['Completed', String(sessions.completed ?? 0)],
              ['Attendance confirmed', String(sessions.attendance_confirmed ?? 0)],
              ['Feedback logged', String(sessions.feedback_logged ?? 0)],
            ],
          },
        ],
      },
      {
        heading: 'Demand and supply',
        tables: [
          { title: 'Student domains', columns: ['Domain', 'Students'], rows: domainRows },
          { title: 'Mentor industries', columns: ['Industry', 'Mentors'], rows: industryRows },
        ],
      },
      {
        heading: 'Recent progress reports',
        tables: [
          {
            title: 'Latest updates',
            columns: ['Student', 'Mentor', 'Goal', 'Signal', 'Progress', 'Date'],
            rows: recentRows,
          },
        ],
      },
    ],
    sheets: [
      metricSheet('Summary', [
        ['Report', 'Executive summary'],
        ['Window', windowLabel],
        ['Participants', students + mentors],
        ['Students', students],
        ['Mentors', mentors],
        ['Active pairs', Number(health.active || 0)],
        ['Sessions completed', Number(sessions.completed || 0)],
        ['Attendance rate', `${sessions.attendance_rate ?? 0}%`],
        ['Progress reports', Number(progress.total || 0)],
      ]),
      { name: 'Pipeline', columns: ['Status', 'Count'], rows: pipelineRows },
      { name: 'Student domains', columns: ['Domain', 'Students'], rows: domainRows },
      { name: 'Mentor industries', columns: ['Industry', 'Mentors'], rows: industryRows },
      {
        name: 'Progress reports',
        columns: ['Student', 'Mentor', 'Goal', 'Signal', 'Progress', 'Date'],
        rows: recentRows,
      },
    ],
    confidentiality:
      'MentorLink confidential programme report. Pair chat remains private to the student and mentor. Figures are taken from live records at generation time.',
  };
}

const STUDENT_COLUMNS = [
  'Name',
  'Email',
  'Status',
  'Onboarded',
  'Connection',
  'Sessions',
  'Completed',
];
const MENTOR_COLUMNS = [
  'Name',
  'Email',
  'Status',
  'Onboarded',
  'Company',
  'Industry',
  'Connection',
  'Sessions',
  'Completed',
];
const ADMIN_COLUMNS = ['Name', 'Email', 'Status', 'Onboarded'];

function studentRow(row: Record<string, any>): Array<string | number> {
  return [
    text(row.display_name, ''),
    text(row.email, ''),
    titleCase(text(row.account_status, '')),
    text(row.onboarding_complete, ''),
    titleCase(text(row.connection_status, 'none')),
    Number(row.total_sessions || 0),
    Number(row.completed_sessions || 0),
  ];
}

function mentorRow(row: Record<string, any>): Array<string | number> {
  return [
    text(row.display_name, ''),
    text(row.email, ''),
    titleCase(text(row.account_status, '')),
    text(row.onboarding_complete, ''),
    text(row.mentor_company, '-'),
    text(row.mentor_industry, '-'),
    titleCase(text(row.connection_status, 'none')),
    Number(row.total_sessions || 0),
    Number(row.completed_sessions || 0),
  ];
}

function adminRow(row: Record<string, any>): Array<string | number> {
  return [
    text(row.display_name, ''),
    text(row.email, ''),
    titleCase(text(row.account_status, '')),
    text(row.onboarding_complete, ''),
  ];
}

export function participantsReportDoc(pack: Record<string, any>): ProfessionalReportDoc {
  const rows = Array.isArray(pack.rows) ? pack.rows : [];
  const counts = pack.counts || {};
  const copy = narrativeOf(pack);

  const students = rows.filter((row: Record<string, any>) => row.role === 'student');
  const mentors = rows.filter((row: Record<string, any>) => row.role === 'mentor');
  const admins = rows.filter((row: Record<string, any>) => row.role === 'admin');

  const studentRows = students.map(studentRow);
  const mentorRows = mentors.map(mentorRow);
  const adminRows = admins.map(adminRow);

  return {
    filename: 'mentorlink_participants.html',
    title: 'Participant Register',
    subtitle: 'Students, mentors, and administrators by role',
    audience: 'Programme administration',
    windowLabel: 'Current directory',
    generatedAt: shortDate(String(pack.generated_at || '')),
    narrative: copy.narrative,
    highlights: copy.highlights,
    kpis: [
      { label: 'Accounts', value: String(counts.row_count ?? rows.length) },
      { label: 'Students', value: String(counts.students ?? students.length) },
      { label: 'Mentors', value: String(counts.mentors ?? mentors.length) },
      { label: 'Admins', value: String(counts.admins ?? admins.length) },
      { label: 'Incomplete profiles', value: String(counts.incomplete_onboarding ?? 0) },
    ],
    sections: [
      {
        heading: `Students (${students.length})`,
        tables: [{ title: 'Student accounts', columns: STUDENT_COLUMNS, rows: studentRows }],
      },
      {
        heading: `Mentors (${mentors.length})`,
        tables: [{ title: 'Mentor accounts', columns: MENTOR_COLUMNS, rows: mentorRows }],
      },
      {
        heading: `Administrators (${admins.length})`,
        tables: [{ title: 'Administrator accounts', columns: ADMIN_COLUMNS, rows: adminRows }],
      },
    ],
    sheets: [
      metricSheet('Overview', [
        ['Accounts', counts.row_count ?? rows.length],
        ['Students', counts.students ?? students.length],
        ['Mentors', counts.mentors ?? mentors.length],
        ['Admins', counts.admins ?? admins.length],
        ['Incomplete profiles', counts.incomplete_onboarding ?? 0],
      ]),
      { name: 'Students', columns: STUDENT_COLUMNS, rows: studentRows },
      { name: 'Mentors', columns: MENTOR_COLUMNS, rows: mentorRows },
      { name: 'Administrators', columns: ADMIN_COLUMNS, rows: adminRows },
    ],
    confidentiality:
      'MentorLink confidential directory. Use this register for programme operations only. Do not circulate student contact details outside the administration team.',
  };
}

export function allotmentsReportDoc(pack: Record<string, any>): ProfessionalReportDoc {
  const connections = Array.isArray(pack.connections) ? pack.connections : [];
  const health = pack.connection_health || {};
  const copy = narrativeOf(pack);
  const tableRows = connections.map((row: Record<string, any>) => [
    text(row.student?.display_name, 'Student'),
    text(row.student?.email, ''),
    text(row.mentor?.display_name, 'Mentor'),
    text(row.mentor?.email, ''),
    titleCase(text(row.relationship?.status, '')),
    String(row.session_summary?.total ?? 0),
    String(row.session_summary?.completed ?? 0),
    shortDate(row.last_session_at),
  ]);

  return {
    filename: 'mentorlink_allotments.html',
    title: 'Allotment Register',
    subtitle: 'Mentorship pairs and session delivery',
    audience: 'Programme administration',
    windowLabel: 'All recorded pairs',
    generatedAt: shortDate(String(pack.generated_at || '')),
    narrative: copy.narrative,
    highlights: copy.highlights,
    kpis: [
      { label: 'Pairs', value: String(connections.length) },
      { label: 'Active', value: String(health.active ?? 0) },
      { label: 'Pending', value: String(health.pending ?? 0) },
      { label: 'Completed', value: String(health.completed ?? 0) },
    ],
    sections: [
      {
        heading: 'Connections',
        tables: [
          {
            title: 'Mentorship allotments',
            columns: [
              'Student',
              'Student email',
              'Mentor',
              'Mentor email',
              'Status',
              'Sessions',
              'Completed',
              'Last session',
            ],
            rows: tableRows,
          },
        ],
      },
    ],
    sheets: [
      metricSheet('Overview', [
        ['Pairs', connections.length],
        ['Active', health.active ?? 0],
        ['Pending', health.pending ?? 0],
        ['Completed', health.completed ?? 0],
        ['Paused', health.paused ?? 0],
        ['Cancelled', health.cancelled ?? 0],
      ]),
      {
        name: 'Allotments',
        columns: [
          'Student',
          'Student email',
          'Mentor',
          'Mentor email',
          'Status',
          'Sessions',
          'Completed',
          'Last session',
        ],
        rows: tableRows,
      },
    ],
    confidentiality:
      'MentorLink confidential allotment report. Pair conversations stay private to the student and mentor.',
  };
}

export function studentSummaryDoc(pack: Record<string, any>): ProfessionalReportDoc {
  const profile = pack.profile || {};
  const request = pack.request || {};
  const mentor = pack.mentor || {};
  const student = pack.student || {};
  const sessions = Array.isArray(pack.sessions) ? pack.sessions : [];
  const tasks = Array.isArray(pack.tasks) ? pack.tasks : [];
  const reports = Array.isArray(pack.progress_reports) ? pack.progress_reports : [];
  const bridge = pack.skill_bridge || {};
  const axes = Array.isArray(bridge.axes) ? bridge.axes : [];
  const copy = narrativeOf(pack);
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const ask = profile.mentoring_needs || request.problem_statement || request.request_summary || 'No mentoring ask recorded yet.';

  const sessionRows = sessions.map((row: Record<string, any>) => [
    text(row.topic, 'Session'),
    shortDate(row.scheduled_at),
    titleCase(text(row.status, '')),
    row.mentor_confirmed && row.student_confirmed ? 'Confirmed' : 'Open',
    text(row.mentor_feedback || row.notes, '-'),
  ]);
  const taskRows = tasks.map((row: Record<string, any>) => [
    text(row.title),
    text(row.category, 'General'),
    row.done ? 'Done' : 'Open',
    String(row.progress_percent ?? 0) + '%',
  ]);
  const radarRows = axes.map((axis: Record<string, any>) => [
    text(axis.skill),
    titleCase(text(axis.tier, '')),
    String(axis.current_score ?? 0),
    String(axis.target_score ?? 0),
  ]);
  const reportRows = reports.map((row: Record<string, any>) => [
    shortDate(row.created_at),
    titleCase(text(row.overall_progress, '')),
    text(row.goals_achieved, '-'),
    text(row.recommendation, '-'),
  ]);

  return {
    filename: 'mentorlink_mentoring_summary.html',
    title: 'Mentoring Summary',
    subtitle: `${text(student.display_name, 'Student')} · personal mentoring record`,
    audience: 'Student copy',
    windowLabel: mentor.display_name ? `Mentor: ${mentor.display_name}` : 'Mentor not allotted yet',
    generatedAt: shortDate(String(pack.generated_at || '')),
    narrative: copy.narrative,
    highlights: copy.highlights,
    kpis: [
      { label: 'Sessions', value: String(sessions.length), hint: `${sessions.filter((row: any) => row.status === 'completed').length} completed` },
      { label: 'Tasks done', value: `${tasks.filter((row: any) => row.done).length}/${tasks.length}` },
      { label: 'Skill alignment', value: bridge.alignment_percent != null ? `${bridge.alignment_percent}%` : '-' },
      { label: 'Skills listed', value: String(skills.length) },
    ],
    sections: [
      {
        heading: 'Your ask',
        body: String(ask),
        bullets: [
          request.career_goal ? `Career goal: ${request.career_goal}` : '',
          request.expected_outcome ? `Expected outcome: ${request.expected_outcome}` : '',
          profile.program ? `Programme: ${profile.program}` : '',
          profile.academic_level ? `Level: ${profile.academic_level}` : '',
        ].filter(Boolean),
      },
      {
        heading: 'Skills and goals',
        bullets: [
          skills.length ? `Skills: ${skills.join(', ')}` : 'No skills recorded yet.',
          Array.isArray(profile.target_roles) && profile.target_roles.length
            ? `Target roles: ${profile.target_roles.join(', ')}`
            : '',
          Array.isArray(request.requested_skills) && request.requested_skills.length
            ? `Requested skills: ${request.requested_skills.join(', ')}`
            : '',
        ].filter(Boolean),
      },
      {
        heading: 'Skill radar',
        body:
          bridge.alignment_percent != null
            ? `Current alignment with ${text(bridge.target_role, 'the target role')} is ${bridge.alignment_percent}%.`
            : 'A skill radar appears after a mentorship is active.',
        tables: [
          {
            title: 'Radar axes',
            columns: ['Skill', 'Tier', 'Current', 'Target'],
            rows: radarRows,
          },
        ],
      },
      {
        heading: 'Session outcomes',
        tables: [
          {
            title: 'Mentorship sessions',
            columns: ['Topic', 'When', 'Status', 'Attendance', 'Outcome'],
            rows: sessionRows,
          },
        ],
      },
      {
        heading: 'Tasks and progress',
        tables: [
          { title: 'Allotted tasks', columns: ['Task', 'Category', 'Status', 'Progress'], rows: taskRows },
          {
            title: 'Progress reports',
            columns: ['Date', 'Signal', 'Goals achieved', 'Recommendation'],
            rows: reportRows,
          },
        ],
      },
    ],
    sheets: [
      metricSheet('Overview', [
        ['Student', text(student.display_name, '')],
        ['Mentor', text(mentor.display_name, 'Not allotted')],
        ['Ask', String(ask)],
        ['Skills', skills.join(', ')],
        ['Sessions', sessions.length],
        ['Tasks done', `${tasks.filter((row: any) => row.done).length}/${tasks.length}`],
        ['Skill alignment', bridge.alignment_percent != null ? `${bridge.alignment_percent}%` : ''],
      ]),
      { name: 'Skill radar', columns: ['Skill', 'Tier', 'Current', 'Target'], rows: radarRows },
      {
        name: 'Sessions',
        columns: ['Topic', 'When', 'Status', 'Attendance', 'Outcome'],
        rows: sessionRows,
      },
      { name: 'Tasks', columns: ['Task', 'Category', 'Status', 'Progress'], rows: taskRows },
      {
        name: 'Progress',
        columns: ['Date', 'Signal', 'Goals achieved', 'Recommendation'],
        rows: reportRows,
      },
    ],
    confidentiality:
      'This mentoring summary is for the student named above. Skill scores and session notes come from MentorLink records for this mentorship only.',
  };
}
