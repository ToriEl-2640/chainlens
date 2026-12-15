import { useEffect, useRef, useState, type ReactNode } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/** Fades and lifts content in when it enters the viewport. Shows immediately if the browser can't observe. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <div ref={ref} className={`cl-reveal ${shown ? 'cl-in' : ''} ${className}`} style={{ ['--d' as string]: `${delay}ms` }}>
      {children}
    </div>
  );
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/** Counts from zero to `value`. Missing values are never animated, and are formatted by the caller (for example "Unavailable"). */
export function CountUp({ value, format, duration = 1000 }: { value: number | null; format: (n: number | null) => string; duration?: number }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState<number | null>(reduced || value === null ? value : 0);
  useEffect(() => {
    if (reduced || value === null) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(value * easeOut(p));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, duration]);
  return <>{format(shown)}</>;
}

/** Small rotating lens with a light sweep and pulsing nodes, used while data loads. */
export function LensLoader({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" aria-hidden="true" className="text-accent">
      <circle cx="16" cy="16" r="12" strokeWidth="1.6" opacity="0.35" />
      <g className="cl-spin">
        <path d="M16 4 A12 12 0 0 1 28 16" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      {[[16, 9], [22, 18], [10, 19]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.8" fill="currentColor" stroke="none" className="cl-node" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
      <path d="M16 9 L22 18 L10 19 Z" strokeWidth="0.8" opacity="0.5" />
    </svg>
  );
}
