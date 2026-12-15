import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Maximize2, Play, RotateCcw } from 'lucide-react';
import { createWorld, drawFrame, type World } from './render';
import { DURATION } from './timeline';

/** Brand animatic. `?t=12` freezes the animation at that second (useful for stills). */
export function IntroPage() {
  const frozen = (() => {
    const v = new URLSearchParams(window.location.search).get('t');
    const n = v === null ? NaN : Number(v);
    return Number.isFinite(n) ? Math.min(DURATION, Math.max(0, n)) : null;
  })();
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const startRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const [state, setState] = useState<'idle' | 'playing' | 'done'>(frozen === null && !reduced ? 'playing' : 'idle');

  const paint = useCallback((t: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    worldRef.current ??= createWorld();
    drawFrame(ctx, w, h, t, worldRef.current);
  }, []);

  const play = useCallback(() => {
    startRef.current = null;
    setState('playing');
  }, []);

  useEffect(() => {
    if (frozen !== null) {
      paint(frozen);
      const onResize = () => paint(frozen);
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }
    if (state !== 'playing') {
      paint(state === 'done' ? DURATION : reduced ? DURATION : 0);
      return;
    }
    const loop = (now: number) => {
      startRef.current ??= now;
      const t = (now - startRef.current) / 1000;
      if (t >= DURATION) {
        paint(DURATION);
        setState('done');
        return;
      }
      paint(t);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state, frozen, paint, reduced]);

  return (
    <div className="min-h-screen bg-[#04100e] p-4 text-[#f5f5f0]">
      <div className="mx-auto max-w-5xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link to="/" className="underline">Back to ChainLens</Link>
          <p className="opacity-70">Illustrative brand animatic, {DURATION} seconds, silent. It shows no live data.</p>
        </div>
        <div ref={wrapRef} className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
          <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label="ChainLens brand animation: a blockchain network, a globe, research panels and the ChainLens wordmark." />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex items-center gap-2 rounded-md bg-[#d6e9d8] px-4 py-2 text-sm font-medium text-[#102b27]"
            onClick={play}
          >
            {state === 'playing' ? <RotateCcw className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            {state === 'idle' ? 'Play' : 'Replay'}
          </button>
          <button
            className="inline-flex items-center gap-2 rounded-md border border-white/30 px-4 py-2 text-sm"
            onClick={() => void wrapRef.current?.requestFullscreen?.()}
          >
            <Maximize2 className="h-4 w-4" aria-hidden /> Full screen
          </button>
        </div>
      </div>
    </div>
  );
}
