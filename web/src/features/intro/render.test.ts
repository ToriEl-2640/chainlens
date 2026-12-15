import { describe, expect, it } from 'vitest';
import { createWorld, drawFrame } from './render';
import { DURATION } from './timeline';

// A stand-in 2D context: every method is a no-op, gradients accept colour stops.
function fakeCtx() {
  const store: Record<string, unknown> = {};
  const gradient = () => ({ addColorStop() {} });
  return new Proxy(store, {
    get: (t, p: string) => {
      if (p in t) return t[p];
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return gradient;
      return () => undefined;
    },
    set: (t, p: string, v) => {
      t[p] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe('animatic renderer', () => {
  const world = createWorld(null);

  it('builds a deterministic world', () => {
    const again = createWorld(null);
    expect(again.nodes[0]).toEqual(world.nodes[0]);
    expect(world.nodes).toHaveLength(240);
    expect(world.links.length).toBeGreaterThan(200);
    expect(world.globePairs.length).toBeGreaterThan(300);
  });

  it('draws every second of the animation without throwing', () => {
    const ctx = fakeCtx();
    for (let t = 0; t <= DURATION; t += 0.5) {
      expect(() => drawFrame(ctx, 1280, 720, t, world)).not.toThrow();
    }
  });

  it('draws at small and large sizes', () => {
    const ctx = fakeCtx();
    expect(() => drawFrame(ctx, 320, 180, 20, world)).not.toThrow();
    expect(() => drawFrame(ctx, 3840, 2160, 40, world)).not.toThrow();
  });
});
