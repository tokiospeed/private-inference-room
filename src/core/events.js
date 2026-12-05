// Minimal event bus — the one shared dependency of every module.
const map = new Map();

export const bus = {
  on(type, fn) {
    if (!map.has(type)) map.set(type, new Set());
    map.get(type).add(fn);
    return () => bus.off(type, fn);
  },
  off(type, fn) {
    const s = map.get(type);
    if (s) s.delete(fn);
  },
  emit(type, payload) {
    const s = map.get(type);
    if (s) for (const fn of [...s]) fn(payload);
  },
};
