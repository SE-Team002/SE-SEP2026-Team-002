import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TopHeader from './TopHeader';
import { ThemeProvider } from '@/context/ThemeContext';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Asha', email: 'asha@study.iitm.ac.in', role: 'student', createdAt: '' },
  }),
}));

vi.mock('./NotificationDropdown', () => ({
  default: () => <div data-testid="notifications" />,
}));

describe('TopHeader font size controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-font-scale');
  });

  it('increases, decreases, and resets font scale across dashboards cleanly', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <MemoryRouter>
          <TopHeader />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(document.documentElement.getAttribute('data-font-scale')).toBe('normal');
    expect(screen.getByText('100%')).toBeInTheDocument();

    const increaseBtn = screen.getByRole('button', { name: 'Increase font size' });
    const decreaseBtn = screen.getByRole('button', { name: 'Decrease font size' });

    await user.click(increaseBtn);
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
    expect(screen.getByText('115%')).toBeInTheDocument();
    expect(window.localStorage.getItem('mentorlink_font_scale')).toBe('large');

    await user.click(increaseBtn);
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('xlarge');
    expect(screen.getByText('130%')).toBeInTheDocument();
    expect(increaseBtn).toBeDisabled();

    await user.click(decreaseBtn);
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
    expect(screen.getByText('115%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reset font size/i }));
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('normal');
    expect(screen.getByText('100%')).toBeInTheDocument();
  });
});
