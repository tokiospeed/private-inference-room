// HUD: buttons, menus, spec panel, caption veil, toast, prompt mirror.
// All state flows over the event bus; HUD holds no simulation logic.

import { bus } from '../core/events.js';
import { SPECS } from './specs.js';
import { DEMO_PROMPT } from '../sim/timeline.js';

const $ = (id) => document.getElementById(id);

export function bindHUD({ foley, rig }) {
  const el = {
    play: $('btn-play'), skip: $('btn-skip'), explode: $('btn-explode'),
    power: $('btn-power'), run: $('btn-run'), cine: $('btn-cine'),
    cam: $('btn-cam'), snd: $('btn-snd'), reset: $('btn-reset'),
    camMenu: $('cam-menu'), sndMenu: $('snd-menu'),
    spec: $('spec-panel'), specName: $('spec-name'), specBody: $('spec-body'),
    toast: $('toast'), caption: $('caption-veil'),
    capK: $('caption-kicker'), capM: $('caption-main'),
    phaseScene: $('phase-scene'), phaseCaption: $('phase-caption'),
    mirror: $('prompt-mirror'),
  };

  let explodeOn = false;
  let powered = false;

  /* ---------- buttons ---------- */
  el.play.addEventListener('click', () => bus.emit('tl-toggle'));
  el.skip.addEventListener('click', () => bus.emit('tl-skip'));
  el.explode.addEventListener('click', () => { explodeOn = !explodeOn; el.explode.classList.toggle('active', explodeOn); bus.emit('explode', explodeOn); });
  el.power.addEventListener('click', () => bus.emit('power-toggle'));
  el.run.addEventListener('click', () => bus.emit('inference-toggle'));
  el.cine.addEventListener('click', () => rig.flyTo('finale', 6));
  el.reset.addEventListener('click', () => location.reload());

  el.cam.addEventListener('click', () => { el.camMenu.classList.toggle('hidden'); el.sndMenu.classList.add('hidden'); });
  el.snd.addEventListener('click', () => { el.sndMenu.classList.toggle('hidden'); el.camMenu.classList.add('hidden'); });
  el.camMenu.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => { rig.flyTo(b.dataset.cam, 1.6); el.camMenu.classList.add('hidden'); }));
  document.addEventListener('pointerdown', (e) => {
    if (!el.camMenu.contains(e.target) && e.target !== el.cam) el.camMenu.classList.add('hidden');
    if (!el.sndMenu.contains(e.target) && e.target !== el.snd) el.sndMenu.classList.add('hidden');
  });

  /* ---------- sound mixer ---------- */
  $('vol-master').addEventListener('input', (e) => foley.setVolume('master', e.target.value / 100));
  $('vol-hw').addEventListener('input', (e) => foley.setVolume('hw', e.target.value / 100));
  $('vol-amb').addEventListener('input', (e) => foley.setVolume('amb', e.target.value / 100));
  $('in-ollama').addEventListener('change', (e) => bus.emit('runtime-base', e.target.value.trim()));
  $('chk-demo').addEventListener('change', (e) => bus.emit('demo-mode', e.target.checked));

  /* ---------- prompt mirror ---------- */
  el.mirror.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { bus.emit('ui-send'); e.preventDefault(); }
  });
  el.mirror.addEventListener('input', () => bus.emit('prompt-mirror', el.mirror.value));

  /* ---------- spec panel ---------- */
  $('spec-close').addEventListener('click', () => el.spec.classList.add('hidden'));
  bus.on('select', ({ spec }) => {
    const s = SPECS[spec];
    if (!s) { el.spec.classList.add('hidden'); return; }
    el.specName.textContent = s.name;
    el.specBody.innerHTML =
      s.rows.map(([k, v]) => `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('') +
      `<div class="note">${s.note}</div>`;
    el.spec.classList.remove('hidden');
  });

  /* ---------- scene / phase / caption ---------- */
  bus.on('scene', ({ index, total, caption }) => {
    el.phaseScene.textContent = `SCENE ${index + 1} / ${total}`;
    el.phaseCaption.textContent = caption;
  });
  bus.on('phase', (p) => { el.phaseCaption.textContent = p; });
  bus.on('caption', ({ kicker, main }) => {
    el.capK.textContent = kicker; el.capM.textContent = main;
    el.caption.classList.remove('hidden');
    clearTimeout(el._capT);
    el._capT = setTimeout(() => el.caption.classList.add('hidden'), 4600);
  });

  /* ---------- buttons reflect state ---------- */
  bus.on('tl-state', ({ playing }) => {
    el.play.textContent = playing ? '⏸ PAUSE' : '▶ INSTALL';
    el.play.classList.toggle('active', playing);
  });
  bus.on('power', (s) => {
    powered = s === 'on' || s === 'booting';
    el.power.textContent = s === 'off' ? 'POWER' : s === 'booting' ? 'BOOTING…' : 'POWERED';
    el.power.classList.toggle('active', s !== 'off');
    el.power.disabled = s !== 'off';
    if (powered) toast('SERVER POWER ON — RUNTIME PROBING');
  });
  bus.on('runtime', ({ status, models, model }) => {
    if (status === 'ok') {
      el.run.disabled = false;
      toast(models.length + ' LOCAL MODEL' + (models.length > 1 ? 'S' : '') + ' FOUND — READY');
      el.mirror.placeholder = 'Prompt ' + (model || 'the local model') + '…';
    } else if (status === 'nomodel') {
      el.run.disabled = false;
      toast('NO LOCAL MODEL FOUND — PULL ONE WITH OLLAMA, OR USE DEMO MODE');
    } else if (status === 'disconnected') {
      el.run.disabled = false;
      toast('LOCAL RUNTIME NOT CONNECTED — START OLLAMA OR ENABLE DEMO MODE');
    }
  });
  bus.on('inference-state', ({ running }) => {
    el.run.textContent = running ? '⏹ STOP' : 'INFERENCE';
    el.run.classList.toggle('active', running);
  });
  bus.on('prefill-prompt', () => { el.mirror.value = DEMO_PROMPT; });
  bus.on('prompt-mirror-back', (v) => { el.mirror.value = v; });

  let toastT;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.toast.classList.add('hidden'), 3600);
  }
  bus.on('toast', toast);

  return { toast };
}
