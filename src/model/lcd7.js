// 7-inch industrial status LCD in a 2U rack panel. 1024×600 canvas texture,
// restrained monochrome readout fed by real telemetry (N/A when unknown).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matBlackPlastic, matGraphite } from '../core/textures.js';

const CW = 1024, CH = 600;
const MONO = (px, w = 400) => `${w} ${px}px "SF Mono", ui-monospace, Menlo, monospace`;

export class RackLcdUI {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CW; this.canvas.height = CH;
    this.ctx = this.canvas.getContext('2d');
    this.dirty = true;
    this.clock = 0;
    this.power = false;
    this.bootT = 0;
    this.get = () => ({}); // injected: telemetry snapshot
  }
  tick(dt) {
    this.clock += dt;
    if (this.power) {
      this.bootT += dt;
      if (this.clock % 0.5 < dt) this.dirty = true;
    }
    if (this.dirty) { this.draw(); this.dirty = false; }
  }
  touch() { this.dirty = true; }

  draw() {
    const g = this.ctx;
    g.fillStyle = '#0b0d0b';
    g.fillRect(0, 0, CW, CH);
    if (!this.power) {
      g.fillStyle = '#141614';
      g.font = MONO(22);
      g.textAlign = 'center';
      g.fillText('· STANDBY ·', CW / 2, CH / 2);
      return;
    }
    if (this.bootT < 1.4) {
      g.fillStyle = '#0b0d0b'; g.fillRect(0, 0, CW, CH);
      g.fillStyle = '#9db98a';
      g.font = MONO(26);
      g.textAlign = 'center';
      g.globalAlpha = Math.min(1, this.bootT * 2);
      g.fillText('SERVER STATUS — INITIALISING', CW / 2, CH / 2);
      g.globalAlpha = 1;
      return;
    }

    const m = this.get();
    const NA = (v, s = '') => (v == null ? 'N/A' : `${v}${s}`);

    // frame
    g.strokeStyle = '#243024';
    g.lineWidth = 2;
    g.strokeRect(14, 14, CW - 28, CH - 28);
    g.fillStyle = '#9db98a';
    g.font = MONO(24, 600);
    g.textAlign = 'left';
    g.fillText('SERVER STATUS', 40, 58);
    const dot = (Math.floor(this.clock * 2) % 2) ? '#9db98a' : '#31402f';
    g.fillStyle = dot;
    g.beginPath(); g.arc(CW - 52, 48, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5c6e58';
    g.font = MONO(18);
    g.textAlign = 'right';
    g.fillText(m.phase || 'BOOT', CW - 78, 56);
    g.textAlign = 'left';

    const rowH = 52;
    let y = 112;
    const row = (k, v, warn = false) => {
      g.fillStyle = '#5c6e58';
      g.font = MONO(20);
      g.fillText(k, 40, y);
      g.fillStyle = warn ? '#d3a25e' : '#c9d6c2';
      g.font = MONO(22, 500);
      g.textAlign = 'right';
      g.fillText(String(v), CW - 40, y);
      g.textAlign = 'left';
      g.strokeStyle = '#1c241c';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(40, y + 14); g.lineTo(CW - 40, y + 14); g.stroke();
      y += rowH;
    };

    const runtime = m.runtime || 'OFFLINE';
    row('RUNTIME', runtime === 'ok' ? 'CONNECTED' : runtime === 'connecting' ? 'PROBING…' : runtime === 'nomodel' ? 'NO MODEL' : 'NOT CONNECTED', runtime !== 'ok');
    row('MODEL', m.model ? m.model.replace(/:latest$/, '').slice(0, 26) : '—');
    row('CPU LOAD', NA(m.cpuPct, ' %'));
    row('CPU TEMP', NA(m.cpuTemp, ' °C'));
    row('GPU', m.gpuName ? m.gpuName.slice(0, 24) : 'N/A');
    row('GPU TEMP', NA(m.gpuTemp, ' °C'));

    // VRAM bar
    g.fillStyle = '#5c6e58'; g.font = MONO(20); g.fillText('GPU MEMORY', 40, y);
    g.textAlign = 'right'; g.fillStyle = '#c9d6c2'; g.font = MONO(22, 500);
    const vram = (m.vramUsed != null && m.vramTotal) ? `${m.vramUsed.toFixed(1)} / ${m.vramTotal.toFixed(1)} GB` : 'N/A';
    g.fillText(vram, CW - 40, y);
    g.textAlign = 'left';
    if (m.vramUsed != null && m.vramTotal) {
      const bx = 40, bw = CW - 80, by = y + 12;
      g.fillStyle = '#1a211a'; g.fillRect(bx, by, bw, 12);
      g.fillStyle = '#9db98a';
      g.fillRect(bx, by, bw * Math.min(1, m.vramUsed / m.vramTotal), 12);
      y += 30;
    }
    y += rowH - 18;
    row('SYSTEM RAM', NA(m.ramPct, ' %'));
    row('STORAGE', NA(m.diskPct, ' %'));
    row('NETWORK', m.net ? `↓${m.net.rx} ↑${m.net.tx} MB/s` : 'N/A');
    row('UPTIME', m.uptime || '—');
    row('INFERENCE', m.tokS != null ? `${m.tokS.toFixed(1)} TOK/S` : (m.modelStatus || 'IDLE'), m.tokS != null);
  }
}

/* the 2U rack panel holding the 7-inch display */
export function buildLcdPanel(rackUi) {
  const g = new THREE.Group();
  const W = 0.443, H = 0.086, D = 0.06;
  const plate = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 2, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x161615, roughness: 0.55, metalness: 0.45 }));
  plate.position.y = H / 2;
  g.add(plate);
  // screen recess
  const scrW = 0.155, scrH = 0.086 * 0.62;
  const recess = new THREE.Mesh(new THREE.BoxGeometry(scrW + 0.012, scrH + 0.012, 0.004), matBlackPlastic(0.5));
  recess.position.set(-0.10, H / 2, -D / 2 - 0.001);
  g.add(recess);
  const tex = new THREE.CanvasTexture(rackUi.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(-0.10, H / 2, -D / 2 - 0.004);
  g.add(screen);
  // side buttons
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10), matGraphite(0.4));
    b.rotation.x = Math.PI / 2;
    b.position.set(0.09, H - 0.02 - i * 0.016, -D / 2 - 0.002);
    g.add(b);
  }
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x1c241c });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.005, 0.005), ledMat);
  led.position.set(0.16, H / 2, -D / 2 - 0.0021);
  g.add(led);
  // rack ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.018, H, 0.003), matBlackPlastic(0.5));
    ear.position.set(s * (W / 2 + 0.008), H / 2, 0.002);
    g.add(ear);
  }
  return { group: g, tex, ledMat };
}
