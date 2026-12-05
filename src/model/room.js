// The room: floor, three walls, ceiling with warm cove, window with soft
// daylight, rug, plant, acoustic panel. Units are metres.

import * as THREE from 'three';
import { matWalnut, matGraphite, matBlackPlastic } from '../core/textures.js';

const W = 2.4, D_BACK = -2.4, D_FRONT = 2.2, H = 2.75;

function plane(w, h, mat) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

export function buildRoom(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const refs = {};

  /* ---------- floor: polished dark oak ---------- */
  const floorMat = matWalnut([5.5, 5.5]);
  floorMat.roughness = 0.42;
  floorMat.color = new THREE.Color(0x9a8878); // tone the shared grain darker
  const floor = plane(2 * W + 0.6, D_FRONT - D_BACK + 0.6, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (D_BACK + D_FRONT) / 2);
  floor.receiveShadow = true;
  g.add(floor);
  refs.floor = floor;

  /* ---------- rug under the workstation ---------- */
  const rugCv = document.createElement('canvas'); rugCv.width = 512; rugCv.height = 384;
  const rg = rugCv.getContext('2d');
  rg.fillStyle = '#2a2620'; rg.fillRect(0, 0, 512, 384);
  rg.strokeStyle = '#4a4237'; rg.lineWidth = 6; rg.strokeRect(26, 26, 460, 332);
  rg.strokeStyle = '#3a3429'; rg.lineWidth = 2; rg.strokeRect(38, 38, 436, 308);
  for (let i = 0; i < 9000; i++) {
    rg.fillStyle = `rgba(${180 + Math.random() * 40},${170 + Math.random() * 30},${140 + Math.random() * 30},${Math.random() * 0.05})`;
    rg.fillRect(Math.random() * 512, Math.random() * 384, 1.6, 1.6);
  }
  const rugT = new THREE.CanvasTexture(rugCv); rugT.colorSpace = THREE.SRGBColorSpace; rugT.anisotropy = 8;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.0),
    new THREE.MeshStandardMaterial({ map: rugT, roughness: 0.96, metalness: 0 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.35, 0.006, -1.25);
  rug.receiveShadow = true;
  g.add(rug);

  /* ---------- walls ---------- */
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x363028, roughness: 0.94, metalness: 0 });
  const wallAccent = new THREE.MeshStandardMaterial({ color: 0x2c2823, roughness: 0.94 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x191713, roughness: 0.7 });

  const back = plane(2 * W, H, wallMat);
  back.position.set(0, H / 2, D_BACK);
  back.receiveShadow = true;
  g.add(back);

  const left = plane(D_FRONT - D_BACK, H, wallAccent);
  left.rotation.y = Math.PI / 2;
  left.position.set(-W, H / 2, (D_BACK + D_FRONT) / 2);
  g.add(left);

  const right = plane(D_FRONT - D_BACK, H, wallAccent);
  right.rotation.y = -Math.PI / 2;
  right.position.set(W, H / 2, (D_BACK + D_FRONT) / 2);
  g.add(right);

  // ceiling
  const ceil = plane(2 * W + 0.6, D_FRONT - D_BACK + 0.6,
    new THREE.MeshStandardMaterial({ color: 0x221f1b, roughness: 0.96 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, H, (D_BACK + D_FRONT) / 2);
  g.add(ceil);

  // baseboards
  const bbH = 0.11, bbT = 0.016;
  const mk = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, bbH, d), baseMat);
    m.position.set(x, bbH / 2, z);
    g.add(m);
  };
  mk(2 * W, bbT, 0, D_BACK + bbT / 2);
  mk(bbT, D_FRONT - D_BACK, -W + bbT / 2, (D_BACK + D_FRONT) / 2);
  mk(bbT, D_FRONT - D_BACK, W - bbT / 2, (D_BACK + D_FRONT) / 2);

  /* ---------- warm cove: emissive strip around the ceiling ---------- */
  const cove = new THREE.Group();
  const coveMat = new THREE.MeshStandardMaterial({
    color: 0x201a12, emissive: 0xffc98a, emissiveIntensity: 2.4, roughness: 0.6,
  });
  const strip = (w, d, x, z) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.035, d), coveMat);
    s.position.set(x, H - 0.09, z);
    cove.add(s);
    const up = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d),
      new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 0.9 }));
    up.position.set(x, H - 0.045, z);
    cove.add(up);
  };
  strip(2 * W - 0.7, 0.07, 0, D_BACK + 0.42);
  strip(0.07, D_FRONT - D_BACK - 0.9, -W + 0.42, (D_BACK + D_FRONT) / 2 + 0.05);
  strip(0.07, D_FRONT - D_BACK - 0.9, W - 0.42, (D_BACK + D_FRONT) / 2 + 0.05);
  g.add(cove);
  refs.cove = cove;
  refs.coveMat = coveMat;

  // bounce fill near coves (no shadows, cheap)
  const fillA = new THREE.PointLight(0xffd9a6, 2.6, 5.5, 2);
  fillA.position.set(0, H - 0.35, D_BACK + 0.75);
  g.add(fillA);
  const fillB = new THREE.PointLight(0xffd9a6, 1.6, 5.0, 2);
  fillB.position.set(-W + 0.75, H - 0.35, -0.1);
  g.add(fillB);
  const fillC = new THREE.PointLight(0xffd9a6, 1.2, 5.0, 2);
  fillC.position.set(W - 0.75, H - 0.35, -0.2);
  g.add(fillC);
  refs.fills = [fillA, fillB, fillC];

  /* ---------- window on the left wall ---------- */
  const win = new THREE.Group();
  const frameMat = matBlackPlastic(0.5);
  const fw = 1.5, fh = 1.25;
  const skyCv = document.createElement('canvas'); skyCv.width = 64; skyCv.height = 64;
  {
    const sg = skyCv.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#c7d4de');
    grad.addColorStop(0.55, '#aebfc9');
    grad.addColorStop(1, '#8d9aa3');
    sg.fillStyle = grad;
    sg.fillRect(0, 0, 64, 64);
  }
  const skyTex = new THREE.CanvasTexture(skyCv);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshStandardMaterial({
    map: skyTex, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.55, roughness: 1,
  });
  const sky = plane(fw - 0.1, fh - 0.1, skyMat);
  sky.position.set(0.02, 0, 0);
  win.add(sky);
  refs.skyMat = skyMat;
  // frame bars
  const bar = (w, h, d, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), frameMat);
    m.position.set(x, y, 0);
    win.add(m);
  };
  bar(fw, 0.05, 0.07, 0, fh / 2 - 0.02);
  bar(fw, 0.05, 0.07, 0, -fh / 2 + 0.02);
  bar(0.05, fh, 0.07, -fw / 2 + 0.02, 0);
  bar(0.05, fh, 0.07, fw / 2 - 0.02, 0);
  bar(0.04, fh, 0.045, 0, 0);
  bar(fw, 0.03, 0.045, 0, 0);
  // faint glass
  const glass = plane(fw, fh, new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.08, transmission: 0.0, transparent: true, opacity: 0.07,
    metalness: 0, side: THREE.DoubleSide,
  }));
  glass.position.set(0.045, 0, 0);
  glass.rotation.y = Math.PI / 2;
  win.add(glass);
  win.position.set(-W + 0.015, 1.62, -0.85);
  win.rotation.y = Math.PI / 2;
  g.add(win);
  refs.window = win;

  const sun = new THREE.DirectionalLight(0xd8e4ee, 1.35);
  sun.position.set(-3.6, 2.6, -0.4);
  sun.target.position.set(0.6, 0.4, -1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -2.5; sun.shadow.camera.right = 2.5;
  sun.shadow.camera.top = 2.5; sun.shadow.camera.bottom = -2.5;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 9;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 4;
  g.add(sun, sun.target);
  refs.sun = sun;

  /* ---------- acoustic panel on the back wall ---------- */
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x37322b, roughness: 1.0 });
  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.045), panelMat);
  ac.position.set(1.95, 1.62, D_BACK + 0.03);
  ac.castShadow = true;
  g.add(ac);
  const ac2 = ac.clone();
  ac2.position.set(0.82, 1.62, D_BACK + 0.03);
  g.add(ac2);

  /* ---------- plant, back-right corner ---------- */
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 24),
    new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.85 }));
  pot.position.y = 0.12;
  pot.castShadow = true;
  plant.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.125, 24),
    new THREE.MeshStandardMaterial({ color: 0x1c150e, roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.235;
  plant.add(soil);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3d5738, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 26; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), leafMat);
    leaf.scale.set(0.35, 2.1 + Math.random() * 1.4, 0.16);
    const a = Math.random() * Math.PI * 2;
    const r = 0.02 + Math.random() * 0.1;
    const hgt = 0.25 + Math.random() * 0.4;
    leaf.position.set(Math.cos(a) * r, hgt, Math.sin(a) * r);
    leaf.rotation.z = Math.cos(a) * (0.25 + Math.random() * 0.35);
    leaf.rotation.x = Math.sin(a) * (0.25 + Math.random() * 0.35);
    leaf.castShadow = true;
    plant.add(leaf);
  }
  plant.position.set(2.0, 0, 1.1);
  g.add(plant);
  refs.plant = plant;

  /* ---------- key light: warm ceiling spot over the desk ---------- */
  const key = new THREE.SpotLight(0xffe3c0, 120, 7, 0.72, 0.55, 1.7);
  key.position.set(-0.4, H - 0.08, -0.85);
  key.target.position.set(-0.55, 0.7, -1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = 3;
  g.add(key, key.target);
  refs.key = key;

  /* ---------- gentle hemisphere so shadows read ---------- */
  const hemi = new THREE.HemisphereLight(0x9d8b74, 0x17140f, 0.5);
  g.add(hemi);
  refs.hemi = hemi;

  return refs;
}
