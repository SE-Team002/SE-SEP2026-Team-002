import { useEffect, useRef, useState } from 'react';

interface AppleRevealProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

/**
 * Apple-style smooth viewport intersection glide: subtle vertical settle
 * and opacity reveal with a calm ease-out curve. Resolves immediately when
 * prefers-reduced-motion: reduce is active.
 */
export default function AppleReveal({
  children,
  delayMs = 0,
  className = '',
}: AppleRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    observer.observe(el);

    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setVisible(true);
    };
    motionQuery.addEventListener('change', handleChange);

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener('change', handleChange);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{
        transitionProperty: 'opacity, transform',
        transitionDuration: '850ms',
        transitionDelay: visible ? `${delayMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 26px, 0)',
      }}
      className={className}
    >
      {children}
    </div>
  );
}
