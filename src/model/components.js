// Hardware factories — real parts with real proportions. All sizes in metres.
// Every builder returns a THREE.Group with children referenced for animation.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pcb, labelTexture, matBlackPlastic, matGraphite, matSilver, brushed } from '../core/textures.js';

const RB = (w, h, d, r = 0.002, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);
const shadow = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

/* ------------------------------------------------------- motherboard */

export function buildMotherboard() {
  const g = new THREE.Group();
  const w = 0.305, d = 0.330, t = 0.0016;
  const board = new THREE.Mesh(RB(w, t, d, 0.001),
    new THREE.MeshStandardMaterial({ map: pcb(1024, 1100), roughness: 0.62, metalness: 0.12 }));
  board.rotation.x = 0; // board lies in x/z plane, +y up
  board.position.y = 0;
  g.add(board);

  const mt = matBlackPlastic(0.5);
  const metal = matSilver(0.4);

  // SP5 socket
  const socket = new THREE.Mesh(RB(0.080, 0.006, 0.080, 0.001), mt);
  socket.position.set(-0.010, 0.004, -0.060);
  g.add(socket);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.05), metal);
  lever.position.set(-0.056, 0.007, -0.060);
  g.add(lever);

  // 12 DIMM slots: two banks of six, running along x
  const slotGeo = RB(0.140, 0.008, 0.0045, 0.0008);
  const slotMat = matGraphite(0.45);
  const dimms = [];
  for (let i = 0; i < 6; i++) {
    const z = -0.095 + i * 0.014;
    const s1 = new THREE.Mesh(slotGeo, slotMat);
    s1.position.set(0.078, 0.005, z);
    g.add(s1);
    const s2 = new THREE.Mesh(slotGeo, slotMat);
    s2.position.set(-0.010, 0.005, z);
    g.add(s2);
    dimms.push({ x1: 0.078, x2: -0.010, z });
  }

  // PCIe slots along the rear edge (7)
  const pcieGeo = RB(0.0055, 0.011, 0.095, 0.0008);
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(pcieGeo, i === 1 ? matGraphite(0.4) : slotMat);
    p.position.set(-0.125 + i * 0.036, 0.006, 0.135);
    g.add(p);
  }

  // VRM heatsinks
  const vrmFin = (x, z) => {
    const v = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.016, 0.028), matSilver(0.35));
      f.position.set(i * 0.0055 - 0.036, 0.012, 0);
      v.add(f);
    }
    v.position.set(x, 0.006, z);
    g.add(v);
  };
  vrmFin(-0.048, -0.098);
  vrmFin(-0.048, 0.036);

  // chipset heatsink
  const chip = new THREE.Mesh(RB(0.052, 0.010, 0.052, 0.002), matGraphite(0.35));
  chip.position.set(0.105, 0.007, -0.128);
  g.add(chip);

  // IO shroud + rear ports block on the board's rear edge (+z local)
  const io = new THREE.Mesh(RB(0.020, 0.030, 0.16, 0.002), matGraphite(0.4));
  io.position.set(-0.148, 0.016, 0.155);
  g.add(io);
  // RJ45 ×3 + IPMI + USB block on the rear edge
  const rj = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), matBlackPlastic(0.4));
  rj.position.set(-0.148, 0.008, 0.100); g.add(rj);
  const rj2 = rj.clone(); rj2.position.z = 0.118; g.add(rj2);
  const rj3 = rj.clone(); rj3.position.z = 0.082; g.add(rj3);
  const usb = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.030), matBlackPlastic(0.4));
  usb.position.set(-0.148, 0.006, 0.045); g.add(usb);

  // M.2 slots (two, left side — clear of the GPU slot)
  const m2a = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.004, 0.082), matGraphite(0.4));
  m2a.position.set(-0.090, 0.004, 0.02);
  g.add(m2a);
  const m2b = m2a.clone(); m2b.position.z = 0.11; g.add(m2b);

  // EPS 12V + 24-pin
  const eps = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.05), matBlackPlastic(0.4));
  eps.position.set(-0.09, 0.006, -0.128);
  g.add(eps);
  const atx = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.024), matBlackPlastic(0.4));
  atx.position.set(0.06, 0.006, -0.128);
  g.add(atx);

  shadow(g);
  return { group: g, socket: new THREE.Vector3(-0.010, 0.004, -0.060), dimms, w, d };
}

