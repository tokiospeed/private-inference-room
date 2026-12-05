// Power state machine: button press → relay → fan ramp → POST beep →
// rack LCD boots → server online. Fan blades and LEDs are driven per frame.

import * as THREE from 'three';
import { bus } from '../core/events.js';

export class PowerSystem {
  constructor({ chassis, rackRefs, roomRefs, foley, rackUi }) {
    this.chassis = chassis;
    this.rack = rackRefs;
    this.room = roomRefs;
    this.foley = foley;
    this.rackUi = rackUi;
    this.state = 'off';       // off | booting | on
    this.level = 0;           // fan drive 0..1
    this.target = 0;
    this.timers = [];
    this.blinkT = 0;
  }

  canPress() { return this.state === 'off'; }

  press() {
    if (!this.canPress()) return false;
    this.state = 'booting';
    bus.emit('power', this.state);
    const F = this.foley;
    const rackPos = new THREE.Vector3(1.48, 1.0, -1.5);
    const at = (t, fn) => this.timers.push(setTimeout(fn, t * 1000));

    at(0.0, () => F.powerButton(rackPos));
    at(0.35, () => F.relayClack(rackPos));
    at(0.5, () => {
      this.target = 0.9;
      for (const led of this.chassis.psuLeds) led.material.color.set(0x9db98a);
      if (this.rack.pduLed) this.rack.pduLed.material.color.set(0x9db98a);
    });
    at(2.2, () => F.postBeep());
    at(2.6, () => {
      this.rackUi.power = true;
      this.rackUi.touch();
      if (this.rack.lcdLed) this.rack.lcdLed.color.set(0x9db98a);
    });
    at(5.0, () => {
      this.state = 'on';
      bus.emit('power', 'on');
    });
    return true;
  }

  update(dt) {
    this.level += (this.target - this.level) * Math.min(1, dt * 0.55);
    this.foley.setLevels({ fan: this.state === 'off' ? 0 : 0.15 + this.level * 0.85 });

    // fan blades
    const spin = dt * (1.5 + 34 * this.level);
    for (const blades of this.chassis.fanRefs) blades.rotation.y += spin;
    for (const blades of this.rack.fans) blades.rotation.y += spin * 0.8;
    if (this.chassis.parts.gpuBlades) this.chassis.parts.gpuBlades.rotation.z -= spin * 1.1;

    // PSU + LCD leds breathe while booting
    this.blinkT += dt;
    if (this.state === 'booting' && Math.floor(this.blinkT * 3) % 2 === 0) {
      for (const led of this.chassis.psuLeds) led.material.color.set(0x2c3a2c);
    } else if (this.state !== 'off') {
      for (const led of this.chassis.psuLeds) led.material.color.set(0x9db98a);
    }
  }
}
