// 18U rack cabinet: graphite frame, perforated front + rear doors (hinged),
// mounting rails with U numbering, vertical PDU, cable fingers, top exhaust
// fans. Mounted gear: APC UPS (U1-2), MikroTik (U4), 7" LCD (U11-12), blanks.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matGraphite, matBlackPlastic, perf, labelTexture } from '../core/textures.js';
import { buildUPS, buildSwitch, buildBlank, buildPDU } from './netgear.js';
import { buildLcdPanel, RackLcdUI } from './lcd7.js';
import { buildFan80 } from './components.js';

export const RACK = {
  cx: 1.48, cz: -1.5, rotY: Math.PI / 2,   // faces -x (into the room), rear service gap at +x
  W: 0.60, D: 0.98,
  baseY: 0.10, U: 18, uH: 0.04445,
  innerW: 0.45, innerD: 0.85,
};

export function slotY(u) { return RACK.baseY + (u - 1) * RACK.uH; }

export function buildRack(scene) {
  const rackUi = new RackLcdUI();
  const g = new THREE.Group();
  g.position.set(RACK.cx, 0, RACK.cz);
  g.rotation.y = RACK.rotY;
  scene.add(g);

  const frame = matGraphite(0.5);
  const dark = matBlackPlastic(0.55);
  const refs = { rackUi, fans: [], leds: [] };

  /* plinth + feet */
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(RACK.W, 0.09, RACK.D, 2, 0.006), matBlackPlastic(0.6));
  plinth.position.y = 0.045;
  plinth.castShadow = true;
  g.add(plinth);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.015, 12), dark);
    foot.position.set(sx * (RACK.W / 2 - 0.05), 0.0075, sz * (RACK.D / 2 - 0.06));
    g.add(foot);
  }

  /* corner posts + top frame */
  const postGeo = new RoundedBoxGeometry(0.05, 0.80 + 0.05, 0.05, 2, 0.004);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, frame);
    post.position.set(sx * (RACK.W / 2 - 0.025), RACK.baseY + 0.42, sz * (RACK.D / 2 - 0.025));
    post.castShadow = true;
    g.add(post);
  }
  const top = new THREE.Mesh(new RoundedBoxGeometry(RACK.W, 0.03, RACK.D, 2, 0.005), frame);
  top.position.y = RACK.baseY + 0.80 + 0.025;
  top.castShadow = true;
  g.add(top);

  /* side panels with subtle vent rows */
  const sideT = perf().clone(); sideT.needsUpdate = true; sideT.repeat.set(3, 2);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new RoundedBoxGeometry(0.006, 0.80, RACK.D - 0.02, 2, 0.002), frame);
    side.position.set(sx * (RACK.W / 2 - 0.003), RACK.baseY + 0.40, 0);
    side.castShadow = true;
    g.add(side);
  }

  /* mounting rails + U numbers */
  const uStripCv = document.createElement('canvas');
  uStripCv.width = 128; uStripCv.height = 1440;
  {
    const c = uStripCv.getContext('2d');
    c.fillStyle = '#1b1b1a'; c.fillRect(0, 0, 128, 1440);
    for (let u = 0; u < 18; u++) {
      const y = 1440 - (u + 0.5) * 80;
      c.fillStyle = '#5c5a52';
      c.font = '600 34px "SF Mono", monospace';
      c.textAlign = 'center';
      c.fillText(String(u + 1), 78, y + 12);
      c.fillStyle = '#3c3a34';
      c.fillRect(20, y - 36, 30, 3);
    }
  }
  const uTex = new THREE.CanvasTexture(uStripCv);
  uTex.colorSpace = THREE.SRGBColorSpace;
  uTex.anisotropy = 8;
  const railMat = matGraphite(0.45);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.80, 0.03, 1, 0.003), railMat);
      rail.position.set(sx * (RACK.innerW / 2 + 0.02), RACK.baseY + 0.40, sz * (RACK.innerD / 2 + 0.03));
      g.add(rail);
    }
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.80),
      new THREE.MeshBasicMaterial({ map: uTex }));
    strip.position.set(sx * (RACK.innerW / 2 + 0.008), RACK.baseY + 0.40, -RACK.innerD / 2 + 0.001);
    strip.rotation.y = sx > 0 ? -0.5 : 0.5;
    g.add(strip);
  }
  // cage nuts
  const nutGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8);
  const nutMat = matBlackPlastic(0.4);
  const nuts = new THREE.InstancedMesh(nutGeo, nutMat, 18 * 2);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
  let ni = 0;
  for (let u = 0; u < 18; u++) {
    for (const sx of [-1, 1]) {
      Q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      M.compose(new THREE.Vector3(sx * (RACK.innerW / 2 + 0.012), slotY(u + 1) + RACK.uH / 2, -RACK.innerD / 2 + 0.005), Q, S);
      nuts.setMatrixAt(ni++, M);
    }
  }
  g.add(nuts);

  /* doors: front (hinged left) + rear (hinged left, viewed from rear).
     Real frame bars + a perforated panel — the interior shows through. */
  const mkDoor = (rear) => {
    const d = new THREE.Group();
    const dw = RACK.W - 0.07, dh = 0.80;
    const doorMat = frame;
    const bar = (w, h, x, y) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.016, 2, 0.003), doorMat);
      m.position.set(x, y, 0);
      d.add(m);
    };
    bar(dw, 0.035, 0, dh / 2 - 0.017);
    bar(dw, 0.035, 0, -dh / 2 + 0.017);
    bar(0.035, dh - 0.07, -dw / 2 + 0.017, 0);
    bar(0.035, dh - 0.07, dw / 2 - 0.017, 0);
    const pt = perf().clone(); pt.needsUpdate = true; pt.repeat.set(dw / 0.05, dh / 0.05);
    const perfP = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.075, dh - 0.075),
      new THREE.MeshStandardMaterial({
        color: 0x3a3a38, alphaMap: pt, transparent: true, alphaTest: 0.4,
        side: THREE.DoubleSide, roughness: 0.36, metalness: 0.55,
      }));
    perfP.rotation.y = rear ? 0 : Math.PI;
    d.add(perfP);
    // handle
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.09, 0.024, 2, 0.006), matBlackPlastic(0.4));
    handle.position.set(dw / 2 - 0.035, 0, rear ? 0.02 : -0.02);
    d.add(handle);
    // hinge at x = -dw/2
    const hinge = new THREE.Group();
    hinge.add(d);
    d.position.set(dw / 2, 0, 0);
    hinge.position.set(rear ? RACK.W / 2 - 0.035 : -RACK.W / 2 + 0.035, RACK.baseY + 0.40, (rear ? 1 : -1) * (RACK.D / 2 - 0.012));
    if (rear) hinge.rotation.y = Math.PI;
    g.add(hinge);
    return hinge;
  };
  refs.doorFront = mkDoor(false);
  refs.doorRear = mkDoor(true);

  /* top exhaust fans, flush with the lid */
  for (const sx of [-1, 1]) {
    const f = buildFan80();
    f.group.rotation.x = -Math.PI / 2;
    f.group.position.set(sx * 0.16, RACK.baseY + 0.802, 0.1);
    g.add(f.group);
    refs.fans.push(f.blades);
  }

  /* interior service light (door-activated, like a real cabinet) */
  const interiorLight = new THREE.PointLight(0xffe2c0, 0.0, 0.85, 2);
  interiorLight.position.set(0, RACK.baseY + 0.58, -0.05);
  g.add(interiorLight);
  refs.interiorLight = interiorLight;

  /* vertical PDU (rear-right) + cable fingers (rear-left) */
  const pdu = buildPDU();
  pdu.group.position.set(RACK.innerW / 2 - 0.02, RACK.baseY + 0.42, RACK.innerD / 2 - 0.10);
  pdu.group.rotation.y = Math.PI;
  pdu.group.visible = false;
  g.add(pdu.group);
  refs.pduGroup = pdu.group;
  refs.pduLed = pdu.led;
  const fingers = new THREE.Group();
  const fingerMat = matBlackPlastic(0.5);
  for (let i = 0; i < 12; i++) {
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.012, 0.06, 1, 0.004), fingerMat);
    fin.position.set(0, i * 0.066, 0);
    fingers.add(fin);
  }
  fingers.position.set(-RACK.innerW / 2 + 0.03, RACK.baseY + 0.12, RACK.innerD / 2 - 0.10);
  g.add(fingers);

  /* mounted gear — parked hidden; the timeline slides them into their slots */
  const ups = buildUPS();
  ups.group.position.set(0, slotY(1), 0.02);
  ups.group.visible = false;
  g.add(ups.group);
  refs.upsGroup = ups.group;
  refs.upsLcd = ups.lcdText;

  const sw = buildSwitch();
  sw.group.position.set(0, slotY(4), 0.02);
  sw.group.visible = false;
  g.add(sw.group);
  refs.switchGroup = sw.group;

  const lcd = buildLcdPanel(rackUi);
  lcd.group.position.set(0, slotY(11), 0.02);
  lcd.group.visible = false;
  g.add(lcd.group);
  refs.lcdGroup = lcd.group;
  refs.lcdTex = lcd.tex;
  refs.lcdLed = lcd.ledMat;

  refs.blanks = [];
  for (const u of [3, 5, 10, 13, 14, 15, 16, 17, 18]) {
    const b = buildBlank();
    b.position.set(0, slotY(u), 0.02);
    b.visible = false;
    g.add(b);
    refs.blanks.push(b);
  }

  return refs;
}