/* ------------------------------------------------------------- CPU */

export function buildEPYC() {
  const g = new THREE.Group();
  const sub = new THREE.Mesh(RB(0.075, 0.0025, 0.075, 0.0008),
    new THREE.MeshStandardMaterial({ color: 0x1d4a2c, roughness: 0.6 }));
  g.add(sub);
  const lid = new THREE.Mesh(RB(0.062, 0.0032, 0.058, 0.0008),
    new THREE.MeshStandardMaterial({ color: 0xb9b3a2, roughness: 0.32, metalness: 0.85 }));
  lid.position.y = 0.0028;
  g.add(lid);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.050, 0.020),
    new THREE.MeshBasicMaterial({
      map: labelTexture([
        ['AMD EPYC', 30, 600], ['9354P · SP5', 20, 400],
      ], { w: 512, h: 192, fg: '#3a3630' }), transparent: true,
    }));
  lbl.rotation.x = -Math.PI / 2;
  lbl.position.y = 0.0046;
  g.add(lbl);
  shadow(g);
  return g;
}

/* ---------------------------------------------------- CPU cooler */

export function buildCooler() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.006, 0.078),
    new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.3, metalness: 0.9 }));
  base.position.y = 0.003;
  g.add(base);
  const finMat = matSilver(0.3);
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.052, 0.076), finMat);
    f.position.set(-0.062 + i * 0.00495, 0.032, 0);
    g.add(f);
  }
  for (const sx of [-0.030, 0.030]) {
    for (const sz of [-0.030, 0.030]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.075, 10), matGraphite(0.35));
      post.position.set(sx, 0.040, sz);
      g.add(post);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 10), matGraphite(0.3));
      cap.position.set(sx, 0.076, sz);
      g.add(cap);
    }
  }
  shadow(g);
  return g;
}

/* ----------------------------------------------------- ECC RDIMM */

export function buildRDIMM() {
  const g = new THREE.Group();
  const pcbM = new THREE.MeshStandardMaterial({ color: 0x14522f, roughness: 0.55 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1335, 0.003, 0.0305), pcbM);
  g.add(bar);
  const chipM = matBlackPlastic(0.38);
  for (let i = 0; i < 10; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.0022, 0.0135), chipM);
    c.position.set(-0.058 + i * 0.0129, 0.0026, -0.006);
    g.add(c);
    const c2 = c.clone(); c2.position.z = 0.008;
    g.add(c2);
  }
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.012),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['MICRON 64GB DDR5-4800 RDIMM', 26, 500]], { w: 1024, h: 128, fg: '#e8e4da', bg: '#2e2c28' }),
      toneMapped: false,
    }));
  lbl.rotation.x = -Math.PI / 2;
  lbl.position.set(0.01, 0.0022, 0.008);
  g.add(lbl);
  shadow(g);
  return g;
}

/* ------------------------------------------------- RTX 6000 Ada */

