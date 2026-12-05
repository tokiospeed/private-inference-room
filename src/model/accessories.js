// Desk accessories + workbench: mechanical keyboard, wireless mouse, desk mat,
// task lamp, speakers, bookshelf, notebook, mug, and the assembly workbench
// with an ESD mat and parts tray.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matBlackPlastic, matGraphite, matWalnut, matSilver } from '../core/textures.js';
import { DESK } from './desk.js';

export function buildAccessories(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const { cx, cz } = DESK;
  const deskSurface = DESK.h; // y of the desk surface (0.74)
  const refs = {};

  /* ---------- desk mat ---------- */
  const mat = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.004, 0.44, 2, 0.002),
    new THREE.MeshStandardMaterial({ color: 0x1b1a17, roughness: 0.95 }));
  mat.position.set(cx - 0.02, deskSurface + 0.002, cz + 0.13);
  mat.receiveShadow = true;
  g.add(mat);

  /* ---------- mechanical keyboard (87-key, wired) ---------- */
  const kb = new THREE.Group();
  const kbCase = new THREE.Mesh(new RoundedBoxGeometry(0.365, 0.026, 0.135, 2, 0.006), matGraphite(0.45));
  kbCase.position.y = 0.013;
  kbCase.castShadow = true;
  kb.add(kbCase);
  const keyGeo = new THREE.BoxGeometry(0.0175, 0.009, 0.0175);
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x26262a, roughness: 0.6 });
  const nCols = 15, nRows = 6;
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, nCols * nRows);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  let ki = 0;
  for (let r = 0; r < nRows; r++) {
    for (let c = 0; c < nCols; c++) {
      // slight sculpt: F-row and arrows pattern simplified
      const wob = (Math.random() - 0.5) * 0.0004;
      const wid = (r === 0 && (c === 6 || c === 7)) ? 0 : 1;
      if (!wid) { ki++; continue; }
      M.compose(new THREE.Vector3(
        -0.1725 + c * 0.0245 + wob,
        0.026 + 0.004,
        -0.048 + r * 0.0195
      ), Q, S);
      keys.setMatrixAt(ki++, M);
    }
  }
  keys.count = ki;
  kb.add(keys);
  // legends hint: thin light strip on top face (subtle)
  kb.position.set(cx - 0.09, deskSurface + 0.004, cz + 0.185);
  kb.rotation.y = 0.015;
  g.add(kb);
  refs.keyboard = kb;

  /* keyboard cable to the monitor hub */
  const kbCable = cable([[-0.64, deskSurface + 0.004, cz + 0.24], [-0.66, deskSurface + 0.002, cz + 0.30],
    [-0.62, deskSurface + 0.001, cz + 0.34], [-0.56, deskSurface + 0.001, cz + 0.30], [-0.55, deskSurface, cz + 0.10]], 0.0022, 0x111111);
  g.add(kbCable);

  /* ---------- wireless mouse ---------- */
  const mouse = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.032, 0.108, 4, 0.028),
    new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.5 }));
  body.scale.set(1, 0.9, 1);
  body.castShadow = true;
  mouse.add(body);
  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.008, 10), matGraphite(0.35));
  scroll.rotation.z = Math.PI / 2;
  scroll.position.set(0, 0.014, -0.03);
  mouse.add(scroll);
  mouse.position.set(cx + 0.14, deskSurface + 0.014, cz + 0.19);
  mouse.rotation.y = -0.22;
  g.add(mouse);
  refs.mouse = mouse;

  /* ---------- task lamp (left rear of desk) ---------- */
  const lamp = new THREE.Group();
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.018, 24), matGraphite(0.4));
  lampBase.position.y = 0.009;
  lamp.add(lampBase);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 10), matGraphite(0.4));
  arm1.position.set(0, 0.18, 0);
  arm1.rotation.z = 0.16;
  lamp.add(arm1);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), matGraphite(0.35));
  joint.position.set(-0.054, 0.335, 0);
  lamp.add(joint);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 10), matGraphite(0.4));
  arm2.position.set(-0.13, 0.42, 0.02);
  arm2.rotation.z = 1.15;
  arm2.rotation.x = -0.15;
  lamp.add(arm2);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.055, 20, 1, true),
    matGraphite(0.4));
  head.position.set(-0.245, 0.40, 0.05);
  head.rotation.z = -0.85;
  head.rotation.x = 0.35;
  lamp.add(head);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x221a10, emissive: 0xffd9a0, emissiveIntensity: 3.2, roughness: 0.6 });
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), bulbMat);
  bulb.position.set(0, 0.0285, 0); // seated in the head's wide end, local +Y
  head.add(bulb);
  const lampLight = new THREE.SpotLight(0xffd9a0, 9, 1.6, 1.0, 0.6, 1.8);
  lampLight.position.set(-0.245, deskSurface + 0.40, cz + 0.05);
  lampLight.target.position.set(cx + 0.05, deskSurface, cz + 0.16);
  g.add(lampLight, lampLight.target);
  lamp.position.set(cx - 0.52, deskSurface, cz + 0.02);
  lamp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(lamp);
  refs.lamp = lamp; refs.lampLight = lampLight; refs.bulbMat = bulbMat;

  /* ---------- speakers (walnut sides, black baffle) ---------- */
  const mkSpeaker = (x) => {
    const sp = new THREE.Group();
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.17, 0.115, 3, 0.008), matWalnut([0.5, 0.9]));
    box.position.y = 0.085;
    box.castShadow = true;
    sp.add(box);
    const baffle = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.164, 0.008, 2, 0.003), matBlackPlastic(0.55));
    baffle.position.set(0, 0.085, -0.060);
    sp.add(baffle);
    const tweeter = new THREE.Mesh(new THREE.CircleGeometry(0.013, 16), matGraphite(0.3));
    tweeter.position.set(0, 0.125, -0.065);
    sp.add(tweeter);
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.008, 20), matGraphite(0.4));
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(0, 0.062, -0.062);
    sp.add(woofer);
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.004, 12), new THREE.MeshStandardMaterial({ color: 0x050505 }));
    port.rotation.x = Math.PI / 2;
    port.position.set(0, 0.02, -0.063);
    sp.add(port);
    sp.position.set(x, deskSurface, cz + 0.02);
    sp.rotation.y = (x < cx ? 0.28 : -0.28) + Math.PI; // baffles face the listener
    g.add(sp);
    return sp;
  };
  mkSpeaker(cx - 0.63);
  mkSpeaker(cx + 0.42);
  refs.speakers = true;

  /* ---------- bookshelf against the back wall ---------- */
  const shelf = new THREE.Group();
  const shelfMat = matWalnut([1.4, 0.5]);
  const board = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.004), shelfMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    shelf.add(m);
    return m;
  };
  board(0.9, 0.02, 0.30, 0, 0.01, 0);
  board(0.9, 0.02, 0.30, 0, 0.40, 0);
  board(0.9, 0.02, 0.30, 0, 0.78, 0);
  board(0.02, 0.80, 0.30, -0.44, 0.40, 0);
  board(0.02, 0.80, 0.30, 0.44, 0.40, 0);
  board(0.9, 0.02, 0.30, 0, 1.14, 0);
  // books
  const bookCols = [0x5b4636, 0x3e4a42, 0x6b5a45, 0x37404d, 0x54402e, 0x4c4438, 0x2f3a35, 0x5f5142];
  let bx = -0.38;
  for (let i = 0; i < 14; i++) {
    const bw = 0.022 + Math.random() * 0.026, bh = 0.20 + Math.random() * 0.09, bd = 0.16 + Math.random() * 0.05;
    const bk = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bd, 1, 0.003),
      new THREE.MeshStandardMaterial({ color: bookCols[i % bookCols.length], roughness: 0.85 }));
    const shelfY = bx > 0.3 ? 0.41 : 0.03;
    bk.position.set(bx, shelfY + bh / 2, 0);
    bk.rotation.z = (Math.random() < 0.12 ? 0.28 : (Math.random() - 0.5) * 0.05);
    bk.castShadow = true;
    shelf.add(bk);
    bx += bw + 0.004 + (Math.random() < 0.1 ? 0.05 : 0);
    if (bx > 0.42) bx = -0.36;
  }
  // a small storage box
  const boxy = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.10, 0.22, 2, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x3a352c, roughness: 0.9 }));
  boxy.position.set(0.22, 0.83, 0);
  shelf.add(boxy);
  shelf.position.set(0.86, 0, -2.22);
  g.add(shelf);
  refs.bookshelf = shelf;

  /* ---------- notebook + pen + mug ---------- */
  const nb = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.011, 0.22, 2, 0.004),
    new THREE.MeshStandardMaterial({ color: 0x2e2a24, roughness: 0.7 }));
  nb.position.set(cx + 0.36, deskSurface + 0.006, cz + 0.14);
  nb.rotation.y = 0.4;
  nb.castShadow = true;
  g.add(nb);
  const page = new THREE.Mesh(new RoundedBoxGeometry(0.148, 0.004, 0.206, 1, 0.002),
    new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.9 }));
  page.position.set(cx + 0.365, deskSurface + 0.013, cz + 0.135);
  page.rotation.y = 0.4;
  g.add(page);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.135, 10),
    new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.35, metalness: 0.6 }));
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.5;
  pen.position.set(cx + 0.40, deskSurface + 0.018, cz + 0.10);
  g.add(pen);
  const mug = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.088, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xd6d0c2, roughness: 0.4, side: THREE.DoubleSide }));
  mug.add(cup);
  const cupBot = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20),
    new THREE.MeshStandardMaterial({ color: 0xd6d0c2, roughness: 0.5 }));
  cupBot.rotation.x = -Math.PI / 2;
  cupBot.position.y = -0.043;
  mug.add(cupBot);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.033, 20),
    new THREE.MeshStandardMaterial({ color: 0x241407, roughness: 0.25 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.028;
  mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 16, Math.PI * 1.2),
    new THREE.MeshStandardMaterial({ color: 0xd6d0c2, roughness: 0.4 }));
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.045, 0, 0);
  mug.add(handle);
  mug.position.set(cx - 0.30, deskSurface + 0.045, cz + 0.16);
  g.add(mug);

  /* ---------- assembly workbench along the left wall ---------- */
  const bench = new THREE.Group();
  const btY = 0.92;
  const bTop = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.04, 1.5, 2, 0.004), matGraphite(0.6));
  bTop.position.y = btY - 0.02;
  bTop.castShadow = true;
  bTop.receiveShadow = true;
  bench.add(bTop);
  const esd = new THREE.Mesh(new RoundedBoxGeometry(0.60, 0.006, 1.42, 2, 0.003),
    new THREE.MeshStandardMaterial({ color: 0x24333a, roughness: 0.94 }));
  esd.position.y = btY + 0.004;
  esd.receiveShadow = true;
  bench.add(esd);
  // frame legs
  const st = matGraphite(0.5);
  for (const sz of [-0.62, 0.62]) {
    for (const sx of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(new RoundedBoxGeometry(0.04, btY - 0.04, 0.04, 2, 0.005), st);
      leg.position.set(sx, (btY - 0.04) / 2, sz);
      leg.castShadow = true;
      bench.add(leg);
    }
  }
  // ESD ground cord
  bench.add(cable([[-2.16, btY, -1.1], [-2.2, 0.4, -1.12], [-2.22, 0.02, -1.15]], 0.0035, 0x2a5a46));
  bench.position.set(-1.98, 0, -0.6);
  g.add(bench);
  refs.workbench = bench;
  refs.benchTop = btY + 0.007; // ESD surface height

  return refs;
}

/* straight-ish cable from a point list (used across modules) */
export function cable(points, r = 0.003, color = 0x111111) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, 48, r, 8, false);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}
