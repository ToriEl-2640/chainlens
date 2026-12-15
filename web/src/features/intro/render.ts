import { captionAlpha, clamp01, keyframes, lerp, ramp, sceneAt, window4 } from './timeline';

// Palette from the brand brief: forest, emerald, navy, sage, soft white.
const EMERALD = '52,211,153';
const SAGE = '214,233,216';
const NAVY = '11,31,51';
const WHITE = '245,245,240';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Node3 {
  x: number;
  y: number;
  z: number;
}

export interface World {
  nodes: Node3[];
  links: Array<[number, number]>;
  tokens: Array<Node3 & { phase: number }>;
  globe: Node3[];
  globePairs: Array<[number, number]>;
  dust: Array<{ x: number; y: number; s: number; v: number }>;
  converge: Array<{ x: number; y: number; a: number }>;
  sprite: HTMLCanvasElement | null;
}

/** Everything is generated from a fixed seed, so every playback is identical. */
export function createWorld(makeCanvas: (() => HTMLCanvasElement) | null = () => document.createElement('canvas')): World {
  const rnd = mulberry32(20261215);
  const nodes: Node3[] = Array.from({ length: 240 }, () => ({ x: (rnd() * 2 - 1) * 1250, y: (rnd() * 2 - 1) * 700, z: rnd() * 3400 }));
  const links: Array<[number, number]> = [];
  nodes.forEach((n, i) => {
    const near = nodes
      .map((m, j) => ({ j, d: (n.x - m.x) ** 2 + (n.y - m.y) ** 2 + (n.z - m.z) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    near.forEach((o) => {
      if (!links.some(([a, b]) => (a === i && b === o.j) || (a === o.j && b === i))) links.push([i, o.j]);
    });
  });
  const tokens = Array.from({ length: 14 }, () => ({ x: (rnd() * 2 - 1) * 520, y: (rnd() * 2 - 1) * 300, z: 900 + rnd() * 1900, phase: rnd() * 6.28 }));

  // Fibonacci sphere for the globe, with neighbour links.
  const n = 300;
  const globe: Node3[] = Array.from({ length: n }, (_, i) => {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = Math.PI * (3 - Math.sqrt(5)) * i;
    return { x: Math.cos(th) * r, y, z: Math.sin(th) * r };
  });
  const globePairs: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(globe[i].x - globe[j].x, globe[i].y - globe[j].y, globe[i].z - globe[j].z);
      if (d < 0.27) globePairs.push([i, j]);
    }
  }
  const dust = Array.from({ length: 130 }, () => ({ x: rnd(), y: rnd(), s: 0.4 + rnd() * 1.4, v: 0.002 + rnd() * 0.01 }));
  const converge = Array.from({ length: 90 }, () => ({ x: rnd(), y: rnd(), a: rnd() * Math.PI * 2 }));

  let sprite: HTMLCanvasElement | null = null;
  if (makeCanvas) {
    sprite = makeCanvas();
    sprite.width = sprite.height = 64;
    const sctx = sprite.getContext('2d');
    if (sctx) {
      const g = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.2, `rgba(${EMERALD},0.8)`);
      g.addColorStop(1, `rgba(${EMERALD},0)`);
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 64, 64);
    }
  }
  return { nodes, links, tokens, globe, globePairs, dust, converge, sprite };
}

type Ctx = CanvasRenderingContext2D;

