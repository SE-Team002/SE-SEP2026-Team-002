import { describe, expect, it } from 'vitest';
import { afterGoogleSignIn, isAwaitingApproval } from './routes';

describe('Google sign-in routing', () => {
  it('sends a new pending mentor to onboarding and returning pending mentors to their dashboard', () => {
    const user = { role: 'mentor', accountStatus: 'pending_approval' };
    expect(isAwaitingApproval(user)).toBe(true);
    expect(afterGoogleSignIn({ isNewUser: true, user })).toBe('/onboarding');
    expect(afterGoogleSignIn({ isNewUser: false, user })).toBe('/dashboard/mentor');
  });

  it('keeps the usual routes for active accounts', () => {
    expect(afterGoogleSignIn({ isNewUser: false, user: { role: 'mentor', accountStatus: 'active' } })).toBe(
      '/dashboard/mentor',
    );
    expect(afterGoogleSignIn({ isNewUser: true, user: { role: 'student', accountStatus: 'active' } })).toBe(
      '/onboarding',
    );
    expect(afterGoogleSignIn({ isNewUser: true, user: { role: 'admin', accountStatus: 'active' } })).toBe(
      '/dashboard/admin',
    );
    expect(isAwaitingApproval({ role: 'student', accountStatus: 'pending_approval' })).toBe(false);
  });
});
