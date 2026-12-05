// Dell UltraSharp U3223QE — 31.5" 4K. Thin bezel, platinum silver stand,
// matte panel, physical power button, rear connectivity.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matSilver, matBlackPlastic, matGraphite, labelTexture } from '../core/textures.js';
import { bus } from '../core/events.js';

export function buildMonitor(scene, screenUI) {
  const g = new THREE.Group();
  scene.add(g);
  const deskY = 0.74;
  const cz = -1.975;

  const cabW = 0.712, cabH = 0.418, cabD = 0.052;
  const scrW = 0.6998, scrH = 0.3924;

  const silver = matSilver(0.32);
  const dark = matGraphite(0.5);

  /* stand — column sits behind the panel body, base under it */
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.016, 0.20, 3, 0.006), silver);
  base.position.set(0, deskY + 0.008, 0.01);
  base.castShadow = true;
  g.add(base);
  const column = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.37, 0.045, 2, 0.008), silver);
  column.position.set(0, deskY + 0.19, -0.006);
  column.castShadow = true;
  g.add(column);
  const vesa = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.16, 0.02, 2, 0.004), dark);
  vesa.position.set(0, deskY + 0.38, -0.028);
  g.add(vesa);

  /* cabinet — the screen faces +z (the room) */
  const cabinet = new THREE.Mesh(new RoundedBoxGeometry(cabW, cabH, cabD, 3, 0.005), silver);
  cabinet.position.set(0, deskY + 0.42, 0.0);
  cabinet.castShadow = true;
  g.add(cabinet);
  // dark bezel inset face
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(cabW - 0.006, cabH - 0.006, 0.004, 2, 0.002),
    matBlackPlastic(0.35));
  bezel.position.set(0, deskY + 0.42, cabD / 2 + 0.0018);
  g.add(bezel);
  // the screen itself
  const screenTex = new THREE.CanvasTexture(screenUI.canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(scrW, scrH),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.set(0, deskY + 0.42, cabD / 2 + 0.0042);
  g.add(screen);

  // bottom silver trim with wordmark
  const trim = new THREE.Mesh(new RoundedBoxGeometry(cabW - 0.01, 0.012, 0.004, 2, 0.0015), silver);
  trim.position.set(0, deskY + 0.42 - cabH / 2 + 0.013, cabD / 2 + 0.003);
  g.add(trim);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.0062),
    new THREE.MeshBasicMaterial({
      map: labelTexture([['DELL', 30, 600]], { w: 256, h: 48, fg: '#7c7e80', bg: null }),
      transparent: true, toneMapped: false,
    }));
  logo.position.set(0, deskY + 0.42 - cabH / 2 + 0.0135, cabD / 2 + 0.0055);
  g.add(logo);

  /* power button + LED (bottom right) */
  const pwr = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12), matGraphite(0.4));
  pwr.rotation.x = Math.PI / 2;
  pwr.position.set(cabW / 2 - 0.03, deskY + 0.42 - cabH / 2 + 0.0135, cabD / 2 + 0.004);
  g.add(pwr);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3a3a34, toneMapped: false });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.004), ledMat);
  led.position.set(cabW / 2 - 0.03, deskY + 0.42 - cabH / 2 + 0.0135, cabD / 2 + 0.0065);
  g.add(led);

  /* rear connectivity blister + ports (−z side) */
  const blister = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.24, 0.035, 3, 0.01), dark);
  blister.position.set(0, deskY + 0.42, -cabD / 2 - 0.014);
  g.add(blister);
  const portM = matBlackPlastic(0.5);
  const port = (w, h, x, y) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), portM);
    p.position.set(x, deskY + 0.42 + y, -cabD / 2 - 0.032);
    g.add(p);
  };
  port(0.026, 0.009, -0.11, 0.06);   // DP in
  port(0.026, 0.009, -0.07, 0.06);   // HDMI
  port(0.018, 0.007, -0.02, 0.06);   // USB-C
  port(0.014, 0.013, 0.04, 0.06);    // RJ45
  port(0.015, 0.006, 0.10, 0.06);    // USB-A up
  port(0.015, 0.006, -0.10, -0.02);  // USB-A down
  port(0.015, 0.006, -0.06, -0.02);
  // wireless-mouse receiver in a rear USB-A port
  const dongle = new THREE.Mesh(new RoundedBoxGeometry(0.008, 0.006, 0.014, 1, 0.002), matBlackPlastic(0.4));
  dongle.position.set(0.10, deskY + 0.42 + 0.06, -cabD / 2 - 0.040);
  g.add(dongle);
  // power inlet
  const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.008), portM);
  inlet.position.set(0.0, deskY + 0.42 - 0.06, -cabD / 2 - 0.032);
  g.add(inlet);

  /* screen glow that lights the desk (colour follows content) */
  const glow = new THREE.PointLight(0x8899aa, 0, 1.6, 2);
  glow.position.set(0, deskY + 0.42, 0.30);
  g.add(glow);

  const ref = {
    group: g, screen, screenTex, ledMat, glow,
    togglePower() {
      if (screenUI.power === 'off') {
        screenUI.power = 'boot';
        screenUI.bootT = 0;
        ledMat.color.set(0xd8e6d0);
        bus.emit('monitor-on');
      } else {
        screenUI.power = 'off';
        ledMat.color.set(0x3a3a34);
        bus.emit('monitor-off');
      }
      screenUI.touch();
    },
    powerOn() { if (screenUI.power === 'off') this.togglePower(); },
    tick(dt) {
      if (screenUI.power === 'boot') {
        screenUI.bootT += dt;
        if (screenUI.bootT > 2.6) { screenUI.power = 'on'; bus.emit('monitor-ready'); }
        screenUI.touch();
      }
      screenUI.tick(dt);
      screenTex.needsUpdate = true;
      // glow follows screen brightness
      const on = screenUI.power === 'on';
      const target = on ? (screenUI.modelStatus === 'GENERATING' ? 1.35 : 0.95) : (screenUI.power === 'boot' ? 0.4 : 0);
      glow.intensity += (target - glow.intensity) * Math.min(1, dt * 3);
      glow.color.setHSL(on ? 0.09 : 0.58, on ? 0.18 : 0.12, on ? 0.62 : 0.5);
    },
  };

  g.position.set(-0.55, 0, cz);
  return ref;
}
