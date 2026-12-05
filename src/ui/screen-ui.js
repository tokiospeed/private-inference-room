// The administration / inference UI that lives on the Dell monitor.
// A 2048×1152 canvas, redrawn only when dirty; hit-tested for the cursor.

import { bus } from '../core/events.js';

const W = 2048, H = 1152;
const C = {
  bg: '#14130f', panel: '#1d1b16', panel2: '#22201a', line: '#2e2b23',
  ink: '#e9e5d8', dim: '#a09a89', faint: '#6a6558',
  accent: '#c9a86c', ok: '#9db98a', warn: '#d3a25e', bad: '#c08772',
};

const SANS = (px, w = 400) => `${w} ${px}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial`;
const MONO = (px, w = 400) => `${w} ${px}px "SF Mono", ui-monospace, Menlo, monospace`;

export class ScreenUI {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.hits = [];
    this.dirty = true;
    this.clock = 0;

    this.power = 'off';               // off | boot | on
    this.bootT = 0;
    this.phase = 'idle';              // idle | chat

    this.runtime = 'connecting';      // connecting | ok | disconnected | nomodel
    this.runtimeNote = 'PROBING LOCAL RUNTIME…';
    this.models = [];
    this.model = null;
    this.modelStatus = 'UNLOADED';    // UNLOADED | LOADING | LOADED | GENERATING
    this.modelMeta = '';
    this.demo = false;

    this.prompt = '';
    this.caretOn = true;
    this.focused = false;             // prompt input focused
    this.messages = [];               // {role:'user'|'ai', text, done, meta}
    this.scroll = 0;                  // px from bottom (positive = scrolled up)
    this.streaming = false;

    this.metrics = {
      tokLive: 0, tokLiveLabel: 'ESTIMATED', tokFinal: null,
      genTokens: 0, promptTokens: null,
      ttft: null, load: null, total: null,
      vramUsed: null, vramTotal: null, gpuUtil: null, gpuTemp: null, gpuName: null,
      cpuPct: null, ramPct: null,
    };
    this.spark = new Array(72).fill(null);

