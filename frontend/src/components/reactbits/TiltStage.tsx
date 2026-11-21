import { useRef, useState } from 'react';

interface TiltStageProps {
  children: React.ReactNode;
  className?: string;
  maxDeg?: number;
}

/**
 * Larger-than-life interactive 3D perspective stage with subtle specular sheen.
 * Remains completely flat under prefers-reduced-motion: reduce.
 */
export default function TiltStage({
  children,
  className = '',
  maxDeg = 7,
}: TiltStageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50, active: false });

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * maxDeg * 2,
      ry: (px - 0.5) * maxDeg * 2,
      sx: px * 100,
      sy: py * 100,
      active: true,
    });
  }

  function handleLeave() {
    setTilt({ rx: 0, ry: 0, sx: 50, sy: 50, active: false });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `perspective(1200px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        transition: tilt.active
          ? 'transform 120ms ease-out'
          : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
        transformStyle: 'preserve-3d',
      }}
      className={`relative ${className}`}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: tilt.active ? 1 : 0,
          background: `radial-gradient(600px circle at ${tilt.sx}% ${tilt.sy}%, rgba(255,255,255,0.14), transparent 55%)`,
        }}
      />
    </div>
  );
}
