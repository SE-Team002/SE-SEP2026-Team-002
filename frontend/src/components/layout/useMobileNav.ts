import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '@/utils/cn';

/**
 * Sidebar behaviour on phones: below the `md` breakpoint the sidebar is
 * hidden off-screen and slides in over the page from the header's menu
 * button. On tablets and desktops nothing changes.
 */
export function useMobileNav() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const close = useCallback(() => setOpen(false), []);

  // Close after navigating to another page.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return {
    open,
    openMenu: () => setOpen(true),
    close,
    /** Classes added to the sidebar's own classes. */
    asideClassName: cn(
      // `!` beats the plain `position: relative` set on .glass-sidebar in index.css.
      'max-md:!fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-out md:z-auto md:translate-x-0',
      open ? 'translate-x-0' : '-translate-x-full',
    ),
  };
}
