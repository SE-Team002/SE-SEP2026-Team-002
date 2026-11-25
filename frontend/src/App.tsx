import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { portalHome } from '@/utils/routes';

// Auth & Public pages
import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import OnboardingPage from '@/pages/OnboardingPage';

// Student pages
import StudentLayout from '@/components/layout/StudentLayout';
import StudentDashboard from '@/pages/student/StudentDashboard';
import StudentProfile from '@/pages/student/StudentProfile';
import MentorDiscovery from '@/pages/student/MentorDiscovery';
import StudentRequests from '@/pages/student/StudentRequests';
import StudentMentorship from '@/pages/student/StudentMentorship';
import StudentMessages from '@/pages/student/StudentMessages';

// Mentor pages
import MentorLayout from '@/components/layout/MentorLayout';
import MentorDashboard from '@/pages/mentor/MentorDashboard';
import MentorProfilePage from '@/pages/mentor/MentorProfilePage';
import MentorRequests from '@/pages/mentor/MentorRequests';
import MentorMentees from '@/pages/mentor/MentorMentees';
import MentorMessages from '@/pages/mentor/MentorMessages';

// Admin pages
import AdminLayout from '@/components/layout/AdminLayout';
import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminConnections from '@/pages/admin/AdminConnections';
import AdminRequests from '@/pages/admin/AdminRequests';
import AdminMentors from '@/pages/admin/AdminMentors';
import AdminUsers from '@/pages/admin/AdminUsers';
import AdminReports from '@/pages/admin/AdminReports';
import AdminProfile from '@/pages/admin/AdminProfile';
import AdminMatchApprovals from '@/pages/admin/AdminMatchApprovals';

function PrivateRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-[#08090c]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user!.role)) return <Navigate to={portalHome(user!.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <Routes>
        {/* Public Landing & Auth */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />

        {/* Student routes — /dashboard/student is canonical; /student remains an alias */}
        <Route path="/dashboard/student" element={<PrivateRoute allowedRoles={['student']}><StudentLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<StudentDashboard />} />
          <Route path="profile" element={<StudentProfile />} />
          <Route path="mentorship" element={<StudentMentorship />} />
          <Route path="messages" element={<StudentMessages />} />
          <Route path="discover" element={<MentorDiscovery />} />
          <Route path="mentors" element={<Navigate to="../discover" replace />} />
          <Route path="requests" element={<StudentRequests />} />
        </Route>
        <Route path="/student" element={<PrivateRoute allowedRoles={['student']}><StudentLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<StudentDashboard />} />
          <Route path="profile" element={<StudentProfile />} />
          <Route path="mentorship" element={<StudentMentorship />} />
          <Route path="messages" element={<StudentMessages />} />
          <Route path="discover" element={<MentorDiscovery />} />
          <Route path="mentors" element={<Navigate to="../discover" replace />} />
          <Route path="requests" element={<StudentRequests />} />
        </Route>

        {/* Mentor routes */}
        <Route path="/dashboard/mentor" element={<PrivateRoute allowedRoles={['mentor']}><MentorLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<MentorDashboard />} />
          <Route path="profile" element={<MentorProfilePage />} />
          <Route path="requests" element={<MentorRequests />} />
          <Route path="mentees" element={<MentorMentees />} />
          <Route path="messages" element={<MentorMessages />} />
        </Route>
        <Route path="/mentor" element={<PrivateRoute allowedRoles={['mentor']}><MentorLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<MentorDashboard />} />
          <Route path="profile" element={<MentorProfilePage />} />
          <Route path="requests" element={<MentorRequests />} />
          <Route path="mentees" element={<MentorMentees />} />
          <Route path="messages" element={<MentorMessages />} />
        </Route>

        {/* Admin routes */}
        <Route path="/dashboard/admin" element={<PrivateRoute allowedRoles={['admin', 'iic']}><AdminLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="connections" element={<AdminConnections />} />
          <Route path="matches" element={<AdminMatchApprovals />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="mentors" element={<AdminMentors />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>
        <Route path="/admin" element={<PrivateRoute allowedRoles={['admin', 'iic']}><AdminLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="connections" element={<AdminConnections />} />
          <Route path="matches" element={<AdminMatchApprovals />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="mentors" element={<AdminMentors />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="profile" element={<AdminProfile />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
