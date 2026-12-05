// Rack gear: MikroTik CRS317 switch, APC Smart-UPS, blanking panels,
// vertical PDU. Rack face = -z local on every unit.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { labelTexture, matBlackPlastic, matGraphite, matSilver, perf } from '../core/textures.js';

const RB = (w, h, d, r = 0.002, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);
const shadow = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

/* --------------------------------------------- MikroTik CRS317-1G-16S+RM */

export function buildSwitch() {
  const g = new THREE.Group();
  const W = 0.443, H = 0.0445, D = 0.276;
  const body = new THREE.Mesh(RB(W, H, D, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.5, metalness: 0.6 }));
  body.position.y = H / 2;
  g.add(body);
  const face = new THREE.Mesh(RB(W - 0.004, H - 0.004, 0.003, 0.001),
    new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.45, metalness: 0.5 }));
  face.position.set(0, H / 2, -D / 2 - 0.0012);
  g.add(face);
  // 16 SFP+ cages, single row
  const cageM = matSilver(0.3);
  for (let i = 0; i < 16; i++) {
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.0135, 0.0122, 0.008), cageM);
    cage.position.set(-0.198 + i * 0.0198, 0.026, -D / 2 - 0.006);
    g.add(cage);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.008, 0.004), new THREE.MeshStandardMaterial({ color: 0x050505 }));
    hole.position.set(-0.198 + i * 0.0198, 0.026, -D / 2 - 0.010);
    g.add(hole);
  }
  // 1 gigabit port + reset + power led + logo
  const rj = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.012), matBlackPlastic(0.4));
  rj.position.set(0.185, 0.014, -D / 2 - 0.004);
  g.add(rj);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.012),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['MIKROTIK', 28, 600]], { w: 512, h: 64, fg: '#b9bcc0' }), transparent: true,
    }));
  logo.position.set(0.06, 0.012, -D / 2 - 0.0032);
  logo.rotation.y = Math.PI;
  g.add(logo);
  const nameT = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.008),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['CRS317-1G-16S+RM', 22, 400]], { w: 512, h: 64, fg: '#6a6e72' }), transparent: true,
    }));
  nameT.position.set(-0.06, 0.008, -D / 2 - 0.0032);
  nameT.rotation.y = Math.PI;
  g.add(nameT);
  // power connector side
  const dc = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.012, 10), matBlackPlastic(0.4));
  dc.rotation.z = Math.PI / 2;
  dc.position.set(W / 2 + 0.004, 0.012, D / 2 - 0.04);
  g.add(dc);
  shadow(g);
  return { group: g, W, H, D };
}

/* ------------------------------------------------ APC Smart-UPS SRT 3000 */

