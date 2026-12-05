// The workstation desk: 160 × 80 cm dark walnut top, matte black steel
// frame legs, under-desk cable tray, grommets.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matWalnut, matGraphite, matBlackPlastic, perf } from '../core/textures.js';

export const DESK = {
  w: 1.6, d: 0.8, h: 0.74, top: 0.036,
  cx: -0.55, cz: -1.85,
};

export function buildDesk(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const { w, d, h, top, cx, cz } = DESK;

  /* ---------- top ---------- */
  const topGeo = new RoundedBoxGeometry(w, top, d, 3, 0.004);
  const topMat = matWalnut([2.2, 1.1]);
  topMat.color = new THREE.Color(0x6a5c50); // deepen the walnut under warm light
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.set(cx, h - top / 2, cz);
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  g.add(topMesh);

  /* ---------- steel legs: two T-frames ---------- */
  const steel = matGraphite(0.5);
  const tube = 0.05;
  const legX = cx - w / 2 + 0.16;
  const legX2 = cx + w / 2 - 0.16;
  const footD = d - 0.14;
  for (const lx of [legX, legX2]) {
    // upright
    const up = new THREE.Mesh(new RoundedBoxGeometry(tube, h - top, tube - 0.012, 2, 0.008), steel);
    up.position.set(lx, (h - top) / 2, cz - 0.06);
    up.castShadow = true;
    g.add(up);
    // foot
    const foot = new THREE.Mesh(new RoundedBoxGeometry(tube + 0.012, tube, footD, 2, 0.008), steel);
    foot.position.set(lx, tube / 2, cz + 0.02);
    foot.castShadow = true;
    g.add(foot);
    // levelling feet
    for (const fz of [cz + 0.02 - footD / 2 + 0.05, cz + 0.02 + footD / 2 - 0.05]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 12), matBlackPlastic(0.7));
      pad.position.set(lx, 0.006, fz);
      g.add(pad);
    }
    // beam from upright to top
    const beam = new THREE.Mesh(new RoundedBoxGeometry(tube - 0.006, 0.03, d - 0.2, 2, 0.006), steel);
    beam.position.set(lx, h - top - 0.016, cz);
    beam.castShadow = true;
    g.add(beam);
  }
  // rear stretcher bar between legs
  const stretch = new THREE.Mesh(new RoundedBoxGeometry(legX2 - legX, 0.045, 0.035, 2, 0.006), steel);
  stretch.position.set(cx, 0.36, cz - 0.28);
  g.add(stretch);

  /* ---------- cable tray under the rear edge ---------- */
  const tray = new THREE.Group();
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x1b1b1a, roughness: 0.6, metalness: 0.5 });
  const trayLen = 0.9;
  const tW = 0.11, tH = 0.055;
  const wall = (lw, x) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lw, tH, 0.008), trayMat);
    m.position.set(x, 0, 0);
    tray.add(m);
  };
  wall(trayLen, 0);
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(trayLen, 0.008, tW), trayMat);
  bottom.position.set(0, -tH / 2, 0);
  tray.add(bottom);
  // perf bottom visual: thin alpha plane
  const perfT = perf().clone(); perfT.needsUpdate = true;
  perfT.repeat.set(trayLen / 0.02, tW / 0.02);
  const perfM = new THREE.Mesh(new THREE.PlaneGeometry(trayLen * 0.96, tW * 0.9),
    new THREE.MeshStandardMaterial({ color: 0x0c0c0b, alphaMap: perfT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 }));
  perfM.rotation.x = -Math.PI / 2;
  perfM.position.set(0, -tH / 2 - 0.005, 0);
  tray.add(perfM);
  tray.position.set(cx + 0.08, h - 0.13, cz + 0.22);
  g.add(tray);

  /* ---------- grommets in the top ---------- */
  const grom = (x, z) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, top + 0.002, 20, 1, true), matBlackPlastic(0.6));
    ring.position.set(x, h - top / 2, z);
    g.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(x, h - top - 0.001, z);
    g.add(hole);
  };
  grom(cx + 0.42, cz + 0.12);
  grom(cx - 0.42, cz + 0.12);

  return { group: g, top: topMesh, DESK };
}
