import React, { useEffect, useRef } from 'react';

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  hue: number;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  size: number;
  color: string;
  crackle: boolean;
  gravity: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
  alpha: number;
}

const PALETTE = [
  '#FACC15', // gold
  '#FB7185', // rose
  '#38BDF8', // sky
  '#4ADE80', // emerald
  '#F59E0B', // amber
  '#C084FC', // violet
  '#FFFFFF', // flash white
];

export const VictoryFireworksCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const smokes: SmokePuff[] = [];
    const confetti: ConfettiPiece[] = [];

    const spawnConfettiBurst = (count: number) => {
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: Math.random() * width,
          y: -12 - Math.random() * 60,
          vx: (Math.random() - 0.5) * 2.4,
          vy: 1.8 + Math.random() * 2.4,
          w: 5 + Math.random() * 5,
          h: 3 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          alpha: 0.92,
        });
      }
    };

    const explodeAt = (x: number, y: number, primaryHue?: number) => {
      const baseColor =
        primaryHue !== undefined
          ? `hsl(${primaryHue}, 95%, 64%)`
          : PALETTE[Math.floor(Math.random() * (PALETTE.length - 1))];
      const sparkCount = prefersReduced ? 18 : 54;

      // Glow smoke puff
      for (let s = 0; s < 5; s++) {
        smokes.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.35 - Math.random() * 0.5,
          radius: 10 + Math.random() * 14,
          alpha: 0.22,
        });
      }

      for (let i = 0; i < sparkCount; i++) {
        const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.16;
        const speed = 1.8 + Math.random() * 4.8;
        const isGold = i % 3 === 0;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.014,
          size: isGold ? 2.6 : 2.1,
          color: isGold ? '#FACC15' : baseColor,
          crackle: Math.random() > 0.58,
          gravity: 0.055,
        });
      }

      // Inner golden crackle ring
      for (let k = 0; k < 16; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.8 + Math.random() * 2.1;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          alpha: 1,
          decay: 0.02 + Math.random() * 0.015,
          size: 1.8,
          color: '#FEF08A',
          crackle: true,
          gravity: 0.03,
        });
      }
    };

    const launchRocket = () => {
      const x = width * (0.12 + Math.random() * 0.76);
      const targetY = height * (0.14 + Math.random() * 0.34);
      rockets.push({
        x,
        y: height + 10,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -(8.2 + Math.random() * 3.4),
        targetY,
        hue: Math.floor(Math.random() * 360),
        trail: [],
      });
    };

    // Immediate opening celebration salvo
    explodeAt(width * 0.25, height * 0.26, 45);
    explodeAt(width * 0.75, height * 0.24, 340);
    explodeAt(width * 0.5, height * 0.18, 195);
    spawnConfettiBurst(prefersReduced ? 18 : 48);

    let frameId = 0;
    let tick = 0;

    const loop = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      if (!prefersReduced) {
        if (tick % 36 === 0 && rockets.length < 6) {
          launchRocket();
        }
        if (tick % 90 === 0 && confetti.length < 75) {
          spawnConfettiBurst(16);
        }
      }

      // Update & draw smoke trails
      for (let i = smokes.length - 1; i >= 0; i--) {
        const sm = smokes[i];
        sm.x += sm.vx;
        sm.y += sm.vy;
        sm.radius += 0.35;
        sm.alpha -= 0.004;
        if (sm.alpha <= 0) {
          smokes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sm.alpha;
        ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update & draw ascending rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.08;

        ctx.save();
        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          ctx.globalAlpha = ((t + 1) / r.trail.length) * 0.65;
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -1.2) {
          explodeAt(r.x, r.y, r.hue);
          rockets.splice(i, 1);
        }
      }

      // Update & draw sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.vx *= 0.982;
        sp.vy = sp.vy * 0.982 + sp.gravity;
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.alpha -= sp.decay;

        if (sp.alpha <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = sp.crackle && Math.random() > 0.62 ? 0.35 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.alpha * flicker);
        ctx.fillStyle = sp.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update & draw confetti
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.x += c.vx + Math.sin(tick * 0.04 + i) * 0.35;
        c.y += c.vy;
        c.rot += c.vRot;
        if (c.y > height + 20) {
          confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = c.alpha;
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      frameId = window.requestAnimationFrame(loop);
    };

    frameId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55]"
    />
  );
};