    this._caretT = 0;
  }

  touch() { this.dirty = true; }

  reset() {
    this.messages = [];
    this.prompt = '';
    this.scroll = 0;
    this.metrics.tokFinal = null;
    this.metrics.genTokens = 0;
    this.metrics.ttft = this.metrics.total = this.metrics.load = null;
    this.metrics.promptTokens = null;
    this.phase = this.messages.length ? 'chat' : 'idle';
    this.touch();
  }

  /* -------------------------- events from the world -------------------------- */

  click(u, v) {
    if (this.power !== 'on') return false;
    const x = u * W, y = (1 - v) * H;
    for (const h of this.hits) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        if (h.kind === 'model-menu') bus.emit('ui-cycle-model');
        else if (h.kind === 'send') bus.emit('ui-send');
        else if (h.kind === 'stop') bus.emit('ui-stop');
        else if (h.kind === 'clear') bus.emit('ui-clear');
        else if (h.kind === 'input') { this.focused = true; bus.emit('ui-focus-prompt'); }
        return true;
      }
    }
    this.focused = false;
    return false;
  }

  wheel(dy) {
    if (this.power !== 'on') return;
    this.scroll = Math.max(0, this.scroll + dy * 0.6);
    this.touch();
  }

  keyIn(e) {
    if (this.power !== 'on' || !this.focused) return false;
    if (e.key === 'Enter') { bus.emit('ui-send'); return true; }
    if (e.key === 'Escape') { this.focused = false; this.touch(); return true; }
    if (e.key === 'Backspace') { this.prompt = this.prompt.slice(0, -1); }
    else if (e.key.length === 1) { this.prompt += e.key; }
    else return true;
    this.scroll = 0;
    this.touch();
    return true;
  }

  /* ------------------------------ drawing ------------------------------ */

  tick(dt) {
    this.clock += dt;
    this._caretT += dt;
    const caret = (this._caretT % 1) < 0.55;
    const busy = this.streaming || this.power === 'boot' || this.runtime === 'connecting';
    if (caret !== this.caretOn) { this.caretOn = caret; this.dirty = true; }
    if (busy) this.dirty = true;
    if (this.dirty || this.clock % 0.25 < dt) { this.draw(); this.dirty = false; }
  }

  draw() {
    const g = this.ctx;
    g.clearRect(0, 0, W, H);
    if (this.power === 'off') { this._drawOff(g); return; }
    if (this.power === 'boot') { this._drawBoot(g); return; }
    this.hits = [];
    this._drawChrome(g);
    this._drawChatColumn(g);
    this._drawMetricsColumn(g);
  }

  _drawOff(g) { g.fillStyle = '#050504'; g.fillRect(0, 0, W, H); }

  _drawBoot(g) {
    g.fillStyle = '#0a0908'; g.fillRect(0, 0, W, H);
    const t = Math.min(this.bootT / 2.2, 1);
    g.globalAlpha = t;
    g.fillStyle = C.ink;
    g.font = SANS(54, 600);
    g.textAlign = 'center';
    g.fillText('PRIVATE INFERENCE ROOM', W / 2, H / 2 - 12);
    g.font = MONO(22);
    g.fillStyle = C.accent;
    g.fillText('LOCAL ADMINISTRATION CONSOLE', W / 2, H / 2 + 38);
    g.globalAlpha = Math.max(0, Math.min(1, (this.bootT - 1.6) * 2));
    g.fillStyle = C.faint;
    g.font = MONO(18);
    g.fillText('ULLAMASS 4K · IPS BLACK · 60 Hz', W / 2, H / 2 + 96);
    g.globalAlpha = 1;
  }

  _panel(x, y, w, h, fill = C.panel) {
    const g = this.ctx;
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
    g.strokeStyle = C.line;
    g.lineWidth = 1.5;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  _drawChrome(g) {
    // top bar
    this._panel(0, 0, W, 86, '#191712');
    g.fillStyle = C.ink;
    g.font = SANS(26, 600);
    g.textAlign = 'left';
    g.fillText('PRIVATE INFERENCE SYSTEM', 34, 52);

    // runtime status
    const rs = {
      ok:        ['#', C.ok,  'LOCAL RUNTIME CONNECTED'],
      connecting:['#', C.warn,'PROBING LOCAL RUNTIME…'],
      disconnected: ['#', C.bad, 'LOCAL RUNTIME NOT CONNECTED'],
      nomodel:   ['#', C.bad, 'NO LOCAL MODEL FOUND'],
    }[this.runtime];
    g.fillStyle = rs[1];
    g.beginPath(); g.arc(560, 44, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = rs[1];
    g.font = MONO(19);
    g.fillText(rs[2], 580, 52);

    // model dropdown (center-right)
    const mw = 430;
    this._panel(W - mw - 200, 20, mw, 48, C.panel2);
    g.fillStyle = C.ink;
    g.font = MONO(20);
    const short = this.model ? this.model.replace(/:latest$/, '') : 'SELECT MODEL';
    g.fillText(short.length > 34 ? short.slice(0, 33) + '…' : short, W - mw - 184, 51);
    g.fillStyle = C.accent;
    g.font = SANS(16);
    g.fillText('▾', W - mw - 226, 52);
    this.hits.push({ kind: 'model-menu', x: W - mw - 200, y: 20, w: mw, h: 48 });

    // clock + demo badge
    g.textAlign = 'right';
    g.fillStyle = C.dim;
    g.font = MONO(19);
    const d = new Date();
    g.fillText(d.toTimeString().slice(0, 8), W - 36, 52);
    if (this.demo) {
      g.fillStyle = C.warn;
      g.font = MONO(16);
      g.fillText('DEMO', W - 36, 24);
    }
    g.textAlign = 'left';
  }

  _wrap(g, text, maxW) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (g.measureText(t).width > maxW && line) { out.push(line); line = word; }
        else line = t;
      }
      out.push(line);
    }
    return out;
  }

  _drawChatColumn(g) {
    const x = 30, w = 1370, top = 112, inputH = 118;
    const bodyH = H - top - inputH - 26;
    this._panel(x, top, w, bodyH, C.panel);

    // clip chat region
    g.save();
    g.beginPath(); g.rect(x + 1, top + 1, w - 2, bodyH - 2); g.clip();

    g.font = SANS(25);
    let yy = top + 44;
    const maxW = w - 130;
    const blocks = [];
    for (const m of this.messages) {
      g.font = MONO(15);
      const tag = m.role === 'user' ? 'PROMPT' : 'ASSISTANT';
      const tagCol = m.role === 'user' ? C.faint : C.accent;
      g.font = SANS(25);
      const lines = this._wrap(g, m.text || (m.role === 'ai' && this.streaming ? '' : ' '), maxW);
      blocks.push({ m, tag, tagCol, lines });
    }

    // measure total height for scroll
    let total = 0;
    const meas = blocks.map((b) => {
      g.font = SANS(25);
      const h = 52 + b.lines.length * 36 + (b.m.meta && b.m.done ? 40 : 0);
      total += h;
      return h;
    });

    const contentH = total + 20;
    const offY = Math.max(0, contentH - bodyH - 6) - this.scroll;
    let y = top + 20 + offY;

    blocks.forEach((b, i) => {
      if (y + meas[i] > top && y < top + bodyH) {
        g.font = MONO(15);
        g.fillStyle = b.tagCol;
        g.fillText(b.tag, x + 40, y + 18);
        g.font = SANS(25);
        g.fillStyle = b.m.role === 'user' ? C.dim : C.ink;
        let ly = y + 52;
        for (const ln of b.lines) { g.fillText(ln, x + 40, ly); ly += 36; }
        if (b.m.role === 'ai' && this.streaming && b.m === this.messages[this.messages.length - 1]) {
          // caret
          g.fillStyle = C.accent;
          const lastW = g.measureText(b.lines[b.lines.length - 1] || '').width;
          g.fillRect(x + 44 + lastW, ly - 30, 13, 30);
        }
        if (b.m.meta && b.m.done) {
          g.font = MONO(17);
          g.fillStyle = C.faint;
          g.fillText(b.m.meta, x + 40, ly + 8);
        }
      }
      y += meas[i];
    });
    g.restore();

    // input bar
    const iy = H - inputH - 22;
    this._panel(x, iy, w, inputH, C.panel2);
    g.font = SANS(25);
    g.fillStyle = this.focused ? C.ink : C.dim;
    const pShow = this.prompt.length ? this.prompt : '';
    g.fillText(pShow.slice(-52), x + 40, iy + 50);
    if (this.focused && this.caretOn) {
      const pw = g.measureText(pShow.slice(-52)).width;
      g.fillStyle = C.accent;
      g.fillRect(x + 44 + pw, iy + 24, 2.5, 32);
    }
    g.font = MONO(15);
    g.fillStyle = C.faint;
    g.fillText(this.focused ? 'TYPE · ⏎ SEND' : 'CLICK HERE · TYPE · ⏎ SEND', x + 40, iy + 86);
    this.hits.push({ kind: 'input', x, y: iy, w, h: inputH });

    // send / stop / clear buttons
    const btn = (bx, label, kind, col) => {
      this._panel(bx, iy + 26, 150, 62, '#26231c');
      g.fillStyle = col;
      g.font = SANS(21, 600);
      g.textAlign = 'center';
      g.fillText(label, bx + 75, iy + 64);
      g.textAlign = 'left';
      this.hits.push({ kind, x: bx, y: iy + 26, w: 150, h: 62 });
    };
    btn(x + w - 510, 'SEND', 'send', C.accent);
    btn(x + w - 340, 'STOP', 'stop', C.bad);
    btn(x + w - 170, 'CLEAR', 'clear', C.dim);
  }

  _drawMetricsColumn(g) {
    const x = 1428, w = W - x - 30, top = 112;
    const h = H - top - 22;
    this._panel(x, top, w, h, C.panel);
    const m = this.metrics;

    g.fillStyle = C.faint;
    g.font = MONO(15);
    g.fillText('INFERENCE PERFORMANCE', x + 26, top + 40);

    // big tok/s
    const generating = this.modelStatus === 'GENERATING';
    const big = generating ? (m.tokLive || 0).toFixed(1) : (m.tokFinal != null ? m.tokFinal.toFixed(1) : '—');
    g.fillStyle = C.ink;
    g.font = MONO(66, 600);
    g.fillText(big, x + 26, top + 124);
    g.fillStyle = C.faint;
    g.font = MONO(17);
    g.fillText('OUTPUT TOK/S', x + 26, top + 152);
    const label = m.tokFinal != null && !generating
      ? (this.demo ? 'DEMO — SIMULATED, NOT HARDWARE' : 'MEASURED · EVAL_COUNT / EVAL_DURATION')
      : generating ? 'ESTIMATED · LIVE STREAM' : '—';
    g.fillStyle = m.tokFinal != null && !generating ? C.ok : C.warn;
    g.font = MONO(13);
    g.fillText(label, x + 26, top + 176);

    // sparkline
    const sx = x + 26, sy = top + 196, sw = w - 52, sh = 54;
    g.strokeStyle = C.line;
    g.strokeRect(sx, sy, sw, sh);
    const vals = this.spark.filter((v) => v != null);
    if (vals.length > 1) {
      const vmax = Math.max(...vals, 1);
      g.strokeStyle = C.accent;
      g.lineWidth = 2;
      g.beginPath();
      this.spark.forEach((v, i) => {
        if (v == null) return;
        const px = sx + (i / (this.spark.length - 1)) * sw;
        const py = sy + sh - (v / vmax) * (sh - 8) - 4;
        i === 0 || this.spark[i - 1] == null ? g.moveTo(px, py) : g.lineTo(px, py);
      });
      g.stroke();
      g.lineWidth = 1.5;
    }

    // rows
    const row = (k, v, yy, col = C.ink) => {
      g.fillStyle = C.faint; g.font = MONO(16); g.fillText(k, x + 26, yy);
      g.fillStyle = col;     g.font = MONO(18); g.textAlign = 'right'; g.fillText(v, x + w - 26, yy); g.textAlign = 'left';
    };
    const fmtT = (s) => s == null ? '—' : s < 1 ? `${(s * 1000).toFixed(0)} MS` : `${s.toFixed(2)} S`;
    const fmtB = (b) => b == null ? '—' : b >= 1 ? `${b.toFixed(1)} GB` : `${(b * 1024).toFixed(0)} MB`;
    let yy = top + 296;
    g.strokeStyle = C.line; g.beginPath(); g.moveTo(x + 20, yy - 24); g.lineTo(x + w - 20, yy - 24); g.stroke();

    row('MODEL', (this.model || '—').replace(/:latest$/, ''), yy, this.model ? C.ink : C.bad); yy += 44;
    row('STATUS', this.modelStatus, yy, this.modelStatus === 'GENERATING' ? C.accent : C.ink); yy += 44;
    row('PROMPT TOKENS', m.promptTokens != null ? m.promptTokens : '—', yy); yy += 44;
    row('GENERATED TOKENS', String(m.genTokens), yy); yy += 44;
    row('TIME TO FIRST TOKEN', fmtT(m.ttft), yy); yy += 44;
    row('MODEL LOAD TIME', fmtT(m.load), yy); yy += 44;
    row('TOTAL GENERATION', fmtT(m.total), yy); yy += 56;

    g.strokeStyle = C.line; g.beginPath(); g.moveTo(x + 20, yy - 28); g.lineTo(x + w - 20, yy - 28); g.stroke();

    // hardware block — honest N/A when unknown
    row('GPU', m.gpuName ? m.gpuName : 'N/A', yy, m.gpuName ? C.ink : C.faint); yy += 44;
    row('GPU UTIL', m.gpuUtil != null ? `${m.gpuUtil}%` : 'N/A', yy, m.gpuUtil != null ? C.ink : C.faint); yy += 44;
    row('GPU MEMORY', (m.vramUsed != null && m.vramTotal != null) ? `${fmtB(m.vramUsed)} / ${fmtB(m.vramTotal)}` : 'N/A', yy, m.vramUsed != null ? C.ink : C.faint); yy += 44;
    if (m.vramUsed != null && m.vramTotal) {
      const bx = x + 26, bw = w - 52, by = yy - 18;
      g.fillStyle = '#0d0c0a'; g.fillRect(bx, by, bw, 10);
      g.fillStyle = C.accent; g.fillRect(bx, by, bw * Math.min(1, m.vramUsed / m.vramTotal), 10);
    }
    yy += 44;
    row('CPU LOAD', m.cpuPct != null ? `${m.cpuPct}%` : 'N/A', yy, m.cpuPct != null ? C.ink : C.faint); yy += 44;
    row('SYSTEM RAM', m.ramPct != null ? `${m.ramPct}%` : 'N/A', yy, m.ramPct != null ? C.ink : C.faint);
  }

  pushMessage(msg) {
    this.messages.push(msg);
    this.scroll = 0;
    this.phase = 'chat';
    this.touch();
  }

  updateLast(text, done, meta) {
    const last = this.messages[this.messages.length - 1];
    if (last && last.role === 'ai') {
      last.text = text;
      if (done) { last.done = true; last.meta = meta || last.meta; }
    }
    this.touch();
  }
}
