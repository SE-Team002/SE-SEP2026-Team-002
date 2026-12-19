// User roles
export type UserRole = 'student' | 'mentor' | 'admin' | 'iic';

// Auth
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
  /** e.g. 'active', or 'pending_approval' for a mentor waiting for an admin. */
  accountStatus?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

// Student Profile
export interface StudentProfile {
  id: string;
  userId: string;
  rollNumber: string;
  degree: string;          // e.g. "BS Data Science"
  level: string;           // e.g. "Level 3 (Diploma)"
  cgpa: number;
  completedCourses: string[];
  careerGoal: string;
  targetRoles: string[];
  targetIndustries: string[];
  skills: string[];
  bio: string;
  linkedinUrl?: string;
  githubUrl?: string;
}

// Mentor Category Types - All mentors are BS Alumni
export type MentorCategory = 'bs_alumni';

// Mentor Profile
export interface MentorProfile {
  id: string;
  userId: string;
  currentRole: string;
  company: string;
  industry: string;
  yearsExperience: number;
  specializations: string[];
  skills: string[];
  bio: string;
  linkedinUrl?: string;
  isAvailable: boolean;
  maxMentees: number;
  activeMenteeCount: number;
  preferredCommunication: 'async_messaging' | 'video_call' | 'both';
  category: MentorCategory;
  degreeTrack?: string;      // e.g. "BS in Data Science & Applications", "B.Tech Computer Science"
  graduationYear?: number;   // e.g. 2021
  csrPartnerOrg?: string;    // e.g. "TCS Foundation", "L&T CSR"
  source: 'iic' | 'external' | 'bs_alumni_portal' | 'csr_partner';
  isVerified: boolean;
}

// Mentorship Request
export type RequestStatus = 'pending' | 'mentor_accepted' | 'admin_review' | 'approved' | 'rejected';

export interface MentorshipRequest {
  id: string;
  studentId: string;
  mentorId: string;
  student?: StudentProfile & { user: User };
  mentor?: MentorProfile & { user: User };
  status: RequestStatus;
  problemStatement: string;
  careerGoal: string;
  expectedOutcome: string;
  createdAt: string;
  updatedAt: string;
  adminNotes?: string;
  mentorResponse?: string;
}

// Mentorship Relationship
export type RelationshipStatus = 'active' | 'completed' | 'terminated';

export interface MentorshipRelationship {
  id: string;
  requestId: string;
  studentId: string;
  mentorId: string;
  student?: StudentProfile & { user: User };
  mentor?: MentorProfile & { user: User };
  status: RelationshipStatus;
  primaryGoal: string;
  meetingFrequency: 'weekly' | 'biweekly' | 'monthly';
  startDate: string;
  endDate?: string;
  meetingCount: number;
  nextMeetingDue?: string;
}

// Meeting
export type MeetingStatus = 'scheduled' | 'confirmed_mentor' | 'confirmed_student' | 'both_confirmed' | 'completed';

export interface Meeting {
  id: string;
  relationshipId: string;
  meetingNumber: number;
  status: MeetingStatus;
  scheduledDate?: string;
  confirmedAt?: string;
  studentFeedbackSubmitted: boolean;
  mentorFeedbackSubmitted: boolean;
  notes?: string;
  createdAt: string;
}

// Session Log & Verification (Voluntary Mentorship - No ratings)
export interface SessionLog {
  id: string;
  meetingId: string;
  submittedBy: 'student' | 'mentor';
  sessionTopic: string;
  notes?: string;
  attendanceConfirmed: boolean;
  createdAt: string;
}

// Reallotment Request (in case of mentor absence or infrequent guidance)
export interface ReallotmentRequest {
  id: string;
  relationshipId: string;
  studentId: string;
  reason: 'mentor_unresponsive' | 'infrequent_guidance' | 'goal_pivot' | 'other';
  notes?: string;
  status: 'submitted' | 'reallotted';
  reallottedMentorId?: string;
  createdAt: string;
}

// Progress Report (Mentor → Tertiary Oversight)
export interface ProgressReport {
  id: string;
  relationshipId: string;
  mentorId: string;
  reportDate: string;
  goalsAchieved: string;
  areasOfImprovement: string;
  overallProgress: 'on_track' | 'needs_attention' | 'excellent';
  recommendation?: string;
}

// Message (async, private)
export interface Message {
  id: string;
  relationship_id: string;
  sender_id: string;
  body: string;
  sent_at: string;
  read_at?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  file_type?: string | null;
  file_size?: number | null;
  sender?: {
    id: string;
    display_name: string;
    email: string;
    role: string;
  };
}

// Admin Dashboard Stats (Tertiary Oversight)
export interface PlatformStats {
  totalStudents: number;
  totalMentors: number;
  activeMentorships: number;
  allotmentRate: number;
  completedMentorships: number;
  totalMeetings: number;
  reallotmentCount: number;
  popularIndustries: { industry: string; count: number }[];
  monthlyActivity: { month: string; meetings: number; newPairs: number }[];
}

// Pagination
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// API Error
export interface ApiError {
  message: string;
  statusCode: number;
  field?: string;
}
