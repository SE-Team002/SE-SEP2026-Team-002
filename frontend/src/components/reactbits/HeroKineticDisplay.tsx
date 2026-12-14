import { useEffect, useState } from 'react';

interface HeroKineticDisplayProps {
  paused?: boolean;
}

const LINE_ONE = 'CULTIVATING';
const WORDS = ['MENTORSHIP.', 'AMBITIONS.', 'DISCOVERY.', 'CAREERS.'];

/**
 * Over-the-top kinetic hero display headline:
 * - Per-character 3D masked spring rise with interactive pointer hover lift.
 * - Cross-sliding emerald-to-gold gradient keyword switcher (zero blank frames).
 * - Exposes explicit aria-label & sr-only text to screen readers and halts cleanly
 *   under `paused` or `prefers-reduced-motion: reduce`.
 */
export default function HeroKineticDisplay({ paused = false }: HeroKineticDisplayProps) {
  const [entered, setEntered] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) {
      setEntered(true);
      return;
    }

    const raf = window.requestAnimationFrame(() => setEntered(true));

    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setEntered(true);
        setWordIndex(0);
      }
    };
    motionQuery.addEventListener('change', handleChange);

    return () => {
      window.cancelAnimationFrame(raf);
      motionQuery.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (paused || motionQuery.matches) return;

    const interval = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % WORDS.length);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [paused]);

  return (
    <h1
      aria-label="Cultivating Mentorship."
      className="text-[2.45rem] sm:text-[3.35rem] lg:text-[3.6rem] xl:text-[4.35rem] font-black tracking-[-0.045em] leading-[0.96] select-none"
    >
      <span className="sr-only">Cultivating Mentorship.</span>

      {/* Visual per-character animated line 1 */}
      <span aria-hidden="true" className="block overflow-y-clip overflow-x-visible pb-1">
        <span className="inline-flex flex-wrap">
          {LINE_ONE.split('').map((char, idx) => (
            <span
              key={`${char}-${idx}`}
              style={{
                transitionProperty: 'opacity, transform, filter',
                transitionDuration: '720ms',
                transitionDelay: entered ? `${idx * 34}ms` : '0ms',
                transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                opacity: entered ? 1 : 0,
                transform: entered
                  ? 'perspective(800px) translate3d(0, 0, 0) rotateX(0deg)'
                  : 'perspective(800px) translate3d(0, 44px, 0) rotateX(-55deg)',
                filter: entered ? 'blur(0px)' : 'blur(8px)',
              }}
              className="inline-block transition-transform duration-200 hover:-translate-y-2 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              {char}
            </span>
          ))}
        </span>
      </span>

      {/* Visual cross-sliding 3D gradient line 2 (zero blank frame) */}
      <span aria-hidden="true" className="block overflow-y-clip overflow-x-visible pt-1">
        <span className="inline-grid">
          {WORDS.map((word, idx) => {
            const isActive = idx === wordIndex;
            const isPrevious = idx === (wordIndex - 1 + WORDS.length) % WORDS.length;
            const yOffset = !entered ? '56px' : isActive ? '0px' : isPrevious ? '-42px' : '42px';
            const rotX = !entered ? '-40deg' : isActive ? '0deg' : isPrevious ? '32deg' : '-32deg';
            return (
              <span
                key={word}
                style={{
                  gridArea: '1 / 1',
                  transitionProperty: 'opacity, transform, filter',
                  transitionDuration: '540ms',
                  transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                  opacity: entered && isActive ? 1 : 0,
                  transform: `perspective(900px) translate3d(0, ${yOffset}, 0) rotateX(${rotX})`,
                  filter: entered && isActive ? 'blur(0px)' : 'blur(6px)',
                  pointerEvents: isActive ? 'auto' : 'none',
                }}
                className="inline-block whitespace-nowrap kinetic-gradient-text bg-gradient-to-r from-[#064e3b] via-[#059669] to-[#a16207] dark:from-emerald-400 dark:via-yellow-300 dark:to-emerald-300 bg-clip-text text-transparent pb-2"
              >
                {word}
              </span>
            );
          })}
        </span>
      </span>
    </h1>
  );
}
