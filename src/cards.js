// Procedural card artwork, drawn to a canvas and used as a texture.
// If an item has an `image`, scene.js loads it instead and this is only the fallback.

const W = 768;
const H = 480;

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// Small deterministic random so each card looks the same on every load.
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const art = {
  rings(ctx, c, rnd) {
    ctx.save();
    ctx.translate(W * 0.62, H * 0.5);
    ctx.rotate(-0.35);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 120 + i * 34, 34 + i * 10, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(c, 0.55 - i * 0.06);
      ctx.lineWidth = 1 + rnd() * 2;
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fillStyle = rgba(c, 0.9); ctx.fill();
    ctx.restore();
  },
  grid(ctx, c, rnd) {
    ctx.save();
    ctx.strokeStyle = rgba(c, 0.28);
    ctx.lineWidth = 1;
    const vx = W * 0.5, vy = H * 0.3;
    for (let i = -12; i <= 12; i++) {
      ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx + i * 160, H + 40); ctx.stroke();
    }
    for (let j = 1; j < 10; j++) {
      const y = vy + (H - vy) * Math.pow(j / 10, 2.2);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = rgba(c, 0.8);
      ctx.fillRect(W * 0.55 + rnd() * 160, H * 0.42 + rnd() * 120, 6 + rnd() * 28, 3);
    }
    ctx.restore();
  },
  nebula(ctx, c, rnd) {
    for (let i = 0; i < 26; i++) {
      const x = W * 0.35 + rnd() * W * 0.6, y = rnd() * H, r = 60 + rnd() * 160;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(c, 0.22)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  },
  rays(ctx, c, rnd) {
    ctx.save();
    ctx.translate(W * 0.7, H * 0.45);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const len = 90 + rnd() * 260;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.strokeStyle = rgba(c, 0.12 + rnd() * 0.4); ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fillStyle = rgba(c, 1); ctx.fill();
    ctx.restore();
  },
  planet(ctx, c, rnd) {
    ctx.save();
    const x = W * 0.68, y = H * 0.55, r = 150;
    const g = ctx.createRadialGradient(x - 50, y - 60, 10, x, y, r);
    g.addColorStop(0, rgba(c, 0.95)); g.addColorStop(0.7, rgba(c, 0.45)); g.addColorStop(1, rgba(c, 0.05));
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(x + 70, y + 40, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(x - 40 + rnd() * 80, y - 30 + rnd() * 60, 2 + rnd() * 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    }
    ctx.restore();
  },
};

export function drawCard(item, index) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const rnd = seeded(item.id);
  const c = item.color || '#6fd3ff';

  // Base plate
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0c1120'); bg.addColorStop(1, '#05070d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  (art[item.art] || art.nebula)(ctx, c, rnd);

  // Stars
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(230,233,242,${0.2 + rnd() * 0.6})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1.5, 1.5);
  }

  // Frame and rule
  ctx.strokeStyle = rgba(c, 0.6); ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  ctx.fillStyle = c; ctx.fillRect(40, H - 112, 56, 3);

  // Index
  ctx.fillStyle = rgba(c, 0.95);
  ctx.font = '500 22px "Michroma", "Arial Black", sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(String(index + 1).padStart(2, '0'), 40, 36);

  ctx.fillStyle = 'rgba(140,147,163,0.95)';
  ctx.font = '600 18px "Libre Franklin", Arial, sans-serif';
  ctx.fillText((item.sector || '').toUpperCase(), 100, 40);

  // Title
  ctx.fillStyle = '#e6e9f2';
  ctx.font = '400 40px "Michroma", "Arial Black", sans-serif';
  const words = item.title.toUpperCase().split(' ');
  let line = '', y = H - 96, lines = [];
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > W - 80 && line) { lines.push(line); line = w; } else line = test;
  }
  lines.push(line);
  y -= (lines.length - 1) * 48;
  for (const l of lines) { ctx.fillText(l, 40, y); y += 48; }

  return canvas;
}
