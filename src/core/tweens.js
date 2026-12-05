// Tween manager + easing. All motion in the figure goes through this,
// so pause / seek / speed behave uniformly.

export const easeInOut  = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInCubic  = (t) => t * t * t;
export const easeOutBack = (t) => { const c = 1.30158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const linear = (t) => t;

export class Tweens {
  constructor() { this.list = []; }

  add({ dur = 1, delay = 0, ease = easeInOut, onUpdate, onDone }) {
    const h = { t: -delay, dur, ease, onUpdate, onDone, done: false, dead: false };
    this.list.push(h);
    return h;
  }

  /** Jump a handle to its end state immediately. */
  finish(h) {
    if (h.done || h.dead) return;
    h.done = true; h.dead = true;
    if (h.onUpdate) h.onUpdate(1);
    if (h.onDone) h.onDone();
  }

  cancel(h) { h.dead = true; }

  update(dt) {
    for (const h of this.list) {
      if (h.dead || h.done) continue;
      h.t += dt;
      if (h.t < 0) continue;
      const k = Math.min(h.t / h.dur, 1);
      if (h.onUpdate) h.onUpdate(h.ease(k));
      if (k >= 1) { h.done = true; if (h.onDone) h.onDone(); }
    }
    if (this.list.length > 64) this.list = this.list.filter((h) => !h.dead);
  }

  /** Complete every live tween (used by fast-forward / jump-to). */
  finishAll() {
    for (let guard = 0; guard < 60; guard++) {
      const live = this.list.filter((h) => !h.done && !h.dead);
      if (!live.length) break;
      for (const h of live) this.finish(h);
    }
    this.list = [];
  }

  clear() { this.list = []; }
}

/** Follow a numeric value toward a target (calm exponential follow). */
export function follow(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
