// Black ergonomic office chair: five-star base, casters, mesh back,
// padded seat, adjustable armrests.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matBlackPlastic, matGraphite } from '../core/textures.js';

export function buildChair(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const fabric = new THREE.MeshStandardMaterial({ color: 0x191919, roughness: 0.92, metalness: 0 });
  const meshMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.85, metalness: 0.05 });
  const pl = matBlackPlastic(0.42);
  const alu = new THREE.MeshStandardMaterial({ color: 0x6f7173, roughness: 0.35, metalness: 0.8 });

  g.position.set(-0.55, 0, -1.02);
  g.rotation.y = Math.PI + 0.12; // facing the desk, slightly turned

  /* five-star base + casters */
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.035, 0.05, 2, 0.014), pl);
    const r = 0.15;
    arm.position.set(Math.cos(a) * r, 0.055, Math.sin(a) * r);
    arm.rotation.y = -a;
    arm.rotation.z = 0.1;
    arm.castShadow = true;
    g.add(arm);
    const casterHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.05, 10), pl);
    casterHousing.position.set(Math.cos(a) * (r + 0.14), 0.045, Math.sin(a) * (r + 0.14));
    g.add(casterHousing);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14), fabric);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(Math.cos(a) * (r + 0.14), 0.026, Math.sin(a) * (r + 0.14));
    g.add(wheel);
  }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.30, 14), alu);
  column.position.y = 0.21;
  column.castShadow = true;
  g.add(column);
  const mech = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.045, 0.17, 2, 0.012), pl);
  mech.position.y = 0.375;
  g.add(mech);

  /* seat */
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.50, 0.075, 0.48, 3, 0.03), fabric);
  seat.position.set(0, 0.445, 0.01);
  seat.castShadow = true;
  g.add(seat);
  const seatShell = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.03, 0.5, 2, 0.012), pl);
  seatShell.position.set(0, 0.41, 0.01);
  g.add(seatShell);

  /* back: frame + mesh */
  const backFrame = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.52, 0.035, 2, 0.014), pl);
  backFrame.position.set(0, 0.82, -0.235);
  backFrame.rotation.x = 0.1;
  backFrame.castShadow = true;
  g.add(backFrame);
  const backMesh = new THREE.Mesh(new RoundedBoxGeometry(0.40, 0.47, 0.012, 2, 0.006), meshMat);
  backMesh.position.set(0, 0.82, -0.213);
  backMesh.rotation.x = 0.1;
  g.add(backMesh);
  const backConnector = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.30, 0.04, 2, 0.012), pl);
  backConnector.position.set(0, 0.56, -0.20);
  backConnector.rotation.x = 0.14;
  g.add(backConnector);
  const lumbar = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.05, 0.02, 2, 0.008), meshMat);
  lumbar.position.set(0, 0.63, -0.198);
  lumbar.rotation.x = 0.12;
  g.add(lumbar);

  /* armrests */
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.16, 0.045, 2, 0.01), pl);
    post.position.set(s * 0.27, 0.52, 0.02);
    g.add(post);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.025, 0.24, 2, 0.01), fabric);
    pad.position.set(s * 0.27, 0.605, 0.0);
    pad.castShadow = true;
    g.add(pad);
  }

  return { group: g };
}
