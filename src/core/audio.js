// Foley engine — every sound is synthesized (noise + filters + envelopes),
// positioned with HRTF panners at world coordinates. Three buses:
// hardware (mechanical events), ambient (room/server), ui (interface).
// Audio starts only after the first user gesture (autoplay policy).

import * as THREE from 'three';
import { bus } from './events.js';

export class Foley {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volumes = { master: 0.8, hw: 0.9, amb: 0.55 };
    this.listenerObj = null; // three camera
    this.fanLevel = 0;       // 0..1 target from power state
    this.fanGain = 0;
    this.ambLevel = 0.25;    // room tone target
    this._nodes = {};
  }

  /* ------------------------------ bootstrap ------------------------------ */

  start() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = this.ctx = new C();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -18;
    this.comp.knee.value = 24;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.22;
    this.master.connect(this.comp).connect(ctx.destination);

    this.hwBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.uiBus = ctx.createGain();
    this.hwBus.gain.value = this.volumes.hw;
    this.ambBus.gain.value = this.volumes.amb;
    this.uiBus.gain.value = 0.8;
    this.hwBus.connect(this.master);
    this.ambBus.connect(this.master);
    this.uiBus.connect(this.master);

    // shared noise buffers
    this.noiseBuf = this._makeNoise(2.0, 'white');
    this.brownBuf = this._makeNoise(3.0, 'brown');

    // room tone: soft brown noise through a low shelf + faint hum
    this.roomTone = this._loop(this.brownBuf, 340, 0.0);
    this.hum = ctx.createOscillator();
    this.hum.type = 'sine';
    this.hum.frequency.value = 58;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    const hum2 = ctx.createOscillator();
    hum2.type = 'sine'; hum2.frequency.value = 116;
    const hum2g = ctx.createGain(); hum2g.gain.value = 0.4;
    hum2.connect(hum2g).connect(this.humGain);
    this.hum.connect(this.humGain);
    const p = this._panner([0, 1.2, -1.2], 0.5);
    this.humGain.connect(p).connect(this.ambBus);
    this.hum.start(); hum2.start();

    // server fan bed: filtered noise, level follows fanLevel
    this.fanSrc = this._loop(this.noiseBuf, 900, 0.0);
    const fp = this._panner([RACK_PAN.x, 1.0, RACK_PAN.z], 0.9);
    this.fanSrc.filter.type = 'bandpass';
    this.fanSrc.filter.frequency.value = 620;
    this.fanSrc.filter.Q.value = 0.7;
    this.fanSrc.gain.connect(fp).connect(this.ambBus);

    // gentle desk-lamp/room hiss at the workstation
    this.deskAir = this._loop(this.brownBuf, 500, 0.0);
    const dp = this._panner([DESK_PAN.x, 1.0, DESK_PAN.z], 0.4);
    this.deskAir.filter.type = 'lowpass';
    this.deskAir.filter.frequency.value = 300;
    this.deskAir.gain.connect(dp).connect(this.ambBus);

    this.started = true;
  }

  setVolume(busName, v) {
    this.volumes[busName] = v;
    if (!this.ctx) return;
    if (busName === 'master') this.master.gain.value = v;
    if (busName === 'hw') this.hwBus.gain.value = v;
    if (busName === 'amb') this.ambBus.gain.value = v;
  }

  _makeNoise(sec, kind) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(2, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
        else d[i] = w;
      }
    }
    return buf;
  }

  _loop(buf, cutoff, gainV) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = gainV;
    src.connect(filter).connect(gain);
    src.start();
    return { src, filter, gain };
  }

  _panner([x, y, z], refDist = 1) {
    const ctx = this.ctx;
    const p = ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = refDist;
    p.maxDistance = 14;
    p.rolloffFactor = 1.1;
    if (p.positionX) {
      p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z;
    } else p.setPosition(x, y, z);
    return p;
  }

  /* -------------------------- primitive voices -------------------------- */

  /** one-shot noise burst through a filter with a fast envelope */
  _burst({ pos = [0, 1, -1], dur = 0.08, freq = 1800, q = 1, type = 'bandpass', gainV = 0.5, att = 0.004, busN = 'hw', rate = 1 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainV, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this._panner(pos)).connect(this[busN + 'Bus'] || this.hwBus);
    src.start(t, Math.random() * 1.2);
    src.stop(t + dur + 0.05);
  }

  /** tonal body: a short inharmonic metallic ring */
  _tone({ pos = [0, 1, -1], freq = 200, dur = 0.4, gainV = 0.2, type = 'sine', busN = 'hw', slide = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainV, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this._panner(pos)).connect(this[busN + 'Bus'] || this.hwBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /* ---------------------------- named foley ---------------------------- */

  // world position helpers so sounds come from where the action is
  at(p) { return [p.x, p.y, p.z]; }

  chassisPlace(p) {
    const pos = this.at(p);
    this._tone({ pos, freq: 52, dur: 0.5, gainV: 0.9 });
    this._tone({ pos, freq: 148, dur: 0.9, gainV: 0.16 });
    this._tone({ pos, freq: 271, dur: 0.7, gainV: 0.1 });
    this._tone({ pos, freq: 415, dur: 0.5, gainV: 0.05 });
    this._burst({ pos, dur: 0.12, freq: 900, gainV: 0.3 });
    this._burst({ pos, dur: 0.3, freq: 320, gainV: 0.12, att: 0.05 });
  }

  chassisSlide(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 1.6, freq: 500, q: 0.8, gainV: 0.10, att: 0.3 });
  }

  metalRack(p) { // rails contact
    const pos = this.at(p);
    this._tone({ pos, freq: 66, dur: 0.4, gainV: 0.7 });
    this._tone({ pos, freq: 190, dur: 0.5, gainV: 0.12 });
    this._burst({ pos, dur: 0.08, freq: 1400, gainV: 0.22 });
  }

  screwRun(p, n = 8) { // screwdriver ratchet
    const pos = this.at(p);
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        this._burst({ pos, dur: 0.03, freq: 2600 + Math.random() * 900, q: 4, gainV: 0.14 });
        this._tone({ pos, freq: 210, dur: 0.05, gainV: 0.05 });
      }, i * (110 + Math.random() * 50));
    }
    setTimeout(() => this.clickSoft(pos), n * 150);
  }

  clickSoft(pos) {
    this._burst({ pos: this.at(pos), dur: 0.035, freq: 1900, q: 3, gainV: 0.16 });
    this._tone({ pos: this.at(pos), freq: 130, dur: 0.06, gainV: 0.08 });
  }

  socketLever(p) { // two-stage socket release
    const pos = this.at(p);
    this._tone({ pos, freq: 90, dur: 0.12, gainV: 0.3 });
    setTimeout(() => this._burst({ pos, dur: 0.05, freq: 2300, q: 3, gainV: 0.2 }), 90);
  }

  cpuDrop(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.05, freq: 1200, q: 2, gainV: 0.14 });
    this._tone({ pos, freq: 160, dur: 0.1, gainV: 0.12 });
  }

  dimmLatch(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.028, freq: 3100, q: 5, gainV: 0.22 });
    this._burst({ pos, dur: 0.05, freq: 1500, q: 2, gainV: 0.1, att: 0.002 });
    this._tone({ pos, freq: 240, dur: 0.05, gainV: 0.05 });
  }

  gpuSeat(p) {
    const pos = this.at(p);
    this._tone({ pos, freq: 74, dur: 0.3, gainV: 0.45 });
    this._burst({ pos, dur: 0.06, freq: 1700, q: 2.5, gainV: 0.18 });
    setTimeout(() => this.clickSoft(pos), 240);
  }

  hddHandle(p) { // tray handle swing + latch
    const pos = this.at(p);
    this._burst({ pos, dur: 0.09, freq: 1100, q: 1.2, gainV: 0.08, att: 0.02 });
    setTimeout(() => {
      this._burst({ pos, dur: 0.03, freq: 2800, q: 4, gainV: 0.2 });
      this._tone({ pos, freq: 200, dur: 0.06, gainV: 0.07 });
    }, 70);
  }

  hddSlide(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.22, freq: 800, q: 0.9, gainV: 0.07, att: 0.06 });
  }

  psuInsert(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.3, freq: 700, q: 0.9, gainV: 0.1, att: 0.08 });
    setTimeout(() => {
      this._burst({ pos, dur: 0.04, freq: 2400, q: 4, gainV: 0.18 });
      this._tone({ pos, freq: 120, dur: 0.12, gainV: 0.16 });
    }, 240);
  }

  cableClick(p) { // RJ45 / SFP+
    const pos = this.at(p);
    this._burst({ pos, dur: 0.03, freq: 3400, q: 5, gainV: 0.22 });
    this._tone({ pos, freq: 300, dur: 0.04, gainV: 0.06 });
    setTimeout(() => this._burst({ pos, dur: 0.02, freq: 2600, q: 4, gainV: 0.1 }), 40);
  }

  doorSwing(p, open = true) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.5, freq: open ? 420 : 360, q: 0.8, gainV: 0.07, att: 0.12 });
    if (!open) setTimeout(() => {
      this._burst({ pos, dur: 0.05, freq: 1900, q: 3, gainV: 0.2 });
      this._tone({ pos, freq: 95, dur: 0.22, gainV: 0.2 });
    }, 460);
  }

  powerButton(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.03, freq: 2200, q: 4, gainV: 0.2 });
    this._tone({ pos, freq: 110, dur: 0.07, gainV: 0.14 });
  }

  relayClack(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 0.04, freq: 1500, q: 3, gainV: 0.24 });
    this._tone({ pos, freq: 70, dur: 0.14, gainV: 0.2 });
  }

  postBeep() {
    if (!this.ctx || !this.enabled) return;
    this._tone({ pos: [RACK_PAN.x, 1.0, RACK_PAN.z], freq: 660, dur: 0.16, gainV: 0.10, busN: 'hw' });
  }

  chime() { // inference done — two soft sines
    if (!this.ctx || !this.enabled) return;
    this._tone({ pos: [DESK_PAN.x, 1.2, DESK_PAN.z], freq: 523.25, dur: 0.5, gainV: 0.07, busN: 'ui' });
    setTimeout(() => this._tone({ pos: [DESK_PAN.x, 1.2, DESK_PAN.z], freq: 784, dur: 0.7, gainV: 0.06, busN: 'ui' }), 160);
  }

  uiTick() {
    this._burst({ pos: [DESK_PAN.x, 1.2, DESK_PAN.z], dur: 0.02, freq: 3800, q: 6, gainV: 0.05, busN: 'ui' });
  }

  hddSpindleUp(p) {
    const pos = this.at(p);
    this._burst({ pos, dur: 1.4, freq: 240, type: 'lowpass', gainV: 0.05, att: 0.5 });
    this._tone({ pos, freq: 90, dur: 1.2, gainV: 0.03, slide: 40 });
  }

  /* -------------------------- continuous states -------------------------- */

  /** fanLevel 0..1 from power state; ambLevel for room tone */
  setLevels({ fan = null, amb = null } = {}) {
    if (fan != null) this.fanLevel = fan;
    if (amb != null) this.ambLevel = amb;
  }

  update(dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ramp = (g, target) => {
      g.gain.setTargetAtTime(target, t, 0.4);
    };
    ramp(this.roomTone.gain.gain, 0.028 * this.ambLevel);
    ramp(this.humGain, 0.006 * this.ambLevel);
    ramp(this.deskAir.gain.gain, 0.012 * this.ambLevel);
    const f = this.fanLevel;
    ramp(this.fanSrc.gain.gain, 0.16 * f);
    this.fanSrc.filter.frequency.setTargetAtTime(480 + 900 * f, t, 0.5);

    // listener follows the camera
    const l = this.ctx.listener;
    const cam = this.listenerObj;
    if (cam) {
      const p = cam.getWorldPosition(new THREE.Vector3());
      const d = cam.getWorldDirection(new THREE.Vector3());
      const up = new THREE.Vector3(0, 1, 0);
      if (l.positionX) {
        l.positionX.setTargetAtTime(p.x, t, 0.02);
        l.positionY.setTargetAtTime(p.y, t, 0.02);
        l.positionZ.setTargetAtTime(p.z, t, 0.02);
        l.forwardX.setTargetAtTime(d.x, t, 0.02);
        l.forwardY.setTargetAtTime(d.y, t, 0.02);
        l.forwardZ.setTargetAtTime(d.z, t, 0.02);
        l.upX.setTargetAtTime(up.x, t, 0.02);
        l.upY.setTargetAtTime(up.y, t, 0.02);
        l.upZ.setTargetAtTime(up.z, t, 0.02);
      } else {
        l.setPosition(p.x, p.y, p.z);
        l.setOrientation(d.x, d.y, d.z, up.x, up.y, up.z);
      }
    }
  }
}

const RACK_PAN = { x: 1.48, z: -1.5 };
const DESK_PAN = { x: -0.55, z: -1.6 };

export const foley = new Foley();
