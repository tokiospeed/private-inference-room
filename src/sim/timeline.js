// The five-scene installation timeline. Cues fire at scene-local times;
// every move is a tween, every sound is keyed to its mechanical action,
// and the camera runs keyframed cinema moves (interruptible by the user).

import * as THREE from 'three';
import { bus } from '../core/events.js';
import { easeInOut, easeOutCubic, easeOutBack } from '../core/tweens.js';

export const DEMO_PROMPT =
  'Explain how a private home AI server processes a language model request, from prompt submission and model loading to GPU inference and token generation. Explain the difference between prompt evaluation and output generation.';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const QY = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0));

export class Timeline {
  constructor({ scene, chassis, rackRefs, monitorRef, power, foley, rig, screenUI, rackUi }) {
    this.scene = scene; this.chassis = chassis; this.rack = rackRefs;
    this.monitor = monitorRef; this.power = power; this.foley = foley;
    this.rig = rig; this.screenUI = screenUI; this.rackUi = rackUi;
    this.tw = null; // set by main (shared tween manager)
    this.idx = -1;
    this.t = 0;
    this.playing = false;
    this.speed = 1;
    this.ff = false;
    this.done = false;
    this.cables = [];
    this.scenes = this._build();
    bus.on('tl-toggle', () => this.toggle());
    bus.on('tl-skip', () => this.skip());
  }

  /* ------------------------------ utilities ------------------------------ */

  _say(kicker, main) { bus.emit('caption', { kicker, main }); }
  _snd(fn, ...a) { if (!this.ff) fn.apply(this.foley, a); }

  _move(obj, toPos, toQuat, dur, { ease = easeInOut, onDone, sound } = {}) {
    const fp = obj.position.clone(), fq = obj.quaternion.clone();
    const tq = toQuat ?? obj.quaternion.clone();
    return this.tw.add({
      dur, ease,
      onUpdate: (k) => {
        obj.position.lerpVectors(fp, toPos, k);
        obj.quaternion.slerpQuaternions(fq, tq, k);
      },
      onDone: () => { if (sound) this._snd(sound); if (onDone) onDone(); },
    });
  }

  _worldOf(obj) {
    obj.updateMatrixWorld(true);
    return {
      pos: obj.getWorldPosition(new THREE.Vector3()),
      quat: obj.getWorldQuaternion(new THREE.Quaternion()),
    };
  }

