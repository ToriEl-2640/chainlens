import { describe, expect, it } from 'vitest';
import { DURATION, SCENES, captionAlpha, keyframes, sceneAt } from './timeline';

describe('animatic timeline', () => {
  it('covers 0 to 45 seconds with contiguous scenes', () => {
    expect(SCENES[0].start).toBe(0);
    expect(SCENES[SCENES.length - 1].end).toBe(DURATION);
    for (let i = 1; i < SCENES.length; i++) expect(SCENES[i].start).toBe(SCENES[i - 1].end);
  });

  it('finds the scene for a time, including the end', () => {
    expect(sceneAt(0).id).toBe('digital');
    expect(sceneAt(12).id).toBe('footprint');
    expect(sceneAt(44.9).id).toBe('reveal');
    expect(sceneAt(60).id).toBe('reveal');
  });

  it('fades captions in and out within their scene', () => {
    const s = SCENES[0];
    expect(captionAlpha(s, 0.2)).toBe(0);
    expect(captionAlpha(s, 3)).toBe(1);
    expect(captionAlpha(s, 5.95)).toBeLessThan(0.05);
  });

  it('uses the exact on-screen text from the brief', () => {
    expect(SCENES.map((s) => s.caption).filter(Boolean)).toEqual([
      'THE WORLD IS GOING DIGITAL.',
      'BLOCKCHAIN IS REDEFINING FINANCE.',
      'BUT WHAT IS ITS ENVIRONMENTAL FOOTPRINT?',
      'TURNING COMPLEX DATA INTO CLEARER INSIGHTS.',
    ]);
  });

  it('interpolates keyframes smoothly and clamps outside the range', () => {
    const pts: Array<[number, number]> = [[0, 0], [10, 100]];
    expect(keyframes(-1, pts)).toBe(0);
    expect(keyframes(5, pts)).toBeCloseTo(50);
    expect(keyframes(20, pts)).toBe(100);
  });
});