export function buildGPU() {
  const g = new THREE.Group();
  const L = 0.267, H = 0.111, T = 0.040; // 2-slot dual
  const shroud = new THREE.Mesh(RB(L, H, T, 0.003), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.42, metalness: 0.35 }));
  shroud.position.set(0, H / 2, 0);
  g.add(shroud);

  // fan opening + blades (front face = -z; card is inserted with fan facing front)
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.004, 10, 28), matBlackPlastic(0.5));
  fanRing.position.set(-L / 2 + 0.058, H / 2, -T / 2 - 0.001);
  g.add(fanRing);
  const blades = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.011, 0.0015), matBlackPlastic(0.45));
    const a = (i / 9) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
    b.rotation.z = a + 0.6;
    b.rotation.y = Math.PI / 2;
    blades.add(b);
  }
  blades.position.set(-L / 2 + 0.058, H / 2, -T / 2 - 0.004);
  g.add(blades);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.004, 14).rotateX(Math.PI / 2), matGraphite(0.4));
  hub.position.copy(blades.position);
  g.add(hub);

  // fin vents along the side + top rear
  const finM = matGraphite(0.4);
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.001, 0.030), finM);
    f.position.set(L / 2 - 0.10 + i * 0.014, H + 0.0004, 0.008);
    g.add(f);
  }

  // wordmark
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.016),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['RTX 6000', 34, 600]], { w: 512, h: 96, fg: '#c8c8c8' }), transparent: true,
    }));
  mark.rotation.y = -Math.PI / 2;
  mark.position.set(L / 2 - 0.06, H / 2 + 0.02, -T / 2 - 0.001);
  g.add(mark);
  const markTop = mark.clone();
  markTop.rotation.y = 0;
  markTop.rotation.x = Math.PI / 2;
  markTop.position.set(0.02, H + 0.0004, -0.012);
  markTop.scale.set(0.8, 0.8, 0.8);
  g.add(markTop);

  // PCIe gold fingers + PCB edge
  const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.005, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xc9a94f, roughness: 0.3, metalness: 0.9 }));
  fingers.position.set(0.0, 0.002, 0.014);
  g.add(fingers);

  // rear IO bracket (silver, 4× DP)
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.111, 0.0012), matSilver(0.3));
  bracket.position.set(-L / 2 - 0.008, H / 2, T / 2 + 0.0006);
  g.add(bracket);
  for (let i = 0; i < 4; i++) {
    const dp = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.004), matBlackPlastic(0.4));
    dp.position.set(-L / 2 - 0.006, 0.036 + i * 0.017, T / 2 - 0.012);
    g.add(dp);
  }
  // 16-pin power nub on the top rear
  const pwr = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.010), matBlackPlastic(0.4));
  pwr.position.set(-L / 2 + 0.03, H + 0.005, 0.010);
  g.add(pwr);

  shadow(g);
  return { group: g, blades, L, H, T };
}

/* ------------------------------------------------------ NVMe SSD */

export function buildNVMe() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0024, 0.080),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4 }));
  g.add(body);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.062),
    new THREE.MeshBasicMaterial({
      map: labelTexture([
        ['SAMSUNG', 30, 600], ['990 PRO 2TB', 22, 400],
      ], { w: 256, h: 768, fg: '#dcd8ce', bg: '#181818' }), toneMapped: false,
    }));
  lbl.rotation.x = -Math.PI / 2;
  lbl.position.y = 0.0013;
  g.add(lbl);
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.002, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xc9a94f, roughness: 0.3, metalness: 0.9 }));
  notch.position.set(0, 0.0006, -0.036);
  g.add(notch);
  return g;
}

/* ---------------------------------------------------- 3.5" HDD */

export function buildHDD() {
  const g = new THREE.Group();
  const W = 0.1016, H = 0.0261, D = 0.147;
  const body = new THREE.Mesh(RB(W, H, D, 0.0015),
    new THREE.MeshStandardMaterial({ color: 0x8f9193, roughness: 0.35, metalness: 0.85 }));
  body.position.y = H / 2;
  g.add(body);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.86, H * 0.62),
    new THREE.MeshBasicMaterial({
      map: labelTexture([
        ['Seagate Exos X24', 30, 600],
        ['24TB · 7200 RPM · SATA 6Gb/s', 17, 400],
      ], { w: 1024, h: 384, fg: '#20242a', bg: '#e8e6df' }), toneMapped: false,
    }));
  lbl.rotation.x = -Math.PI / 2;
  lbl.position.set(0, H + 0.0002, 0.004);
  g.add(lbl);
  // SATA + power edge connectors at the back
  const sata = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.006, 0.012), matBlackPlastic(0.4));
  sata.position.set(-0.02, H / 2, D / 2 - 0.006);
  g.add(sata);
  const sata2 = sata.clone(); sata2.position.x = 0.02;
  g.add(sata2);
  return g;
}