  _cable(points, r = 0.004, color = 0x141414) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 72, r, 8, false);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
    const total = geo.index.count;
    geo.setDrawRange(0, 0);
    mesh.visible = false;
    this.scene.add(mesh);
    const connector = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.014, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.4, metalness: 0.5 }));
    connector.visible = false;
    this.scene.add(connector);
    const c = {
      mesh, connector, curve, total,
      progress(p) {
        mesh.visible = p > 0.001;
        connector.visible = p > 0.001 && p < 0.999;
        geo.setDrawRange(0, Math.floor(total * Math.min(1, p)));
        connector.position.copy(curve.getPointAt(Math.min(0.999, p)));
      },
    };
    this.cables.push(c);
    return c;
  }

  /* ------------------------------- scenes ------------------------------- */

  _build() {
    const ch = this.chassis;
    const parts = ch.parts;
    const rack = this.rack;
    const S = [];
    const self = this;

    /* ---------------- SCENE 1 — workspace introduction ---------------- */
    S.push({
      id: 'S1', kicker: 'PRIVATE INFERENCE ROOM', main: 'INITIAL INSTALLATION', dur: 16,
      cam: [
        { t0: 0.0, t1: 0.38, pos: V(2.55, 1.72, 2.55), tgt: V(-0.1, 0.9, -1.3) },
        { t0: 0.38, t1: 0.66, pos: V(-0.2, 1.42, 0.35), tgt: V(-0.55, 1.0, -1.9) },
        { t0: 0.66, t1: 0.9, pos: V(-0.72, 1.12, -0.85), tgt: V(-0.55, 1.05, -1.95) },
        { t0: 0.9, t1: 1.0, pos: V(0.35, 1.15, 0.1), tgt: V(1.5, 0.75, -1.5) },
      ],
      cues: [
        { t: 0.4, fn: () => this._say('SCENE 1', 'WORKSPACE INTRODUCTION') },
        { t: 12.5, fn: () => this._say('THE RACK IS EMPTY', 'SERVER ASSEMBLY BEGINS') },
      ],
    });

    /* ---------------- SCENE 2 — server assembly ---------------- */
    S.push({
      id: 'S2', kicker: 'SUPERMICRO CSE-747', main: 'SERVER ASSEMBLY', dur: 42,
      cam: [
        { t0: 0.0, t1: 0.1, pos: V(-1.0, 1.72, 0.4), tgt: V(-1.95, 0.95, -0.6) },
        { t0: 0.1, t1: 0.2, pos: V(-1.25, 1.58, -0.05), tgt: V(-1.95, 1.0, -0.6) },
        { t0: 0.2, t1: 0.3, pos: V(-1.42, 1.62, -0.25), tgt: V(-1.98, 1.0, -0.55) },
        { t0: 0.3, t1: 0.42, pos: V(-1.52, 1.6, -0.4), tgt: V(-2.0, 0.99, -0.5) },
        { t0: 0.42, t1: 0.52, pos: V(-1.62, 1.5, -0.5), tgt: V(-2.02, 0.98, -0.55) },
        { t0: 0.52, t1: 0.64, pos: V(-1.55, 1.46, -0.35), tgt: V(-1.95, 0.97, -0.55) },
        { t0: 0.64, t1: 0.76, pos: V(-1.8, 1.52, -0.75), tgt: V(-2.15, 1.02, -0.76) },
        { t0: 0.76, t1: 0.88, pos: V(-1.75, 1.56, -0.4), tgt: V(-2.15, 1.06, -0.43) },
        { t0: 0.88, t1: 1.0, pos: V(-1.05, 1.7, 0.3), tgt: V(-1.95, 0.95, -0.6) },
      ],
      cues: [
        { t: 0.6, fn: () => { this._snd(self.foley.chassisSlide, ch.poses.pallet.pos); this._move(ch.group, ch.poses.bench.pos, QY(ch.poses.bench.rotY), 3.2, { onDone: () => { this._snd(self.foley.chassisPlace, ch.poses.bench.pos); ch.bakeInstallWorld(); } }); } },
        { t: 4.4, fn: () => { this._snd(self.foley.doorSwing, ch.poses.bench.pos, true); this.tw.add({ dur: 1.3, onUpdate: (k) => { ch.doorHinge.rotation.y = easeOutCubic(k) * 1.85; } }); } },
        { t: 6.0, fn: () => {
          this.scene.attach(parts.cover);
          const from = this._worldOf(parts.cover);
          const toP = V(-2.26, 0.66, -0.12);
          const toQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ch.poses.bench.rotY, 0.24));
          this._snd(self.foley.metalRack, from.pos);
          this._move(parts.cover, from.pos.clone().add(V(0, 0.32, 0)), from.quat, 0.9, { ease: easeOutCubic, onDone: () => {
            this._move(parts.cover, toP, toQ, 1.5, { onDone: () => this._snd(self.foley.clickSoft, toP) });
          } });
        } },
        { t: 8.6, fn: () => {
          const t = ch.installWorld.board; this._snd(self.foley.chassisSlide, t.pos);
          this._move(parts.board, t.pos, t.quat, 2.4, { onDone: () => { ch.attach('board'); this._snd(self.foley.clickSoft, t.pos); } });
        } },
        { t: 11.2, fn: () => this._snd(self.foley.screwRun, ch.poses.bench.pos.clone().add(V(0.05, 0.1, 0)), 8) },
        { t: 12.6, fn: () => {
          const t = ch.installWorld.cpu;
          this._move(parts.cpu, t.pos, t.quat, 1.5, { ease: easeOutCubic, onDone: () => { ch.attach('cpu'); this._snd(self.foley.cpuDrop, t.pos); } });
        } },
        { t: 14.4, fn: () => this._snd(self.foley.socketLever, ch.poses.bench.pos) },
        { t: 15.0, fn: () => {
          const t = ch.installWorld.cooler;
          this._move(parts.cooler, t.pos, t.quat, 1.8, { onDone: () => { ch.attach('cooler'); this._snd(self.foley.clickSoft, t.pos); } });
        } },
        { t: 17.0, fn: () => this._snd(self.foley.screwRun, ch.poses.bench.pos.clone().add(V(0, 0.12, 0)), 4) },
        ...Array.from({ length: 12 }, (_, i) => ({ t: 18.6 + i * 0.72, fn: () => {
          const t = ch.installWorld['ram' + i];
          this._move(parts.ram[i], t.pos, t.quat, 0.6, { ease: easeOutCubic, onDone: () => { ch.attach('ram' + i); this._snd(self.foley.dimmLatch, t.pos); } });
        } })),
        { t: 28.0, fn: () => {
          const t = ch.installWorld.gpu;
          this._move(parts.gpu, t.pos, t.quat, 2.4, { onDone: () => { ch.attach('gpu'); this._snd(self.foley.gpuSeat, t.pos); } });
        } },
        { t: 30.8, fn: () => this._snd(self.foley.screwRun, ch.poses.bench.pos.clone().add(V(-0.05, 0.12, 0)), 2) },
        ...Array.from({ length: 3 }, (_, i) => ({ t: 31.8 + i * 0.9, fn: () => {
          const t = ch.installWorld['fan' + i];
          this._move(parts.fans[i], t.pos, t.quat, 0.75, { onDone: () => { ch.attach('fan' + i); this._snd(self.foley.clickSoft, t.pos); } });
        } })),
        ...Array.from({ length: 2 }, (_, i) => ({ t: 34.8 + i * 1.7, fn: () => {
          const t = ch.installWorld['psu' + i];
          this._snd(self.foley.chassisSlide, t.pos);
          this._move(parts.psus[i], t.pos, t.quat, 1.4, { onDone: () => { ch.attach('psu' + i); this._snd(self.foley.psuInsert, t.pos); } });
        } })),
      ],
    });

    /* ---------------- SCENE 3 — storage installation ---------------- */
    S.push({
      id: 'S3', kicker: '192 TB RAW', main: 'STORAGE INSTALLATION', dur: 32,
      cam: [
        { t0: 0.0, t1: 0.12, pos: V(-1.35, 1.55, -0.15), tgt: V(-1.85, 1.02, -0.55) },
        { t0: 0.12, t1: 0.24, pos: V(-1.28, 1.5, -0.5), tgt: V(-1.66, 1.05, -0.6) },
        { t0: 0.24, t1: 0.9, pos: V(-1.26, 1.52, -0.55), tgt: V(-1.66, 1.06, -0.6) },
        { t0: 0.9, t1: 1.0, pos: V(-1.05, 1.68, 0.25), tgt: V(-1.95, 1.0, -0.6) },
      ],
      cues: [
        { t: 0.5, fn: () => this._say('SEAGATE EXOS X24 ×8 · SAMSUNG 990 PRO ×2', 'STORAGE INSTALLATION') },
        ...Array.from({ length: 2 }, (_, i) => ({ t: 1.6 + i * 1.8, fn: () => {
          const t = ch.installWorld['nvme' + i];
          this._move(parts.nvme[i], t.pos, t.quat, 1.3, { ease: easeOutCubic, onDone: () => { ch.attach('nvme' + i); this._snd(self.foley.clickSoft, t.pos); } });
        } })),
        ...Array.from({ length: 8 }, (_, i) => ({ t: 6.0 + i * 2.0, fn: () => {
          const t = ch.installWorld['hdd' + i];
          const handle = ch.handles[i];
          this._snd(self.foley.hddSlide, t.pos);
          this._move(parts.drives[i], t.pos, t.quat, 1.25, { onDone: () => {
            ch.attach('hdd' + i);
            this.tw.add({ dur: 0.5, onUpdate: (k) => { handle.rotation.y = 0.9 * (1 - easeOutCubic(k)); },
              onDone: () => this._snd(self.foley.hddHandle, t.pos) });
          } });
        } })),
        { t: 23.6, fn: () => this._snd(self.foley.hddSpindleUp, ch.poses.bench.pos) },
        { t: 25.0, fn: () => {
          const to = ch.group.localToWorld(V(0, 0, 0));
          const toQ = ch.group.getWorldQuaternion(new THREE.Quaternion());
          this._move(parts.cover, to, toQ, 2.0, { onDone: () => { ch.attach('cover'); this._snd(self.foley.metalRack, to); } });
        } },
        { t: 28.0, fn: () => { this._snd(self.foley.doorSwing, ch.poses.bench.pos, false);
          this.tw.add({ dur: 1.1, onUpdate: (k) => { ch.doorHinge.rotation.y = 1.85 * (1 - easeInOut(k)); } }); } },
      ],
    });

    /* ---------------- SCENE 4 — rack installation ---------------- */
    S.push({
      id: 'S4', kicker: '18U · PDU · 10 GbE', main: 'RACK INSTALLATION', dur: 40,
      cam: [
        { t0: 0.0, t1: 0.12, pos: V(0.35, 1.25, 0.15), tgt: V(1.45, 0.8, -1.5) },
        { t0: 0.12, t1: 0.3, pos: V(0.55, 1.05, -0.9), tgt: V(1.48, 0.75, -1.5) },
        { t0: 0.3, t1: 0.42, pos: V(0.8, 1.0, -1.15), tgt: V(1.48, 0.62, -1.5) },
        { t0: 0.42, t1: 0.62, pos: V(2.18, 1.42, 0.25), tgt: V(1.95, 0.8, -1.5) },
        { t0: 0.62, t1: 0.8, pos: V(2.18, 1.3, 0.1), tgt: V(1.93, 0.7, -1.55) },
        { t0: 0.8, t1: 1.0, pos: V(0.5, 1.25, 0.3), tgt: V(1.42, 0.75, -1.5) },
      ],
      cues: [
        { t: 0.5, fn: () => this._say('SCENE 4', 'RACK INSTALLATION') },
        { t: 1.0, fn: () => { this._snd(self.foley.doorSwing, rack.doorFront.position, true);
          this.tw.add({ dur: 1.3, onUpdate: (k) => { rack.doorFront.rotation.y = -easeOutCubic(k) * 1.9; } }); } },
        { t: 1.5, fn: () => { this._snd(self.foley.doorSwing, rack.doorRear.position, true);
          this.tw.add({ dur: 1.3, onUpdate: (k) => { rack.doorRear.rotation.y = Math.PI + easeOutCubic(k) * 1.9; } }); } },
        { t: 2.8, fn: () => {
          this._snd(self.foley.chassisSlide, ch.poses.bench.pos);
          this._move(ch.group, ch.poses.rack.pos, QY(ch.poses.rack.rotY), 4.4, { onDone: () => this._snd(self.foley.metalRack, ch.poses.rack.pos) });
        } },
        { t: 7.6, fn: () => this._slideUnit(rack.upsGroup, V(-0.34, 0, 0), 1.0) },
        { t: 8.9, fn: () => this._slideUnit(rack.switchGroup, V(-0.34, 0, 0), 0.9) },
        { t: 10.0, fn: () => this._slideUnit(rack.lcdGroup, V(-0.34, 0, 0), 0.9) },
        ...Array.from({ length: 9 }, (_, i) => ({ t: 11.0 + i * 0.16, fn: () => {
          if (i % 3 === 0) this._snd(self.foley.clickSoft, V(1.3, 0.8, -1.5));
          this._slideUnit(rack.blanks[i], V(-0.3, 0, 0), 0.5);
        } })),
        { t: 13.0, fn: () => this._slideUnit(rack.pduGroup, V(0.3, 0, 0), 1.2) },
        { t: 15.0, fn: () => this._powerCables() },
        { t: 19.0, fn: () => this._dacCables() },
        { t: 23.5, fn: () => { this._snd(self.foley.doorSwing, rack.doorFront.position, false);
          this.tw.add({ dur: 1.2, onUpdate: (k) => {
            rack.doorFront.rotation.y = -1.9 * (1 - easeInOut(k));
            rack.doorRear.rotation.y = Math.PI + 1.9 * (1 - easeInOut(k));
          } }); } },
        { t: 25.5, fn: () => this._say('POWER · NETWORK · STORAGE', 'CONNECTED') },
      ],
    });

    /* ---------------- SCENE 5 — workstation connection ---------------- */
    S.push({
      id: 'S5', kicker: 'DELL ULTRASHARP U3223QE', main: 'WORKSTATION CONNECTION', dur: 20,
      cam: [
        { t0: 0.0, t1: 0.25, pos: V(-0.3, 1.4, 0.2), tgt: V(-0.55, 1.0, -1.9) },
        { t0: 0.25, t1: 0.5, pos: V(-0.42, 1.3, -1.0), tgt: V(-0.55, 1.15, -1.95) },
        { t0: 0.5, t1: 1.0, pos: V(-0.5, 1.24, -1.25), tgt: V(-0.55, 1.16, -1.96) },
      ],
      cues: [
        { t: 0.5, fn: () => this._say('SCENE 5', 'WORKSTATION CONNECTION') },
        { t: 1.2, fn: () => this._dpCable() },
        { t: 4.8, fn: () => { if (this.power.canPress()) this.power.press(); } },
        { t: 7.5, fn: () => { if (this.monitor) this.monitor.powerOn(); } },
        { t: 12.0, fn: () => { this._say('SYSTEM OPERATIONAL', 'LOCAL RUNTIME AWAITING PROMPT'); bus.emit('phase', 'OPERATIONAL'); bus.emit('prefill-prompt'); } },
      ],
    });

    return S;
  }

  /* unit slides into its rack slot from a forward offset */
  _slideUnit(unit, offset, dur) {
    if (!unit) return;
    const slot = unit.userData.slotPos ?? (unit.userData.slotPos = unit.position.clone());
    unit.visible = true;
    const from = slot.clone().add(offset);
    unit.position.copy(from);
    this._move(unit, slot, null, dur, { ease: easeOutCubic, onDone: () => this._snd(this.foley.clickSoft, slot) });
  }

  _powerCables() {
    const ch = this.chassis.group, rack = this.rack;
    ch.updateMatrixWorld(true);
    const a0 = ch.localToWorld(V(0.16, 0.045, 0.332));
    const a1 = ch.localToWorld(V(0.19, 0.085, 0.332));
    const b0 = rack.pduGroup.localToWorld(V(0, -0.18, -0.02));
    const b1 = rack.pduGroup.localToWorld(V(0, -0.05, -0.02));
    [ [a0, b0], [a1, b1] ].forEach(([a, b], i) => {
      const mid1 = V(a.x + 0.10, a.y - 0.02, a.z - 0.02);
      const mid2 = V(2.28, (a.y + b.y) / 2 + 0.06, (a.z + b.z) / 2);
      const c = this._cable([a.toArray(), mid1.toArray(), mid2.toArray(), b.toArray()], 0.0045, 0x0d0d0d);
      this.tw.add({ dur: 1.3, delay: i * 1.4, onUpdate: (k) => c.progress(k),
        onDone: () => this._snd(this.foley.cableClick, b) });
    });
  }

  _dacCables() {
    const rack = this.rack, ch = this.chassis.group;
    ch.updateMatrixWorld(true);
    const server = ch.localToWorld(V(-0.168, 0.032, 0.232));
    const ports = [V(-0.05, 0.026, 0.165), V(-0.01, 0.026, 0.165)];
    ports.forEach((pl, i) => {
      const a = rack.switchGroup.localToWorld(pl.clone());
      const mid = V(2.15, 0.24 + i * 0.04, (a.z + server.z) / 2);
      const c = this._cable([a.toArray(), mid.toArray(), server.clone().add(V(0, 0.008 * i, -0.01)).toArray()], 0.0035, 0x1a1d20);
      this.tw.add({ dur: 1.4, delay: i * 1.5, onUpdate: (k) => c.progress(k),
        onDone: () => this._snd(this.foley.cableClick, server) });
    });
  }

  _dpCable() {
    const mon = this.monitor.group;
    mon.updateMatrixWorld(true);
    const a = mon.localToWorld(V(-0.11, 1.22, -0.058));
    const ch = this.chassis.group;
    ch.updateMatrixWorld(true);
    const b = ch.localToWorld(V(-0.14, 0.09, 0.325));
    const pts = [
      a.toArray(),
      V(a.x, 0.92, a.z + 0.06).toArray(),
      V(-0.13, 0.74, -1.74).toArray(),     // grommet
      V(-0.10, 0.40, -1.80).toArray(),     // under desk
      V(0.7, 0.10, -1.88).toArray(),       // along floor
      V(1.5, 0.04, -1.9).toArray(),
      V(2.0, 0.10, -1.78).toArray(),       // up behind rack
      V(b.x + 0.02, b.y - 0.05, b.z - 0.05).toArray(),
      b.toArray(),
    ];
    const c = this._cable(pts, 0.0042, 0x101010);
    this.tw.add({ dur: 3.0, onUpdate: (k) => c.progress(k), onDone: () => this._snd(this.foley.cableClick, b) });
  }

  /* ------------------------------ control ------------------------------ */

  start() {
    this.idx = 0;
    this.t = 0;
    this.playing = true;
    this._enterScene(0);
  }

  _enterScene(i) {
    const s = this.scenes[i];
    this.idx = i;
    this.t = 0;
    this.ff = false;
    bus.emit('scene', { id: s.id, index: i, caption: s.main, kicker: s.kicker, total: this.scenes.length });
    this._say(s.kicker, s.main);
    this.rig.runCinema(s.cam.map((k) => ({ ...k })), s.dur);
  }

  toggle() { this.playing = !this.playing; bus.emit('tl-state', { playing: this.playing }); }

  /**
   * Dev/verification jump: apply every cue of scenes [0, idx) instantly
   * (sounds suppressed, tweens force-completed), then enter scene `idx`
   * and optionally run only its cues up to `uptoT` seconds.
   */
  jumpTo(idx, uptoT = Infinity) {
    this.ff = true;
    const runCue = (c) => { c.fired = true; try { c.fn(); } catch (e) { console.error('cue', e); } this.tw.finishAll(); };
    for (let k = 0; k < idx; k++) {
      const s = this.scenes[k];
      for (const c of s.cues) if (!c.fired) runCue(c);
    }
    const s = this.scenes[idx];
    for (const c of s.cues) if (!c.fired && c.t <= uptoT) runCue(c);
    this.idx = idx; this.t = Math.min(uptoT, s.dur);
    this.ff = false;
    this.playing = this.t < s.dur;
    this.done = false;
    bus.emit('scene', { id: s.id, index: idx, caption: s.main, kicker: s.kicker, total: this.scenes.length });
  }

  skip() {
    if (this.done) return;
    this.ff = true;
  }

  update(dt) {
    if (this.idx < 0 || this.done) return;
    const rate = this.ff ? 26 : this.speed;
    const adv = dt * rate;
    if (this.playing) this.t += adv;
    const s = this.scenes[this.idx];

    while (this.playing) {
      const cue = s.cues.find((c) => !c.fired && c.t <= this.t);
      if (!cue) break;
      cue.fired = true;
      try { cue.fn(); } catch (e) { console.error('cue error', s.id, e); }
    }

    if (this.t >= s.dur && this.playing) {
      if (this.ff) this.ff = false;
      if (this.idx + 1 < this.scenes.length) {
        this._enterScene(this.idx + 1);
      } else {
        this.done = true;
        this.playing = false;
        bus.emit('tl-state', { playing: false, done: true });
      }
    }
  }
}
