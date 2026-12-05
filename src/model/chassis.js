// Supermicro CSE-747BTQ-R2K04B — 4U chassis with the full internal build:
// H13SSL-NT motherboard, EPYC 9354P + passive cooler, 12× 64GB RDIMM,
// RTX 6000 Ada, 2× NVMe, 3× 80mm fans, 2× Titanium PSU, 8 hot-swap trays.
// Local frame: front = -z, top = +y, origin at bottom centre.
// Parts are staged on the workbench (world) and tweened into chassis-local
// install targets; after install they are attached to the chassis group.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matGraphite, matBlackPlastic, matSilver, perf, labelTexture, brushed } from '../core/textures.js';
import { buildMotherboard, buildEPYC, buildCooler, buildRDIMM, buildGPU, buildNVMe, buildHDD, buildHDDTray, buildFan80, buildPSUModule } from './components.js';
import { RACK, slotY } from './rack.js';

const RB = (w, h, d, r = 0.002, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);
const BENCH = { x: -1.98, y: 0, z: -0.6, rotY: -Math.PI / 2 }; // filled by build()

export const CHASSIS_DIM = { W: 0.437, H: 0.178, D: 0.648 };

/* chassis-local install targets */
const INSTALL = {
  board:  { pos: [-0.02, 0.0216, 0.0555] },
  cpu:    { pos: [-0.030, 0.0266, -0.0045] },
  cooler: { pos: [-0.030, 0.0302, -0.0045] },
  gpu:    { pos: [-0.159, 0.011, 0.1905], rot: [0, Math.PI / 2, 0] },
  nvme0:  { pos: [-0.110, 0.0055, 0.0755] },
  nvme1:  { pos: [-0.110, 0.0055, 0.1655] },
  psu0:   { pos: [0.1725, 0.020, 0.194], rot: [0, Math.PI, 0] },
  psu1:   { pos: [0.1725, 0.062, 0.194], rot: [0, Math.PI, 0] },
  cover:  { pos: [0, 0, 0] },
};
for (let i = 0; i < 3; i++) INSTALL['fan' + i] = { pos: [-0.12 + i * 0.12, 0.075, -0.155], rot: [-Math.PI / 2, 0, 0] };
for (let i = 0; i < 12; i++) {
  const bank = i < 6 ? 0.078 : -0.010;
  const z = -0.095 + (i % 6) * 0.014;
  INSTALL['ram' + i] = { pos: [-0.02 + bank, 0.012, -0.02 + z] };
}
for (let i = 0; i < 8; i++) {
  const col = i % 4, row = Math.floor(i / 4);
  INSTALL['hdd' + i] = { pos: [-0.153 + col * 0.102, 0.107 + row * 0.028, -0.245] };
}

/* exploded offsets (chassis-local) */
const EXPLODE = {
  cover: [0, 0.26, 0], cpu: [-0.10, 0.10, 0], cooler: [0, 0.18, 0],
  gpu: [-0.14, 0, 0], nvme0: [0.10, 0.04, 0.06], nvme1: [0.10, 0.04, 0.14],
  psu0: [0.08, 0, 0.16], psu1: [0.08, 0.05, 0.20],
  board: [0, 0.02, -0.10],
};
for (let i = 0; i < 3; i++) EXPLODE['fan' + i] = [0, 0.05 + i * 0.02, -0.14];
for (let i = 0; i < 12; i++) EXPLODE['ram' + i] = [(i < 6 ? 0.085 : -0.085), 0.095 + (i % 6) * 0.014, 0];
for (let i = 0; i < 8; i++) EXPLODE['hdd' + i] = [0, 0.012 * (Math.floor(i / 4) ? 1 : -1), -0.12 - (i % 4) * 0.02];