function glow(ctx: Ctx, world: World, x: number, y: number, r: number, alpha: number) {
  if (!world.sprite || alpha <= 0.01 || r <= 0) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(world.sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** Draws one frame of the animatic at time `t` (seconds). */
export function drawFrame(ctx: Ctx, w: number, h: number, t: number, world: World): void {
  const k = h / 720;
  const cx = w / 2;
  const cy = h / 2;

  // Background: midnight navy to forest green as the story resolves.
  const toForest = ramp(t, 34.5, 37);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, `rgb(${Math.round(lerp(3, 10, toForest))},${Math.round(lerp(9, 42, toForest))},${Math.round(lerp(16, 36, toForest))})`);
  bg.addColorStop(1, `rgb(${Math.round(lerp(6, 6, toForest))},${Math.round(lerp(22, 28, toForest))},${Math.round(lerp(34, 26, toForest))})`);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'lighter';
  drawDust(ctx, w, h, t, world);

  // Scene 1: a single emerald light in the dark.
  const lightA = ramp(t, 0.2, 1.6) * (1 - ramp(t, 4, 8));
  if (lightA > 0) glow(ctx, world, cx, cy, h * lerp(0.03, 0.2, ramp(t, 0.2, 5)), lightA);

  // Network (scenes 1 to 3).
  const camZ = keyframes(t, [[0, -900], [12, 1500], [19, -300], [45, -300]]);
  const camX = Math.sin(t * 0.35) * 70;
  const camY = Math.cos(t * 0.27) * 35;
  const netAlpha = ramp(t, 1.4, 4.2) * (1 - ramp(t, 13, 18));
  if (netAlpha > 0.01) drawNetwork(ctx, w, h, t, world, camX, camY, camZ, netAlpha, k);

  // Scene 2: tokens and parallel transaction lanes.
  const s2 = window4(t, 6, 7.2, 11.2, 13.5);
  if (s2 > 0.01) {
    drawLanes(ctx, w, h, t, world, camX, camY, camZ, s2, k);
    drawTokens(ctx, w, h, t, world, camX, camY, camZ, s2, k);
  }

  // Globe (scenes 3 to 6).
  const globeAlpha = keyframes(t, [[12.2, 0], [15, 0.95], [26, 0.85], [28.5, 0.3], [34, 0.3], [36.5, 0.7], [45, 0.75]]) * ramp(t, 12.2, 14);
  if (globeAlpha > 0.01) {
    const radius = keyframes(t, [[12.2, 0.2], [15, 0.27], [19, 0.27], [21, 0.19], [26, 0.19], [28, 0.25], [35, 0.25], [37, 0.33], [45, 0.36]]) * h;
    const gy = keyframes(t, [[19, 0.5], [21, 0.5], [28, 0.42], [35, 0.42], [37, 0.5]]) * h;
    drawGlobe(ctx, cx, gy, radius, t, world, globeAlpha, k, t > 35 ? 1.25 : 1);
    const rings = window4(t, 14.5, 16.5, 18.2, 19.5) + window4(t, 20, 21.5, 25, 26.5) * 0.5;
    if (rings > 0.01) drawMeasurementRings(ctx, cx, gy, radius, t, rings, k);
  }

  // Scene 4: holographic research panels.
  const panels = window4(t, 19.2, 19.8, 25.2, 26.4);
  if (panels > 0.01) drawPanels(ctx, w, h, t, panels);

  // Scene 5: lens.
  const lens = window4(t, 26, 28.4, 34.2, 36);
  if (lens > 0.01) drawLens(ctx, w, h, t, world, lens, k);

  // Scene 6: final pulse.
  if (t > 38) {
    const p = ((t - 38.5) % 3.2) / 3.2;
    const pa = (1 - p) * 0.35 * ramp(t, 38, 39);
    ctx.strokeStyle = `rgba(${EMERALD},${pa})`;
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.arc(cx, cy, h * (0.2 + p * 0.5), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';
  drawVignette(ctx, w, h);
  drawText(ctx, w, h, t);
}

function drawDust(ctx: Ctx, w: number, h: number, t: number, world: World) {
  ctx.fillStyle = `rgba(${SAGE},0.35)`;
  for (const d of world.dust) {
    const x = ((d.x + t * d.v) % 1) * w;
    const y = (d.y + Math.sin(t * 0.3 + d.x * 9) * 0.01) * h;
    ctx.fillRect(x, y, d.s * (h / 720), d.s * (h / 720));
  }
}

function project(w: number, h: number, camX: number, camY: number, camZ: number, n: Node3) {
  const zz = n.z - camZ;
  if (zz < 60) return null;
  const f = (520 * (h / 720)) / zz;
  return { x: w / 2 + (n.x - camX) * f, y: h / 2 + (n.y - camY) * f, f, zz };
}

function drawNetwork(ctx: Ctx, w: number, h: number, t: number, world: World, camX: number, camY: number, camZ: number, alpha: number, k: number) {
  const P = world.nodes.map((n) => project(w, h, camX, camY, camZ, n));
  const depthAlpha = (zz: number) => clamp01(1.15 - zz / 3000);
  ctx.lineWidth = Math.max(0.6, 1 * k);
  for (const [i, j] of world.links) {
    const a = P[i];
    const b = P[j];
    if (!a || !b) continue;
    const da = Math.min(depthAlpha(a.zz), depthAlpha(b.zz)) * alpha;
    ctx.strokeStyle = `rgba(${EMERALD},${da * 0.35})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  world.nodes.forEach((_, i) => {
    const p = P[i];
    if (!p) return;
    const tw = 0.6 + 0.4 * Math.sin(t * 1.4 + i);
    glow(ctx, world, p.x, p.y, Math.max(2, 26 * p.f * 1.2), depthAlpha(p.zz) * alpha * tw);
  });
  // Transaction particles travelling along links.
  for (let q = 0; q < 70; q++) {
    const [i, j] = world.links[(q * 7) % world.links.length];
    const a = P[i];
    const b = P[j];
    if (!a || !b) continue;
    const u = (t * (0.25 + (q % 5) * 0.06) + q * 0.37) % 1;
    glow(ctx, world, lerp(a.x, b.x, u), lerp(a.y, b.y, u), Math.max(2, 14 * lerp(a.f, b.f, u)), depthAlpha(a.zz) * alpha * 0.9);
  }
}

function drawLanes(ctx: Ctx, w: number, h: number, t: number, world: World, camX: number, camY: number, camZ: number, alpha: number, k: number) {
  // Three parallel high-throughput lanes: an original abstract motif, not a logo.
  for (let L = 0; L < 3; L++) {
    const y = (L - 1) * 170;
    const z = 1250 + L * 420;
    const a = project(w, h, camX, camY, camZ, { x: -1500, y, z });
    const b = project(w, h, camX, camY, camZ, { x: 1500, y, z });
    if (!a || !b) continue;
    const grad = ctx.createLinearGradient(a.x, 0, b.x, 0);
    grad.addColorStop(0, `rgba(${EMERALD},0)`);
    grad.addColorStop(0.5, `rgba(${EMERALD},${0.55 * alpha})`);
    grad.addColorStop(1, `rgba(${EMERALD},0)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2 * k;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const x = -1500 + (((i / 12 + t * (0.12 + L * 0.05)) % 1) * 3000);
      const p = project(w, h, camX, camY, camZ, { x, y, z });
      if (p) glow(ctx, world, p.x, p.y, Math.max(3, 34 * p.f), alpha);
    }
  }
}

function drawTokens(ctx: Ctx, w: number, h: number, t: number, world: World, camX: number, camY: number, camZ: number, alpha: number, k: number) {
  for (const tk of world.tokens) {
    const p = project(w, h, camX, camY, camZ, tk);
    if (!p || p.zz > 2600) continue;
    const r = 62 * p.f;
    const squash = Math.max(0.08, Math.abs(Math.cos(t * 1.1 + tk.phase)));
    const a = alpha * clamp01(1.1 - p.zz / 2600);
    ctx.save();
    ctx.translate(p.x, p.y);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, `rgba(${SAGE},${0.55 * a})`);
    g.addColorStop(0.5, `rgba(${EMERALD},${0.25 * a})`);
    g.addColorStop(1, `rgba(${NAVY},${0.6 * a})`);
    ctx.fillStyle = g;
    ctx.strokeStyle = `rgba(${SAGE},${0.9 * a})`;
    ctx.lineWidth = Math.max(1, 1.6 * k * p.f * 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * squash, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = Math.max(0.8, 1 * k);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.7 * squash, r * 0.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Abstract diamond mark at the centre of each token.
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.32);
    ctx.lineTo(r * 0.22 * squash, 0);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.22 * squash, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

function drawGlobe(ctx: Ctx, cx: number, cy: number, R: number, t: number, world: World, alpha: number, k: number, linkBoost: number) {
  // Soft atmosphere.
  const atm = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.35);
  atm.addColorStop(0, `rgba(${EMERALD},${0.1 * alpha})`);
  atm.addColorStop(0.7, `rgba(${EMERALD},${0.07 * alpha})`);
  atm.addColorStop(1, `rgba(${EMERALD},0)`);
  ctx.fillStyle = atm;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.35, 0, Math.PI * 2);
  ctx.fill();

  const rot = t * 0.22;
  const tilt = 0.38;
  const P = world.globe.map((n) => {
    const x1 = n.x * Math.cos(rot) + n.z * Math.sin(rot);
    const z1 = -n.x * Math.sin(rot) + n.z * Math.cos(rot);
    const y2 = n.y * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = n.y * Math.sin(tilt) + z1 * Math.cos(tilt);
    return { x: cx + x1 * R, y: cy + y2 * R, z: z2 };
  });
  ctx.lineWidth = Math.max(0.6, 0.9 * k);
  for (const [i, j] of world.globePairs) {
    const a = P[i];
    const b = P[j];
    const front = (a.z + b.z) / 2;
    const la = (front > 0 ? 0.55 : 0.12) * alpha * linkBoost * 0.7;
    ctx.strokeStyle = `rgba(${EMERALD},${la})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  P.forEach((p, i) => {
    const front = p.z > 0;
    const pulse = 0.65 + 0.35 * Math.sin(t * 1.6 + i * 0.7);
    glow(ctx, world, p.x, p.y, (front ? 6 : 3) * k * (0.8 + p.z * 0.3), (front ? 0.9 : 0.2) * alpha * pulse);
  });
}

function drawMeasurementRings(ctx: Ctx, cx: number, cy: number, R: number, t: number, alpha: number, k: number) {
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.4 + i * 0.5 + t * (0.05 + i * 0.02));
    ctx.scale(1, 0.28);
    const rr = R * (1.3 + i * 0.16);
    ctx.strokeStyle = `rgba(${SAGE},${0.4 * alpha})`;
    ctx.lineWidth = 1.2 * k;
    ctx.setLineDash([2 * k, 7 * k]);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(${EMERALD},${0.8 * alpha})`;
    ctx.lineWidth = 2.4 * k;
    const start = t * (0.5 + i * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, rr, start, start + 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

const PANELS: Array<{ title: string; kind: 'line' | 'bars' | 'donut' | 'compare' | 'gauge' | 'sources'; fx: number; fy: number }> = [
  { title: 'NETWORK ACTIVITY', kind: 'line', fx: 0.05, fy: 0.1 },
  { title: 'MARKET DATA', kind: 'bars', fx: 0.1, fy: 0.4 },
  { title: 'LIQUIDITY', kind: 'compare', fx: 0.05, fy: 0.7 },
  { title: 'ENERGY EVIDENCE', kind: 'gauge', fx: 0.75, fy: 0.1 },
  { title: 'CARBON RESEARCH', kind: 'donut', fx: 0.7, fy: 0.4 },
  { title: 'SOURCES', kind: 'sources', fx: 0.75, fy: 0.7 },
];

function drawPanels(ctx: Ctx, w: number, h: number, t: number, alpha: number) {
  const k = h / 720;
  const pw = w * 0.2;
  const ph = h * 0.2;
  PANELS.forEach((p, i) => {
    const a = alpha * ramp(t, 19.4 + i * 0.45, 20.4 + i * 0.45);
    if (a <= 0.01) return;
    const drift = Math.sin(t * 0.5 + i) * 4 * k;
    const x = p.fx * w + (1 - a) * (p.fx < 0.5 ? -40 : 40) * k;
    const y = p.fy * h + drift;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(${NAVY},0.55)`;
    ctx.strokeStyle = `rgba(${EMERALD},0.7)`;
    ctx.lineWidth = 1.4 * k;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 10 * k);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(${SAGE},0.95)`;
    ctx.font = `600 ${11 * k}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    try { ctx.letterSpacing = `${1.5 * k}px`; } catch { /* older browsers */ }
    ctx.fillText(p.title, x + 12 * k, y + 10 * k);
    try { ctx.letterSpacing = '0px'; } catch { /* older browsers */ }
    const ix = x + 12 * k;
    const iy = y + 32 * k;
    const iw = pw - 24 * k;
    const ih = ph - 44 * k;
    drawPanelContent(ctx, p.kind, ix, iy, iw, ih, t, i, k);
    ctx.restore();
  });
}

function drawPanelContent(ctx: Ctx, kind: string, x: number, y: number, w: number, h: number, t: number, seed: number, k: number) {
  ctx.lineWidth = 1.8 * k;
  const curve = (phase: number, amp: number) => (i: number, n: number) => 0.5 + amp * Math.sin(i / n * 7 + phase + t * 0.6) + 0.15 * Math.sin(i / n * 17 + phase * 2);
  if (kind === 'line' || kind === 'compare') {
    const n = 40;
    const draw = (phase: number, color: string, dash: boolean) => {
      ctx.strokeStyle = color;
      ctx.setLineDash(dash ? [4 * k, 4 * k] : []);
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const v = curve(phase, 0.25)(i, n);
        const px = x + (i / n) * w;
        const py = y + h - v * h * 0.9;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    draw(seed, `rgba(${EMERALD},0.95)`, false);
    if (kind === 'compare') draw(seed + 2, `rgba(${SAGE},0.7)`, true);
  } else if (kind === 'bars') {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const v = 0.25 + 0.6 * Math.abs(Math.sin(i * 1.3 + seed + t * 0.4));
      ctx.fillStyle = `rgba(${EMERALD},${0.35 + 0.5 * v})`;
      ctx.fillRect(x + (i / n) * w, y + h - v * h, (w / n) * 0.7, v * h);
    }
  } else if (kind === 'donut') {
    const r = Math.min(w, h) * 0.5;
    const cxp = x + w / 2;
    const cyp = y + h / 2;
    const parts = [0.45, 0.3, 0.25];
    const cols = [EMERALD, SAGE, '30,74,61'];
    let a0 = -Math.PI / 2 + t * 0.15;
    parts.forEach((p, i) => {
      ctx.strokeStyle = `rgba(${cols[i]},0.9)`;
      ctx.lineWidth = r * 0.28;
      ctx.beginPath();
      ctx.arc(cxp, cyp, r * 0.75, a0, a0 + p * Math.PI * 2 - 0.08);
      ctx.stroke();
      a0 += p * Math.PI * 2;
    });
  } else if (kind === 'gauge') {
    const r = Math.min(w * 0.5, h * 0.95);
    const cxp = x + w / 2;
    const cyp = y + h * 0.95;
    ctx.strokeStyle = `rgba(${SAGE},0.35)`;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(cxp, cyp, r * 0.85, Math.PI, Math.PI * 2);
    ctx.stroke();
    const sweep = 0.35 + 0.25 * Math.sin(t * 0.8);
    ctx.strokeStyle = `rgba(${EMERALD},0.95)`;
    ctx.beginPath();
    ctx.arc(cxp, cyp, r * 0.85, Math.PI, Math.PI + Math.PI * sweep);
    ctx.stroke();
  } else {
    for (let i = 0; i < 5; i++) {
      const yy = y + (i / 5) * h + 3 * k;
      ctx.fillStyle = `rgba(${EMERALD},0.9)`;
      ctx.fillRect(x, yy, 6 * k, 6 * k);
      ctx.fillStyle = `rgba(${SAGE},${0.5 + 0.1 * (i % 2)})`;
      ctx.fillRect(x + 14 * k, yy + 1 * k, w * (0.85 - 0.12 * ((i * 3) % 4) / 3), 4 * k);
    }
  }
}

function drawLens(ctx: Ctx, w: number, h: number, t: number, world: World, alpha: number, k: number) {
  const cx = w / 2;
  const cy = h * 0.4;
  const R = h * 0.15 * (0.85 + 0.15 * ramp(t, 26, 30));
  const e = ramp(t, 26, 30.5);

  // Data streams converging into the lens ring.
  world.converge.forEach((c, i) => {
    const tx = cx + Math.cos(c.a) * R;
    const ty = cy + Math.sin(c.a) * R;
    const sx = c.x * w;
    const sy = c.y * h;
    const local = clamp01(e * 1.2 - (i % 9) * 0.03);
    const x = lerp(sx, tx, local);
    const y = lerp(sy, ty, local);
    ctx.strokeStyle = `rgba(${EMERALD},${0.18 * alpha * (1 - local * 0.5)})`;
    ctx.lineWidth = Math.max(0.6, k);
    ctx.beginPath();
    ctx.moveTo(lerp(sx, tx, Math.max(0, local - 0.15)), lerp(sy, ty, Math.max(0, local - 0.15)));
    ctx.lineTo(x, y);
    ctx.stroke();
    glow(ctx, world, x, y, 7 * k, alpha * 0.8);
  });

  // Glass lens body.
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
  g.addColorStop(0, `rgba(${WHITE},${0.18 * alpha})`);
  g.addColorStop(0.5, `rgba(${EMERALD},${0.1 * alpha})`);
  g.addColorStop(1, `rgba(${NAVY},${0.35 * alpha})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  const ring = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  ring.addColorStop(0, `rgba(${SAGE},${0.95 * alpha})`);
  ring.addColorStop(1, `rgba(${EMERALD},${0.95 * alpha})`);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 5 * k;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.4 * k;
  ctx.strokeStyle = `rgba(${SAGE},${0.5 * alpha})`;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Blockchain nodes on the ring, linked to each other.
  const N = 12;
  const pts = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 + t * 0.12;
    return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
  });
  ctx.strokeStyle = `rgba(${EMERALD},${0.45 * alpha})`;
  ctx.lineWidth = 1.2 * k;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % N];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    const r = pts[(i + 4) % N];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(lerp(p.x, r.x, 0.5), lerp(p.y, r.y, 0.5));
  });
  ctx.stroke();
  pts.forEach((p) => glow(ctx, world, p.x, p.y, 12 * k, alpha));

  // Emerald light travelling through the lens.
  const sweep = t * 1.5;
  ctx.strokeStyle = `rgba(${WHITE},${0.9 * alpha})`;
  ctx.lineWidth = 3 * k;
  ctx.beginPath();
  ctx.arc(cx, cy, R, sweep, sweep + 0.8);
  ctx.stroke();
  const bx = cx + Math.cos(sweep + 0.8) * R;
  const by = cy + Math.sin(sweep + 0.8) * R;
  glow(ctx, world, bx, by, 30 * k, alpha);
  const core = 0.6 + 0.4 * Math.sin(t * 2);
  glow(ctx, world, cx, cy, R * 0.5, alpha * 0.35 * core);
}

function drawVignette(ctx: Ctx, w: number, h: number) {
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function setFont(ctx: Ctx, size: number, weight: number, serif: boolean, spacing: number) {
  ctx.font = `${weight} ${size}px ${serif ? 'ui-serif, Georgia, "Times New Roman", serif' : 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'}`;
  try { ctx.letterSpacing = `${spacing}px`; } catch { /* older browsers */ }
}

function centred(ctx: Ctx, text: string, x: number, y: number, spacing: number) {
  // Letter spacing adds trailing space, so shift by half of it to stay centred.
  ctx.fillText(text, x + spacing / 2, y);
}

function drawText(ctx: Ctx, w: number, h: number, t: number) {
  const k = h / 720;
  const cx = w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scene = sceneAt(t);

  const cap = scene.caption ? captionAlpha(scene, t) : 0;
  if (scene.caption && cap > 0.01) {
    const sp = 5 * k;
    setFont(ctx, 30 * k, 500, false, sp);
    ctx.fillStyle = `rgba(${WHITE},${cap})`;
    ctx.shadowColor = `rgba(${EMERALD},${0.6 * cap})`;
    ctx.shadowBlur = 18 * k;
    centred(ctx, scene.caption, cx, h * 0.88 + (1 - cap) * 8 * k, sp);
    ctx.shadowBlur = 0;
  }

  // Honesty caption: the animation is illustrative and shows no data.
  const illus = window4(t, 12.5, 14, 33, 34.5);
  if (illus > 0.01) {
    setFont(ctx, 12 * k, 400, false, 1 * k);
    ctx.textAlign = 'left';
    ctx.fillStyle = `rgba(${SAGE},${0.65 * illus})`;
    ctx.fillText('Illustrative visualisation. No live data is shown.', 24 * k, h - 22 * k);
    ctx.textAlign = 'center';
  }

  // Scene 5 text.
  const intro = window4(t, 28.6, 30, 34.2, 35.2);
  if (intro > 0.01) {
    let sp = 8 * k;
    setFont(ctx, 20 * k, 500, false, sp);
    ctx.fillStyle = `rgba(${SAGE},${intro})`;
    centred(ctx, 'INTRODUCING CHAINLENS', cx, h * 0.68, sp);
    sp = 5 * k;
    setFont(ctx, 15 * k, 400, false, sp);
    ctx.fillStyle = `rgba(${WHITE},${intro * 0.85})`;
    centred(ctx, 'BLOCKCHAIN SUSTAINABILITY INTELLIGENCE', cx, h * 0.74, sp);
  }

  // Scene 6: wordmark and tagline.
  const word = ramp(t, 36, 38.5);
  if (word > 0.01) {
    const sp = 14 * k;
    setFont(ctx, 92 * k, 600, true, sp);
    ctx.fillStyle = `rgba(${WHITE},${word})`;
    ctx.shadowColor = `rgba(${EMERALD},${0.7 * word})`;
    ctx.shadowBlur = 30 * k;
    centred(ctx, 'CHAINLENS', cx, h * 0.5 + (1 - word) * 10 * k, sp);
    ctx.shadowBlur = 0;
    const tag = ramp(t, 39, 41);
    setFont(ctx, 24 * k, 400, false, 1.5 * k);
    ctx.fillStyle = `rgba(${SAGE},${tag})`;
    centred(ctx, 'Understand the environmental footprint of blockchain.', cx, h * 0.62, 1.5 * k);
  }
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
  try { ctx.letterSpacing = '0px'; } catch { /* older browsers */ }
}