export function buildUPS() {
  const g = new THREE.Group();
  const W = 0.443, H = 0.0889, D = 0.63;
  const body = new THREE.Mesh(RB(W, H, D, 0.004),
    new THREE.MeshStandardMaterial({ color: 0x101011, roughness: 0.5, metalness: 0.3 }));
  body.position.y = H / 2;
  g.add(body);
  // front bezel slightly angled
  const bezel = new THREE.Mesh(RB(W, H, 0.012, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.45, metalness: 0.4 }));
  bezel.position.set(0, H / 2, -D / 2 - 0.002);
  bezel.rotation.x = -0.06;
  g.add(bezel);
  // LCD status display
  const lcd = new THREE.Mesh(RB(0.115, 0.040, 0.004, 0.001),
    new THREE.MeshStandardMaterial({ color: 0x0c100e, roughness: 0.3, emissive: 0x0f1a14, emissiveIntensity: 0.4 }));
  lcd.position.set(-0.13, H / 2 + 0.012, -D / 2 - 0.010);
  lcd.rotation.x = -0.06;
  g.add(lcd);
  const lcdText = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.032),
    new THREE.MeshBasicMaterial({
      map: labelTexture([
        ['100.0 V   50 Hz', 26, 400], ['OUTPUT  ON   32%', 26, 600],
      ], { w: 512, h: 160, fg: '#bfe3c8', bg: null }), toneMapped: false, transparent: true,
    }));
  lcdText.position.set(-0.13, H / 2 + 0.012, -D / 2 - 0.0125);
  lcdText.rotation.x = -0.06;
  g.add(lcdText);
  // nav buttons
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), matGraphite(0.4));
    b.rotation.x = Math.PI / 2 - 0.06;
    b.position.set(-0.055 + i * 0.016, H / 2 + 0.012, -D / 2 - 0.011);
    g.add(b);
  }
  // vents (two recessed grille areas)
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7 });
  const vent = (x, w, h) => {
    const v = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), ventMat);
    v.position.set(x, H / 2 - 0.008, -D / 2 - 0.008);
    v.rotation.x = -0.06;
    g.add(v);
  };
  vent(0.06, 0.16, 0.03);
  vent(0.17, 0.07, 0.03);
  // brand + model text
  const brand = new THREE.Mesh(new THREE.PlaneGeometry(0.10, 0.014),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['APC · SMART-UPS', 26, 600]], { w: 512, h: 72, fg: '#8f9294' }), transparent: true,
    }));
  brand.position.set(0.09, H - 0.014, -D / 2 - 0.010);
  brand.rotation.y = Math.PI;
  g.add(brand);
  // mounting ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.038, 0.003), matBlackPlastic(0.5));
    ear.position.set(s * (W / 2 + 0.009), H / 2, -D / 2 + 0.004);
    g.add(ear);
  }
  // rear outlets block
  const outlets = new THREE.Mesh(RB(0.30, 0.055, 0.02, 0.002), matBlackPlastic(0.45));
  outlets.position.set(0, H / 2, D / 2 + 0.008);
  g.add(outlets);
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.030, 0.006), new THREE.MeshStandardMaterial({ color: 0x080808 }));
    o.position.set(-0.13 + (i % 4) * 0.036, H / 2 - 0.006 + Math.floor(i / 4) * 0.03, D / 2 + 0.019);
    g.add(o);
  }
  shadow(g);
  return { group: g, W, H, D, lcdText };
}

/* --------------------------------------------------- vented blank panel */

export function buildBlank() {
  const g = new THREE.Group();
  const W = 0.443, H = 0.0445;
  const p = new THREE.Mesh(RB(W, H, 0.012, 0.001),
    new THREE.MeshStandardMaterial({ color: 0x191918, roughness: 0.6, metalness: 0.4 }));
  p.position.y = H / 2;
  g.add(p);
  const t = perf().clone(); t.needsUpdate = true;
  t.repeat.set(6, 0.6);
  const perfM = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, H - 0.012),
    new THREE.MeshStandardMaterial({ color: 0x101010, alphaMap: t, transparent: true, alphaTest: 0.4, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  perfM.rotation.y = Math.PI;
  perfM.position.set(0, H / 2, -0.0075);
  g.add(perfM);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.018, H, 0.003), matBlackPlastic(0.5));
    ear.position.set(s * (W / 2 + 0.008), H / 2, 0.002);
    g.add(ear);
  }
  return g;
}

/* ------------------------------------------------------ vertical PDU */

export function buildPDU() {
  const g = new THREE.Group();
  const strip = new THREE.Mesh(RB(0.048, 0.78, 0.028, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, metalness: 0.4 }));
  g.add(strip);
  for (let i = 0; i < 8; i++) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.040, 0.010), new THREE.MeshStandardMaterial({ color: 0x080808 }));
    o.position.set(0, -0.32 + i * 0.09, -0.012);
    g.add(o);
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.004), matGraphite(0.4));
    pin.position.set(0.008, -0.32 + i * 0.09, -0.017);
    g.add(pin);
  }
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.005),
    new THREE.MeshBasicMaterial({ color: 0x203020 }));
  led.position.set(0, 0.36, -0.0145);
  g.add(led);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.02),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['PDU', 30, 600]], { w: 128, h: 96, fg: '#8f8f8a' }), transparent: true,
    }));
  lbl.position.set(0, 0.30, -0.0145);
  lbl.rotation.y = Math.PI;
  g.add(lbl);
  return { group: g, led };
}
