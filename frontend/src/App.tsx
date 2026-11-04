import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import PersonaSwitcher from '@/components/common/PersonaSwitcher';

// Auth pages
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

function PrivateRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-[#08090c]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user!.role)) return <Navigate to={`/${user!.role}/dashboard`} replace />;
  return <>{children}</>;
}

export default function App() {
  const { user, isAuthenticated } = useAuth();

  return (
    <>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />

        {/* Root redirect */}
        <Route
          path="/"
          element={
            isAuthenticated
              ? <Navigate to={`/${user!.role}/dashboard`} replace />
              : <Navigate to="/login" replace />
          }
        />

        {/* Student routes */}
        <Route
          path="/student"
          element={
            <PrivateRoute allowedRoles={['student']}>
              <StudentLayout />
            </PrivateRoute>
          }
        >
          <Route path="dashboard" element={<StudentDashboard />} />
          <Route path="profile" element={<StudentProfile />} />
          <Route path="mentorship" element={<StudentMentorship />} />
          <Route path="messages" element={<StudentMessages />} />
          <Route path="discover" element={<Navigate to="/student/mentorship" replace />} />
          <Route path="requests" element={<Navigate to="/student/mentorship" replace />} />
        </Route>

        {/* Mentor routes */}
        <Route
          path="/mentor"
          element={
            <PrivateRoute allowedRoles={['mentor']}>
              <MentorLayout />
            </PrivateRoute>
          }
        >
          <Route path="dashboard" element={<MentorDashboard />} />
          <Route path="profile" element={<MentorProfilePage />} />
          <Route path="requests" element={<MentorRequests />} />
          <Route path="mentees" element={<MentorMentees />} />
          <Route path="messages" element={<MentorMessages />} />
        </Route>

        {/* Admin routes */}
        <Route
          path="/admin"
          element={
            <PrivateRoute allowedRoles={['admin', 'iic']}>
              <AdminLayout />
            </PrivateRoute>
          }
        >
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="connections" element={<AdminConnections />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="mentors" element={<AdminMentors />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="reports" element={<AdminReports />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <PersonaSwitcher />
    </>
  );
}
