// THE PRIVATE INFERENCE ROOM — wiring + main loop.

import * as THREE from 'three';
import { createEngine } from './core/engine.js';
import { CameraRig, CAM_PRESETS } from './core/cameras.js';
import { Tweens } from './core/tweens.js';
import { bus } from './core/events.js';
import { foley } from './core/audio.js';
import { buildRoom } from './model/room.js';
import { buildDesk } from './model/desk.js';
import { buildChair } from './model/chair.js';
import { buildAccessories } from './model/accessories.js';
import { ScreenUI } from './ui/screen-ui.js';
import { buildMonitor } from './model/monitor.js';
import { buildRack } from './model/rack.js';
import { buildChassis } from './model/chassis.js';
import { Timeline, DEMO_PROMPT } from './sim/timeline.js';
import { PowerSystem } from './sim/power.js';
import { Ollama } from './ai/ollama.js';
import { Telemetry } from './ai/telemetry.js';
import { Inference } from './ai/inference.js';
import { bindHUD } from './ui/hud.js';

const canvas = document.getElementById('stage');
const { renderer, scene, camera } = createEngine(canvas);

/* ------------------------------- world ------------------------------- */
const roomRefs = buildRoom(scene);
const deskRefs = buildDesk(scene);
buildChair(scene);
const acc = buildAccessories(scene);

const screenUI = new ScreenUI();
const monitorRef = buildMonitor(scene, screenUI);
monitorRef.screen.userData.pick = 'screen';

const rackRefs = buildRack(scene);
const chassis = buildChassis(scene, acc.benchTop);

/* ------------------------------ systems ------------------------------ */
const rig = new CameraRig(camera, canvas);
const tweens = new Tweens();
const ollama = new Ollama();
const telemetry = new Telemetry(ollama);
const power = new PowerSystem({ chassis, rackRefs, roomRefs, foley, rackUi: rackRefs.rackUi });
const inference = new Inference({ ollama, telemetry, screenUI, foley });
const timeline = new Timeline({
  scene, chassis, rackRefs, monitorRef, power, foley, rig, screenUI, rackUi: rackRefs.rackUi,
});
timeline.tw = tweens;

/* rack LCD data feed — real snapshot, N/A where unknown */
let lastTokS = null;
rackRefs.rackUi.get = () => ({
  ...telemetry.snapshot(),
  tokS: lastTokS,
  modelStatus: screenUI.modelStatus,
  phase: power.state === 'on' ? 'ONLINE' : power.state === 'booting' ? 'BOOT' : 'OFF',
});

/* ------------------------------- HUD -------------------------------- */
bindHUD({ foley, rig });

/* --------------------------- interactions --------------------------- */

// audio unlocks on the first gesture (autoplay policy)
let audioArmed = false;
const armAudio = () => {
  if (audioArmed) return;
  audioArmed = true;
  foley.start();
  foley.listenerObj = camera;
};
window.addEventListener('pointerdown', armAudio);
window.addEventListener('keydown', armAudio);

// picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downAt = null;

function setNdc(e) {
  ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
}

canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  rig.disarmIdle();
  lastInput = performance.now();
});

canvas.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  const quick = performance.now() - downAt.t < 600;
  downAt = null;
  if (moved > 6 || !quick) return;

  setNdc(e);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(scene.children, true);
  for (const h of hits) {
    let o = h.object;
    if (o.userData.pick === 'screen') {
      if (h.uv) screenUI.click(h.uv.x, h.uv.y);
      return;
    }
    // walk up to the named part
    let n = o;
    while (n && !n.userData.spec) n = n.parent;
    if (n && n.userData.spec) {
      bus.emit('select', { spec: n.userData.spec, obj: n });
      foley.uiTick();
      return;
    }
    if (o.isMesh) return; // clicked generic scenery
  }
});

canvas.addEventListener('dblclick', (e) => {
  setNdc(e);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(scene.children, true);
  for (const h of hits) {
    if (h.object.userData.pick === 'screen') { rig.flyTo('screen', 1.4); return; }
    let n = h.object;
    while (n && !n.userData.spec) n = n.parent;
    if (n) {
      const box = new THREE.Box3().setFromObject(n);
      const c = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3()).length();
      const dir = camera.position.clone().sub(c).normalize().multiplyScalar(Math.max(0.5, size * 1.4));
      rig.runCinema([{ t0: 0, t1: 1, pos: c.clone().add(dir), tgt: c }], 1.2);
      return;
    }
  }
});