/* ------------------------------------------------- HDD tray (hot-swap) */

export function buildHDDTray() {
  const g = new THREE.Group();
  const frameM = matGraphite(0.5);
  // side rails
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(RB(0.006, 0.0262, 0.150, 0.001), frameM);
    rail.position.set(s * 0.052, 0.013, 0);
    g.add(rail);
  }
  // front face plate
  const face = new THREE.Mesh(RB(0.105, 0.0259, 0.004, 0.001), frameM);
  face.position.set(0, 0.013, -0.078);
  g.add(face);
  // handle: horizontal bar with two pivot buttons
  const handle = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0035, 8, 18, Math.PI), matSilver(0.3));
  bar.rotation.z = Math.PI / 2;
  bar.rotation.y = Math.PI / 2;
  handle.add(bar);
  for (const s of [-1, 1]) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 12), matBlackPlastic(0.4));
    btn.rotation.z = Math.PI / 2;
    btn.position.set(0, s * 0.011, -0.004);
    handle.add(btn);
  }
  handle.position.set(0, 0.013, -0.081);
  g.add(handle);
  // LED
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.002),
    new THREE.MeshBasicMaterial({ color: 0x203020 }));
  led.position.set(0.038, 0.020, -0.0801);
  g.add(led);
  // drive screws
  for (const s of [-1, 1]) {
    for (const zz of [0.03, 0.06]) {
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.001, 8), matSilver(0.3));
      sc.position.set(s * 0.052, 0.0132, zz);
      g.add(sc);
    }
  }
  return { group: g, handle, led };
}

/* ---------------------------------------------------- 80mm fan */

export function buildFan80() {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(RB(0.08, 0.025, 0.08, 0.002), matBlackPlastic(0.5));
  frame.position.y = 0.0125;
  g.add(frame);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0345, 0.0035, 8, 24), matBlackPlastic(0.45));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.0125;
  g.add(ring);
  const blades = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0016, 0.011), matGraphite(0.42));
    const a = (i / 7) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.019, 0, Math.sin(a) * 0.019);
    b.rotation.y = -a + 0.7;
    blades.add(b);
  }
  blades.position.y = 0.0125;
  g.add(blades);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 14), matGraphite(0.4));
  hub.position.y = 0.0125;
  g.add(hub);
  // corner bosses
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 8), matGraphite(0.4));
    b.position.set(sx * 0.033, 0.0015, sz * 0.033);
    g.add(b);
  }
  return { group: g, blades };
}

/* ------------------------------------------- hot-swap PSU module */

export function buildPSUModule() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(RB(0.075, 0.040, 0.260, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x9b9da0, roughness: 0.4, metalness: 0.8 }));
  body.position.y = 0.02;
  g.add(body);
  // fan grille on the face
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.002, 16), matGraphite(0.4));
  grille.rotation.x = Math.PI / 2;
  grille.position.set(0, 0.02, -0.1305);
  g.add(grille);
  // handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 16, Math.PI), matGraphite(0.4));
  handle.rotation.z = Math.PI;
  handle.position.set(0, 0.030, -0.128);
  g.add(handle);
  // label
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.012),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['TITANIUM 1000W', 24, 500]], { w: 512, h: 96, fg: '#33363a', bg: '#d6d4cd' }),
      toneMapped: false,
    }));
  lbl.position.set(0, 0.008, -0.1308);
  lbl.rotation.y = Math.PI;
  g.add(lbl);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.005, 0.003),
    new THREE.MeshBasicMaterial({ color: 0x203020 }));
  led.position.set(0.026, 0.034, -0.1308);
  led.rotation.y = Math.PI;
  g.add(led);
  return { group: g, led };
}