export function buildChassis(scene, benchTop) {
  BENCH.y = benchTop;
  const { W, H, D } = CHASSIS_DIM;
  const g = new THREE.Group();
  scene.add(g);
  const parts = {};
  const drives = [];
  const handles = [];
  const fanRefs = [];
  const psuLeds = [];

  const shell = matGraphite(0.48);
  const dark = matBlackPlastic(0.5);
  // galvanised interior, like a real 4U chassis
  const galv = new THREE.MeshStandardMaterial({ color: 0x7d8083, roughness: 0.5, metalness: 0.55 });

  /* ---------------- fixed shell ---------------- */
  const floor = new THREE.Mesh(RB(W - 0.01, 0.002, D - 0.01, 0.001), galv);
  floor.position.y = 0.001;
  g.add(floor);
  // bottom rails
  for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(RB(0.012, 0.012, D - 0.02, 0.002), galv);
    r.position.set(sx * (W / 2 - 0.014), 0.008, 0);
    g.add(r);
  }
  // rear panel
  const rear = new THREE.Mesh(RB(W - 0.01, H, 0.004, 0.001), shell);
  rear.position.set(0, H / 2, D / 2 - 0.002);
  g.add(rear);
  // PSU window (upper right of rear)
  const psuWin = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.8 }));
  psuWin.position.set(0.095, 0.062, D / 2 + 0.0005);
  g.add(psuWin);
  // expansion slot covers (11) lower rear
  for (let i = 0; i < 11; i++) {
    const cov = new THREE.Mesh(RB(0.0186, 0.108, 0.002, 0.001), matSilver(0.4));
    cov.position.set(-0.13 + i * 0.0206, 0.062, D / 2 + 0.0006);
    g.add(cov);
  }
  // IO cutout (left rear)
  const ioCut = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.8 }));
  ioCut.position.set(-0.185, 0.04, D / 2 + 0.0005);
  g.add(ioCut);
  // board standoffs
  for (const sx of [-0.16, 0.11]) for (const sz of [-0.17, 0.12]) {
    const so = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.012, 8), matSilver(0.35));
    so.position.set(sx, 0.016, sz);
    g.add(so);
  }

  /* ---------------- drive cage (front top) ---------------- */
  const cage = new THREE.Group();
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const tray = buildHDDTray();
      tray.group.position.set(-0.153 + col * 0.102, 0.107 + row * 0.028, -0.245);
      tray.handle.rotation.y = 0.9; // open
      cage.add(tray.group);
      drives.push(null);
      handles.push(tray.handle);
    }
  }
  // cage divider walls
  for (const sx of [-0.204, -0.102, 0, 0.102, 0.204]) {
    const wall = new THREE.Mesh(RB(0.003, 0.058, 0.15, 0.001), galv);
    wall.position.set(sx, 0.135, -0.245);
    cage.add(wall);
  }
  for (const ry of [0.093, 0.121, 0.149]) {
    const wall = new THREE.Mesh(RB(W - 0.02, 0.003, 0.15, 0.001), galv);
    wall.position.set(0, ry, -0.245);
    cage.add(wall);
  }
  g.add(cage);

  // lower front intake vent
  const pt = perf().clone(); pt.needsUpdate = true; pt.repeat.set(10, 2);
  const intake = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x151514, alphaMap: pt, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.4 }));
  intake.position.set(0, 0.045, -D / 2 - 0.0005);
  g.add(intake);

  /* ---------------- front bezel door ---------------- */
  const door = new THREE.Group();
  const doorPlate = new THREE.Mesh(RB(W - 0.012, H - 0.012, 0.004, 0.0015), matGraphite(0.42));
  door.add(doorPlate);
  const smLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.02),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['SUPERMICRO', 30, 600]], { w: 512, h: 72, fg: '#b9bbbd' }), transparent: true,
    }));
  smLogo.position.set(-0.06, H / 2 - 0.03, -0.0026);
  smLogo.rotation.y = Math.PI;
  door.add(smLogo);
  const model = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.012),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['CSE-747BTQ-R2K04B', 22, 400]], { w: 512, h: 64, fg: '#77797b' }), transparent: true,
    }));
  model.position.set(-0.05, H / 2 - 0.052, -0.0026);
  model.rotation.y = Math.PI;
  door.add(model);
  const latch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12), matSilver(0.3));
  latch.rotation.x = Math.PI / 2;
  latch.position.set(W / 2 - 0.03, 0, -0.004);
  door.add(latch);
  const doorHinge = new THREE.Group();
  doorHinge.add(door);
  door.position.set((W - 0.012) / 2, 0, 0);
  doorHinge.position.set(-W / 2 + 0.006, H / 2, -D / 2 - 0.004);
  g.add(doorHinge);

  /* ---------------- feet ---------------- */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.006, 10), dark);
    f.position.set(sx * (W / 2 - 0.04), 0.003, sz * (D / 2 - 0.04));
    g.add(f);
  }

  /* ---------------- movable: cover ---------------- */
  const cover = new THREE.Group();
  const covTop = new THREE.Mesh(RB(W, 0.002, D - 0.004, 0.001), shell);
  covTop.position.set(0, H - 0.001, 0);
  cover.add(covTop);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(RB(0.002, H - 0.004, D - 0.004, 0.001), shell);
    side.position.set(sx * (W / 2 - 0.001), H / 2, 0);
    cover.add(side);
  }
  // rear part of cover with PSU cutout suggestion
  const covRear = new THREE.Mesh(RB(W, H, 0.002, 0.001), shell);
  covRear.position.set(0, H / 2, D / 2 - 0.001);
  cover.add(covRear);
  // side vents
  const cvt = perf().clone(); cvt.needsUpdate = true; cvt.repeat.set(8, 1.2);
  for (const sx of [-1, 1]) {
    const vent = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x101010, alphaMap: cvt, transparent: true, alphaTest: 0.4, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
    vent.rotation.y = sx * Math.PI / 2;
    vent.position.set(sx * (W / 2 + 0.0008), 0.05, -0.10);
    cover.add(vent);
  }
  g.add(cover);
  parts.cover = cover;

  /* ---------------- movable components ---------------- */
  const mb = buildMotherboard();
  mb.group.position.set(...INSTALL.board.pos);
  scene.add(mb.group);
  parts.board = mb.group;

  const cpu = buildEPYC();
  cpu.position.set(-1.98, benchTop + 0.004, -1.26);
  cpu.rotation.y = -Math.PI / 2;
  scene.add(cpu);
  parts.cpu = cpu;

  const cooler = buildCooler();
  cooler.position.set(-1.98, benchTop + 0.0, -1.36);
  cooler.rotation.y = -Math.PI / 2;
  scene.add(cooler);
  parts.cooler = cooler;

  parts.ram = [];
  for (let i = 0; i < 12; i++) {
    const r = buildRDIMM();
    const row = i < 6 ? 0 : 1;
    r.position.set(-2.115 + (i % 6) * 0.026, benchTop + 0.002, -0.94 + row * 0.05);
    r.rotation.y = -Math.PI / 2;
    scene.add(r);
    parts.ram.push(r);
  }

  const gpu = buildGPU();
  gpu.group.position.set(-1.86, benchTop + 0.001, -1.26);
  gpu.group.rotation.y = -Math.PI / 2;
  scene.add(gpu.group);
  parts.gpu = gpu.group;
  parts.gpuBlades = gpu.blades;

  parts.nvme = [];
  for (let i = 0; i < 2; i++) {
    const n = buildNVMe();
    n.position.set(-1.80, benchTop + 0.002, -1.33 + i * 0.03);
    n.rotation.y = -Math.PI / 2;
    scene.add(n);
    parts.nvme.push(n);
  }

  parts.fans = [];
  for (let i = 0; i < 3; i++) {
    const f = buildFan80();
    f.group.position.set(-1.90 + i * 0.085, benchTop, -0.70);
    f.group.rotation.y = -Math.PI / 2;
    scene.add(f.group);
    parts.fans.push(f.group);
    fanRefs.push(f.blades);
  }

  parts.psus = [];
  for (let i = 0; i < 2; i++) {
    const p = buildPSUModule();
    p.group.position.set(-1.86, benchTop, -0.55 + i * 0.05);
    p.group.rotation.y = -Math.PI / 2;
    scene.add(p.group);
    parts.psus.push(p.group);
    psuLeds.push(p.led);
  }

  parts.drives = [];
  for (let i = 0; i < 8; i++) {
    const h = buildHDD();
    const stackRow = i % 4, stackCol = Math.floor(i / 4);
    h.position.set(-1.86 + stackCol * 0.17, benchTop + stackRow * 0.0285, -0.30);
    h.rotation.y = -Math.PI / 2;
    scene.add(h);
    parts.drives.push(h);
  }

  /* ---------------- poses ---------------- */
  const poses = {
    pallet: { pos: new THREE.Vector3(-1.05, 0.086, -0.30), rotY: -Math.PI / 2 },
    bench:  { pos: new THREE.Vector3(BENCH.x, benchTop, BENCH.z), rotY: -Math.PI / 2 },
    rack:   { pos: new THREE.Vector3(RACK.cx, slotY(6), RACK.cz), rotY: Math.PI / 2 },
  };
  g.position.copy(poses.pallet.pos);
  g.rotation.y = poses.pallet.rotY;

  /* world-space install targets — baked lazily at the current chassis pose
     (the chassis starts on the pallet; the timeline re-bakes once it lands
     on the bench, so every install tween aims at the true resting spot) */
  const installWorld = {};
  const bakeInstallWorld = () => {
    g.updateMatrixWorld(true);
    const qc = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, g.rotation.y, 0));
    for (const [name, t] of Object.entries(INSTALL)) {
      const p = new THREE.Vector3(...t.pos).applyMatrix4(g.matrixWorld);
      const q = (t.rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...t.rot)) : new THREE.Quaternion()).premultiply(qc);
      installWorld[name] = { pos: p, quat: q };
    }
  };
  bakeInstallWorld();
  const stagePose = {};
  const grab = (name, obj) => {
    obj.updateMatrixWorld(true);
    stagePose[name] = { pos: obj.getWorldPosition(new THREE.Vector3()), quat: obj.getWorldQuaternion(new THREE.Quaternion()) };
  };
  grab('cpu', cpu); grab('cooler', cooler); grab('gpu', gpu.group);
  parts.ram.forEach((r, i) => grab('ram' + i, r));
  parts.nvme.forEach((n, i) => grab('nvme' + i, n));
  parts.fans.forEach((f, i) => grab('fan' + i, f));
  parts.psus.forEach((p, i) => grab('psu' + i, p));
  parts.drives.forEach((h, i) => grab('hdd' + i, h));

  /* pick metadata */
  const meta = (obj, spec) => { obj.userData.spec = spec; obj.traverse((o) => { o.userData.spec = spec; }); };
  meta(g, 'chassis'); meta(parts.cover, 'chassis'); meta(mb.group, 'motherboard');
  meta(cpu, 'cpu'); meta(cooler, 'cooler'); meta(gpu.group, 'gpu');
  parts.ram.forEach((r) => meta(r, 'ram'));
  parts.nvme.forEach((n) => meta(n, 'nvme'));
  parts.psus.forEach((p) => meta(p, 'psu'));
  parts.drives.forEach((h) => meta(h, 'hdd'));
  meta(door, 'chassis');

  const api = {
    group: g, parts, poses, installWorld, stagePose, handles, fanRefs, psuLeds, doorHinge, mb,
    bakeInstallWorld,
    installTarget(name) { return installWorld[name]; },
    /** attach an installed part to the chassis (preserves world transform) */
    attach(name) {
      const obj = name.startsWith('ram') ? parts.ram[+name.slice(3)]
        : name.startsWith('nvme') ? parts.nvme[+name.slice(4)]
        : name.startsWith('fan') ? parts.fans[+name.slice(3)]
        : name.startsWith('psu') ? parts.psus[+name.slice(3)]
        : name.startsWith('hdd') ? parts.drives[+name.slice(3)]
        : parts[name];
      g.attach(obj);
      return obj;
    },
    explodedLocal(name) { return EXPLODE[name]; },
  };
  return api;
}