// wheel over the monitor screen scrolls the chat
canvas.addEventListener('wheel', (e) => {
  setNdc(e);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(monitorRef.screen, false);
  if (hits.length) { screenUI.wheel(e.deltaY); e.preventDefault(); }
}, { passive: false });

// keyboard into the on-screen prompt
window.addEventListener('keydown', (e) => {
  lastInput = performance.now();
  if (screenUI.focused) screenUI.keyIn(e);
});

let lastInput = performance.now();
window.addEventListener('pointermove', () => { lastInput = performance.now(); });

/* power + inference from the HUD */
bus.on('power-toggle', () => {
  armAudio();
  if (power.canPress()) { power.press(); }
  else bus.emit('toast', 'FINISH THE INSTALLATION FIRST (SKIP AHEAD IF YOU LIKE)');
});
bus.on('inference-toggle', () => bus.emit('ui-send'));

/* runtime endpoint override + probing loop */
bus.on('runtime-base', (v) => {
  ollama.customBase = v || null;
  ollama.base = null;
  ollama.probe();
});
setInterval(() => { if (ollama.status !== 'ok') ollama.probe(); }, 6000);
ollama.probe();

bus.on('runtime', ({ status, models, model }) => {
  screenUI.runtime = status;
  screenUI.models = models;
  screenUI.model = model;
  screenUI.touch();
});
bus.on('ui-cycle-model', () => {
  const ms = ollama.models;
  if (!ms.length) { bus.emit('toast', 'NO LOCAL MODEL FOUND'); return; }
  const i = ms.findIndex((m) => m.name === ollama.model);
  const next = ms[(i + 1) % ms.length];
  ollama.model = next.name;
  screenUI.model = next.name;
  screenUI.touch();
  bus.emit('toast', 'MODEL → ' + next.name.toUpperCase());
});
bus.on('ui-focus-prompt', () => { /* keyboard capture is global when focused */ });
window.addEventListener('keydown', (e) => {
  if (screenUI.focused && screenUI.prompt) bus.emit('prompt-mirror-back', screenUI.prompt);
});

bus.on('prefill-prompt', () => {
  screenUI.prompt = DEMO_PROMPT;
  screenUI.focused = true;
  screenUI.touch();
});

/* telemetry → both screens */
bus.on('telemetry', (d) => {
  const m = screenUI.metrics;
  m.cpuPct = d.cpuPct; m.ramPct = d.ramPct;
  m.gpuUtil = d.gpuUtil; m.gpuTemp = d.gpuTemp;
  m.gpuName = d.gpuName;
  if (d.vramUsed != null) m.vramUsed = d.vramUsed;
  if (m.vramTotal == null && (d.gpuName || d.vramUsed != null)) m.vramTotal = 48; // RTX 6000 Ada class capacity
  screenUI.touch();
});

/* live tok/s for the rack LCD */
setInterval(() => { lastTokS = screenUI.modelStatus === 'GENERATING' ? screenUI.metrics.tokLive : null; }, 400);

/* ------------------------------ explode ------------------------------ */
let exploded = false;
const baseLocal = new Map();
bus.on('explode', (on) => { exploded = on; applyExplode(); });

function partObj(name) {
  if (name.startsWith('ram')) return chassis.parts.ram[+name.slice(3)];
  if (name.startsWith('nvme')) return chassis.parts.nvme[+name.slice(4)];
  if (name.startsWith('fan')) return chassis.parts.fans[+name.slice(3)];
  if (name.startsWith('psu')) return chassis.parts.psus[+name.slice(3)];
  if (name.startsWith('hdd')) return chassis.parts.drives[+name.slice(3)];
  return chassis.parts[name];
}
function applyExplode() {
  const names = ['cover', 'board', 'cpu', 'cooler', 'gpu', 'nvme0', 'nvme1',
    ...Array.from({ length: 12 }, (_, i) => 'ram' + i),
    ...Array.from({ length: 3 }, (_, i) => 'fan' + i),
    'psu0', 'psu1',
    ...Array.from({ length: 8 }, (_, i) => 'hdd' + i)];
  for (const name of names) {
    const obj = partObj(name);
    if (!obj) continue;
    const off = chassis.explodedLocal(name);
    if (!off) continue;
    if (!baseLocal.has(name)) baseLocal.set(name, obj.position.clone());
    const base = baseLocal.get(name);
    const target = exploded && obj.parent === chassis.group
      ? base.clone().add(new THREE.Vector3(...off))
      : base.clone();
    if (obj.parent !== chassis.group && exploded) continue; // not installed yet
    tweens.add({
      dur: 1.1,
      ease: (t) => 1 - Math.pow(1 - t, 3),
      onUpdate: (k) => { obj.position.lerpVectors(base, target, k); },
    });
  }
  if (exploded) foley.uiTick();
}

