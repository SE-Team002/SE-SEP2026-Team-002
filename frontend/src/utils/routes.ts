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
