import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { isAwaitingApproval, portalHome } from '@/utils/routes';

// Auth & Public pages
import LoginPage from '@/pages/LoginPage';
const LandingPage = lazy(() => import('@/pages/LandingPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'));
const PrivacyPage = lazy(() => import('@/pages/PrivacyPage'));

// Student pages
import StudentLayout from '@/components/layout/StudentLayout';
const StudentDashboard = lazy(() => import('@/pages/student/StudentDashboard'));
const StudentProfile = lazy(() => import('@/pages/student/StudentProfile'));
const MentorDiscovery = lazy(() => import('@/pages/student/MentorDiscovery'));
const StudentRequests = lazy(() => import('@/pages/student/StudentRequests'));
const StudentMentorship = lazy(() => import('@/pages/student/StudentMentorship'));
const StudentMessages = lazy(() => import('@/pages/student/StudentMessages'));

// Mentor pages
import MentorLayout from '@/components/layout/MentorLayout';
const MentorDashboard = lazy(() => import('@/pages/mentor/MentorDashboard'));
const MentorProfilePage = lazy(() => import('@/pages/mentor/MentorProfilePage'));
const MentorRequests = lazy(() => import('@/pages/mentor/MentorRequests'));
const MentorMentees = lazy(() => import('@/pages/mentor/MentorMentees'));
const MentorMessages = lazy(() => import('@/pages/mentor/MentorMessages'));

// Admin pages
import AdminLayout from '@/components/layout/AdminLayout';
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminConnections = lazy(() => import('@/pages/admin/AdminConnections'));
const AdminRequests = lazy(() => import('@/pages/admin/AdminRequests'));
const AdminMentors = lazy(() => import('@/pages/admin/AdminMentors'));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers'));
const AdminReports = lazy(() => import('@/pages/admin/AdminReports'));
const AdminProfile = lazy(() => import('@/pages/admin/AdminProfile'));

// Pages are loaded on demand so each role only downloads its own screens.
function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
    </div>
  );
}

function page(Component: LazyExoticComponent<ComponentType>) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

function PrivateRoute({
  children,
  allowedRoles,
  onboardingRoute = false,
}: {
  children: React.ReactNode;
  allowedRoles: string[];
  onboardingRoute?: boolean;
}) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-[#08090c]"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // A mentor awaiting approval can only finish onboarding.
  if (isAwaitingApproval(user) && !onboardingRoute) return <Navigate to="/onboarding" replace />;
  // Once approved, opening an old onboarding link should lead to the dashboard.
  if (onboardingRoute && user!.role === 'mentor' && !isAwaitingApproval(user)) {
    return <Navigate to={portalHome(user!.role)} replace />;
  }
  if (!allowedRoles.includes(user!.role)) return <Navigate to={portalHome(user!.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <Routes>
        {/* Public Landing & Auth */}
        <Route path="/" element={page(LandingPage)} />
        <Route path="/landing" element={page(LandingPage)} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={page(RegisterPage)} />
        <Route
          path="/onboarding"
          element={
            <PrivateRoute allowedRoles={['student', 'mentor']} onboardingRoute>
              {page(OnboardingPage)}
            </PrivateRoute>
          }
        />
        <Route path="/privacy" element={page(PrivacyPage)} />

        {/* Student routes — /dashboard/student is canonical; /student remains an alias */}
        <Route path="/dashboard/student" element={<PrivateRoute allowedRoles={['student']}><StudentLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(StudentDashboard)} />
          <Route path="profile" element={page(StudentProfile)} />
          <Route path="mentorship" element={page(StudentMentorship)} />
          <Route path="messages" element={page(StudentMessages)} />
          <Route path="discover" element={page(MentorDiscovery)} />
          <Route path="requests" element={page(StudentRequests)} />
        </Route>
        <Route path="/student" element={<PrivateRoute allowedRoles={['student']}><StudentLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(StudentDashboard)} />
          <Route path="profile" element={page(StudentProfile)} />
          <Route path="mentorship" element={page(StudentMentorship)} />
          <Route path="messages" element={page(StudentMessages)} />
          <Route path="discover" element={page(MentorDiscovery)} />
          <Route path="requests" element={page(StudentRequests)} />
        </Route>

        {/* Mentor routes */}
        <Route path="/dashboard/mentor" element={<PrivateRoute allowedRoles={['mentor']}><MentorLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(MentorDashboard)} />
          <Route path="profile" element={page(MentorProfilePage)} />
          <Route path="requests" element={page(MentorRequests)} />
          <Route path="mentees" element={page(MentorMentees)} />
          <Route path="messages" element={page(MentorMessages)} />
        </Route>
        <Route path="/mentor" element={<PrivateRoute allowedRoles={['mentor']}><MentorLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(MentorDashboard)} />
          <Route path="profile" element={page(MentorProfilePage)} />
          <Route path="requests" element={page(MentorRequests)} />
          <Route path="mentees" element={page(MentorMentees)} />
          <Route path="messages" element={page(MentorMessages)} />
        </Route>

        {/* Admin routes */}
        <Route path="/dashboard/admin" element={<PrivateRoute allowedRoles={['admin', 'iic']}><AdminLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(AdminDashboard)} />
          <Route path="connections" element={page(AdminConnections)} />
          <Route path="requests" element={page(AdminRequests)} />
          <Route path="mentors" element={page(AdminMentors)} />
          <Route path="users" element={page(AdminUsers)} />
          <Route path="reports" element={page(AdminReports)} />
          <Route path="profile" element={page(AdminProfile)} />
        </Route>
        <Route path="/admin" element={<PrivateRoute allowedRoles={['admin', 'iic']}><AdminLayout /></PrivateRoute>}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={page(AdminDashboard)} />
          <Route path="connections" element={page(AdminConnections)} />
          <Route path="requests" element={page(AdminRequests)} />
          <Route path="mentors" element={page(AdminMentors)} />
          <Route path="users" element={page(AdminUsers)} />
          <Route path="reports" element={page(AdminReports)} />
          <Route path="profile" element={page(AdminProfile)} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