/* ------------------------------ main loop ---------------------------- */

telemetry.start();

// gentle opening: scene 1 begins after the first frame settles
let started = false;
let t0 = performance.now();

/* dev / verification params: ?j=sceneIndex&ct=cueTime&cam=preset&power=1&infer=1&demo=1 */
const qp = new URLSearchParams(location.search);
if (qp.get('demo')) bus.emit('demo-mode', true);

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  tweens.update(dt);
  rig.update(dt);
  if (!started && performance.now() - t0 > 900) {
    started = true;
    if (qp.get('j')) {
      timeline.jumpTo(+qp.get('j'), qp.get('ct') ? +qp.get('ct') : Infinity);
      if (qp.get('pause')) timeline.playing = false;
      if (qp.get('power')) power.press();
      if (qp.get('mon')) monitorRef.powerOn();
      if (qp.get('explode')) setTimeout(() => bus.emit('explode', true), 1200);
      if (qp.get('infer')) setTimeout(() => bus.emit('ui-send'), 2500);
    } else {
      timeline.start();
    }
    if (qp.get('cam') && CAM_PRESETS[qp.get('cam')]) {
      camera.position.copy(CAM_PRESETS[qp.get('cam')].pos);
      rig.controls.target.copy(CAM_PRESETS[qp.get('cam')].tgt);
      camera.lookAt(rig.controls.target);
    } else if (qp.get('camX')) {
      camera.position.set(+qp.get('camX'), +qp.get('camY'), +qp.get('camZ'));
      rig.controls.target.set(+qp.get('tgtX') || 0, +qp.get('tgtY') || 0.8, +qp.get('tgtZ') || -1);
      camera.lookAt(rig.controls.target);
    }
  }
  timeline.update(dt);
  power.update(dt);

  // rack interior light: standby glow, full when powered, boost with an open door
  const doorOpen = Math.abs(rackRefs.doorFront.rotation.y) > 0.2
    || Math.abs(rackRefs.doorRear.rotation.y - Math.PI) > 0.2;
  const interiorTarget = 0.35 + (power.state !== 'off' ? 0.7 : 0.0) + (doorOpen ? 0.5 : 0.0);
  rackRefs.interiorLight.intensity += (interiorTarget - rackRefs.interiorLight.intensity) * Math.min(1, dt * 3);
  rackRefs.rackUi.tick(dt);
  monitorRef.tick(dt);
  foley.update(dt);

  // idle drift in the operational phase
  if (timeline.done && performance.now() - lastInput > 45000 && !screenUI.focused) rig.armIdle();

  renderer.render(scene, camera);
}
loop();

/* diagnostics hook (used by tools/console-watch.mjs) */
window.__foley = foley;
window.__diag = () => {
  const wp = (o) => o ? o.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)) : null;
  const p = chassis.parts;
  let canvasProbe = null;
  try {
    const d = screenUI.ctx.getImageData(1024, 576, 1, 1).data;
    canvasProbe = [d[0], d[1], d[2], d[3]];
  } catch (e) { canvasProbe = 'err:' + e.message; }
  return {
    screen: {
      power: screenUI.power, bootT: +screenUI.bootT.toFixed(2),
      status: screenUI.modelStatus, msgs: screenUI.messages.length,
      runtime: screenUI.runtime, demo: screenUI.demo, pixel: canvasProbe,
    },
    rackLcd: { power: rackRefs.rackUi.power },
    monitor: { glow: +monitorRef.glow.intensity.toFixed(2) },
    parts: {
      chassis: wp(chassis.group), board: wp(p.board), gpu: wp(p.gpu),
      ram0: wp(p.ram[0]), ram6: wp(p.ram[6]), fan0: wp(p.fans[0]),
    },
  };
};

console.log('%cPRIVATE INFERENCE ROOM%c ready — press INSTALL', 'color:#c9a86c;font-weight:bold', 'color:inherit');
