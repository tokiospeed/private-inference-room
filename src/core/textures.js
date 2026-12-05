// Procedural textures. Everything is drawn on offscreen canvases — no downloads,
// so the room works fully offline. Physical sizes are in metres; callers set repeat.

import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(cv, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

const rnd = (a, b) => a + Math.random() * (b - a);

/* ---------------------------------------------------------------- walnut */

let _walnut = null;
export function walnut() {
  if (_walnut) return _walnut;
  const cv = canvas(1024, 1024), g = cv.getContext('2d');
  g.fillStyle = '#4a3526';
  g.fillRect(0, 0, 1024, 1024);
  // long grain
  for (let i = 0; i < 220; i++) {
    const y = rnd(0, 1024);
    const amp = rnd(2, 14), per = rnd(80, 420), ph = rnd(0, 7);
    const dark = Math.random() < 0.55;
    g.strokeStyle = dark ? `rgba(24,15,8,${rnd(0.05, 0.2)})` : `rgba(160,120,80,${rnd(0.03, 0.1)})`;
    g.lineWidth = rnd(0.6, 2.4);
    g.beginPath();
    for (let x = 0; x <= 1024; x += 8) {
      const yy = y + Math.sin(x / per + ph) * amp + Math.sin(x / 23 + ph * 2) * 1.2;
      x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
    }
    g.stroke();
  }
  // cathedral arcs, sparse
  for (let i = 0; i < 5; i++) {
    const cx = rnd(100, 900), cy = rnd(100, 900);
    for (let r = 10; r < 160; r += rnd(7, 16)) {
      g.strokeStyle = `rgba(26,16,9,${rnd(0.04, 0.11)})`;
      g.lineWidth = rnd(0.7, 1.8);
      g.beginPath();
      g.ellipse(cx, cy, r * 1.7, r, rnd(-0.2, 0.2), 0, Math.PI * 2);
      g.stroke();
    }
  }
  // fine pores
  const img = g.getImageData(0, 0, 1024, 1024), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8;
  }
  g.putImageData(img, 0, 0);
  _walnut = tex(cv);
  return _walnut;
}

/* ------------------------------------------------------- brushed metal */

let _brushed = null;
export function brushed() {
  if (_brushed) return _brushed;
  const cv = canvas(512, 512), g = cv.getContext('2d');
  g.fillStyle = '#b9bcbe';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const base = 182 + rnd(-10, 10);
    g.fillStyle = `rgba(${base},${base + 2},${base + 4},0.55)`;
    g.fillRect(0, y, 512, 1);
    for (let i = 0; i < 26; i++) {
      const v = 150 + rnd(0, 90);
      g.fillStyle = `rgba(${v},${v},${v},0.10)`;
      g.fillRect(rnd(0, 512), y + (Math.random() < 0.5 ? 0 : 1), rnd(30, 220), 1);
    }
  }
  _brushed = tex(cv);
  return _brushed;
}

/* --------------------------------------------------- perforation (hex) */

let _perf = null;
export function perf() {
  if (_perf) return _perf;
  const cv = canvas(256, 256), g = cv.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#000';
  const R = 7;
  for (let row = 0; row * R * 1.5 < 280; row++) {
    for (let col = 0; col * R * 2.6 < 280; col++) {
      const x = col * R * 2.6 + (row % 2 ? R * 1.3 : 0);
      const y = row * R * 1.5;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 3 * k;
        const px = x + Math.cos(a) * R * 0.62, py = y + Math.sin(a) * R * 0.62;
        k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
  }
  _perf = tex(cv, { srgb: false });
  return _perf;
}

/* ------------------------------------------------------------ pcb */

export function pcb(w = 1024, h = 880, base = '#0f4a2c') {
  const cv = canvas(w, h), g = cv.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  // copper traces
  g.strokeStyle = 'rgba(190,160,80,0.16)';
  g.lineWidth = 2;
  for (let i = 0; i < 130; i++) {
    let x = rnd(0, w), y = rnd(0, h);
    g.beginPath(); g.moveTo(x, y);
    const steps = 2 + (Math.random() * 3) | 0;
    for (let s = 0; s < steps; s++) {
      if (Math.random() < 0.5) x += rnd(-140, 140); else y += rnd(-140, 140);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // via dots
  g.fillStyle = 'rgba(200,180,120,0.25)';
  for (let i = 0; i < 400; i++) {
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(1, 2.4), 0, Math.PI * 2); g.fill();
  }
  // silkscreen marks
  g.strokeStyle = 'rgba(235,235,225,0.5)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) {
    const x = rnd(10, w - 60), y = rnd(10, h - 24);
    g.strokeRect(x, y, rnd(18, 52), rnd(10, 20));
  }
  g.fillStyle = 'rgba(235,235,225,0.65)';
  g.font = '13px monospace';
  for (let i = 0; i < 18; i++) g.fillText(['C', 'R', 'U', 'J', 'Q'][i % 5] + (100 + (Math.random() * 800 | 0)), rnd(10, w - 40), rnd(14, h - 8));
  return tex(cv);
}

/* --------------------------------------------------- label (text plane) */

export function labelTexture(lines, { w = 512, h = 256, bg = null, fg = '#d8d5cc', align = 'center', font = '600 42px -apple-system, Arial', pad = 24 } = {}) {
  const cv = canvas(w, h), g = cv.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg;
  g.textAlign = align;
  const lh = (h - pad * 2) / lines.length;
  lines.forEach((ln, i) => {
    const [txt, size, weight] = Array.isArray(ln) ? ln : [ln, null, null];
    const f = size ? `${weight || 600} ${size}px -apple-system, Arial` : font;
    g.font = f;
    g.fillText(txt, align === 'center' ? w / 2 : pad, pad + lh * (i + 0.5) + (size || 42) * 0.02);
  });
  return tex(cv);
}

/* ------------------------------------------- small util: dot / led decal */

export function ledTexture(color = '#c9a86c') {
  const cv = canvas(64, 64), g = cv.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, color);
  grad.addColorStop(0.4, color + 'aa');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return tex(cv);
}

/* --------------------------------------------------- material shortcuts */

export function matWalnut(rep = [2, 1]) {
  const t = walnut().clone();
  t.needsUpdate = true;
  t.repeat.set(rep[0], rep[1]);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.02 });
}

export function matBrushed(rep = [1, 1], rough = 0.34) {
  const t = brushed().clone();
  t.needsUpdate = true;
  t.repeat.set(rep[0], rep[1]);
  return new THREE.MeshStandardMaterial({ map: t, color: 0xffffff, roughness: rough, metalness: 0.85 });
}

export function matGraphite(rough = 0.55) {
  return new THREE.MeshStandardMaterial({ color: 0x2b2b29, roughness: rough, metalness: 0.42 });
}

export function matBlackPlastic(rough = 0.44) {
  return new THREE.MeshStandardMaterial({ color: 0x141414, roughness: rough, metalness: 0.1 });
}

export function matSilver(rough = 0.3) {
  return new THREE.MeshStandardMaterial({ color: 0xc7c9ca, roughness: rough, metalness: 0.9 });
}
