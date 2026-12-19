/** Canonical demo routes. Legacy /student, /mentor, and /admin trees stay mounted as aliases. */
export function portalHome(role: string): string {
  if (role === 'mentor') return '/dashboard/mentor';
  if (role === 'admin' || role === 'iic') return '/dashboard/admin';
  return '/dashboard/student';
}

export function profilePath(role?: string): string {
  if (role === 'mentor') return '/dashboard/mentor/profile';
  if (role === 'admin' || role === 'iic') return '/dashboard/admin/profile';
  return '/dashboard/student/profile';
}

/** A mentor who signed up and waits for admin approval may only fill in onboarding. */
export function isAwaitingApproval(user: { role?: string; accountStatus?: string } | null | undefined): boolean {
  return user?.role === 'mentor' && user?.accountStatus === 'pending_approval';
}

/** Where to send someone right after they sign in with Google. */
export function afterGoogleSignIn(session: { isNewUser: boolean; user: { role: string; accountStatus?: string } }): string {
  if (isAwaitingApproval(session.user)) return '/onboarding';
  return session.isNewUser && session.user.role !== 'admin' ? '/onboarding' : portalHome(session.user.role);
}
