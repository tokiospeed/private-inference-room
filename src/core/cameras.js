// Camera rig: user orbit (vendored OrbitControls) + cinematic keyframe moves.
// Cinema owns the camera; a user drag hands control back instantly.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { easeInOut } from './tweens.js';
import { bus } from './events.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const CAM_PRESETS = {
  wide:      { pos: V3(2.75, 1.8, 2.75), tgt: V3(-0.15, 0.85, -1.25) },
  desk:      { pos: V3(-0.22, 1.5, 0.12), tgt: V3(-0.58, 0.9, -1.85) },
  monitor:   { pos: V3(-0.42, 1.28, -1.05), tgt: V3(-0.55, 1.16, -1.95) },
  screen:    { pos: V3(-0.55, 1.17, -1.16), tgt: V3(-0.55, 1.15, -1.97) },
  bench:     { pos: V3(-0.95, 1.62, 0.5), tgt: V3(-1.95, 0.92, -0.62) },
  rackFront: { pos: V3(-0.2, 1.32, 0.85), tgt: V3(1.48, 0.7, -1.5) },
  rackRear:  { pos: V3(2.2, 1.42, 0.4), tgt: V3(1.95, 0.75, -1.5) },
  rackInside:{ pos: V3(0.38, 1.52, -0.72), tgt: V3(1.48, 0.58, -1.5) },
  finale:    { pos: V3(-0.55, 1.3, -0.72), tgt: V3(-0.55, 1.15, -1.95) },
};

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = 5.2;
    this.controls.maxPolarAngle = 1.52;
    this.controls.minPolarAngle = 0.18;
    this.controls.minAzimuthAngle = -1.25;
    this.controls.maxAzimuthAngle = 1.25;
    this.controls.target.set(-0.15, 0.85, -1.25);
    this.controls.update();

    this.cinema = null;      // {keys:[{t0,t1,pos,tgt,ease}], t, dur, onDone}
    this.idle = { on: false, t: 0 };
    this.shake = 0;

    dom.addEventListener('pointerdown', () => this.interrupt(), { capture: true });
    dom.addEventListener('wheel', () => this.interrupt(), { capture: true, passive: true });
  }

  interrupt() {
    if (this.cinema) {
      const { keys, t } = this.cinema;
      const last = [...keys].reverse().find((k) => t >= k.t0) || keys[0];
      this.camera.position.copy(last.pos);
      this.controls.target.copy(last.tgt);
      this.cinema = null;
    }
    this.idle.on = false;
    this.controls.enabled = true;
    bus.emit('cinema-interrupted');
  }

  /** Fly once to a preset. */
  flyTo(preset, dur = 1.6, onDone) {
    const p = CAM_PRESETS[preset];
    if (!p) return;
    this.runCinema([{ t0: 0, t1: 1, pos: p.pos.clone(), tgt: p.tgt.clone() }], dur, onDone);
  }

  /**
   * keys: [{t0,t1, pos, tgt}] with t in 0..1 of the whole move.
   * Held gaps keep the camera still between keys.
   */
  runCinema(keys, dur, onDone) {
    this.controls.enabled = false;
    this.cinema = { keys, t: 0, dur, onDone };
    bus.emit('cinema-started');
  }

  stopCinema() {
    if (this.cinema) this.interrupt();
  }

  update(dt) {
    if (this.cinema) {
      const c = this.cinema;
      c.t += dt / c.dur;
      const t = Math.min(c.t, 1);
      // active key = last key whose t0 <= t; blend toward its target by its own progress
      let k = null;
      for (const key of c.keys) if (t >= key.t0) k = key;
      if (k) {
        const span = Math.max(k.t1 - k.t0, 1e-4);
        const u = easeInOut(Math.min((t - k.t0) / span, 1));
        const startPos = k.fromPos ?? (k.fromPos = this.camera.position.clone());
        const startTgt = k.fromTgt ?? (k.fromTgt = this.controls.target.clone());
        this.camera.position.lerpVectors(startPos, k.pos, u);
        this.controls.target.lerpVectors(startTgt, k.tgt, u);
        this.camera.lookAt(this.controls.target);
      }
      if (t >= 1) {
        this.cinema = null;
        this.controls.enabled = true;
        if (c.onDone) c.onDone();
        bus.emit('cinema-done');
      }
      return;
    }

    // idle drift: slow azimuth sway after 30 s without input
    if (this.idle.on) {
      this.idle.t += dt;
      const a = Math.sin(this.idle.t * 0.11) * 0.05;
      const az0 = this.idle.baseAz + a;
      const r = this.camera.position.clone().sub(this.controls.target);
      const pol = Math.acos(Math.min(1, Math.max(-1, r.y / r.length())));
      const hor = Math.hypot(r.x, r.z);
      this.camera.position.set(
        this.controls.target.x + hor * Math.sin(az0) * Math.sin(pol),
        this.controls.target.y + r.length() * Math.cos(pol),
        this.controls.target.z + hor * Math.cos(az0) * Math.sin(pol)
      );
    }
    this.controls.update();
  }

  armIdle() {
    if (this.idle.on) return;
    const r = this.camera.position.clone().sub(this.controls.target);
    this.idle.baseAz = Math.atan2(r.x, r.z);
    this.idle.on = true;
    this.idle.t = 0;
  }
  disarmIdle() { this.idle.on = false; }
}
