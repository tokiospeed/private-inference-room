// Inference orchestration: real Ollama streaming, live estimated throughput,
// final measured statistics, stop/abort, and a clearly-labeled demo mode.

import { bus } from '../core/events.js';

export class Inference {
  constructor({ ollama, telemetry, screenUI, foley }) {
    this.ollama = ollama; this.telemetry = telemetry; this.screenUI = screenUI; this.foley = foley;
    this.running = false;
    this.abort = null;
    this.demo = false;
    this.demoTimer = null;
    bus.on('demo-mode', (on) => { this.demo = on; this.screenUI.demo = on; this.screenUI.touch(); });
    bus.on('ui-send', () => this.sendFromUI());
    bus.on('ui-stop', () => this.stop());
    bus.on('ui-clear', () => { this.stop(); this.screenUI.reset(); });
  }

  sendFromUI() {
    if (this.running) { this.stop(); return; }
    let prompt = this.screenUI.prompt.trim();
    if (!prompt) {
      prompt = this.screenUI.messages.length ? '' : DEFAULT_PROMPT;
      if (!prompt) { bus.emit('toast', 'TYPE A PROMPT FIRST'); return; }
    }
    this.send(prompt);
  }

  send(prompt) {
    if (this.running) return;
    const ui = this.screenUI;
    if (this.ollama.status === 'disconnected' && !this.demo) {
      ui.pushMessage({ role: 'ai', text: 'LOCAL RUNTIME NOT CONNECTED — start Ollama (http://127.0.0.1:11434) or enable demonstration mode in SOUND ▾.', done: true });
      return;
    }
    if (this.ollama.status === 'nomodel' && !this.demo) {
      ui.pushMessage({ role: 'ai', text: 'NO LOCAL MODEL FOUND — pull a model with `ollama pull` first.', done: true });
      return;
    }

    ui.pushMessage({ role: 'user', text: prompt, done: true });
    ui.pushMessage({ role: 'ai', text: '', done: false });
    ui.prompt = '';
    bus.emit('prompt-mirror-back', '');
    this.running = true;
    bus.emit('inference-state', { running: true });

    const m = ui.metrics;
    m.genTokens = 0; m.promptTokens = null; m.tokFinal = null;
    m.ttft = null; m.load = null; m.total = null; m.tokLive = 0;
    ui.modelStatus = 'LOADING';
    ui.touch();

    if (this.demo) this._runDemo(prompt);
    else this._runReal(prompt);
  }

  stop() {
    if (!this.running) return;
    if (this.abort) this.abort.abort();
    if (this.demoTimer) { clearInterval(this.demoTimer); this.demoTimer = null; }
    this._finish({ stopped: true });
  }

  _finish({ stopped = false, stats = null } = {}) {
    const ui = this.screenUI;
    this.running = false;
    this.abort = null;
    if (this.demoTimer) { clearInterval(this.demoTimer); this.demoTimer = null; }
    ui.modelStatus = this.demo ? 'DEMO' : 'LOADED';
    const meta = stopped
      ? 'STOPPED BY USER'
      : this.demo && stats
        ? `DEMONSTRATION — SIMULATED · ${stats.tokens} TOKENS / ${stats.total.toFixed(1)} S`
        : stats && stats.tokFinal != null
          ? `MEASURED ${stats.tokFinal.toFixed(1)} TOK/S · ${stats.eval_count} TOKENS / ${(stats.eval_duration / 1e9).toFixed(2)} S`
          : '';
    ui.updateLast(ui.messages[ui.messages.length - 1]?.text || '', true, meta);
    if (!stopped && stats) {
      const m = ui.metrics;
      m.tokFinal = stats.tokFinal;
      m.promptTokens = stats.prompt_eval_count;
      m.genTokens = stats.eval_count ?? stats.tokens;
      m.ttft = stats.ttft;
      m.load = stats.load_duration != null ? stats.load_duration / 1e9 : null;
      m.total = stats.total_duration != null ? stats.total_duration / 1e9 : stats.wallTotal;
    }
    if (!this.demo) this.telemetry.poll(); // refresh real VRAM now that the model is loaded
    if (!stopped) this.foley.chime();
    bus.emit('inference-state', { running: false });
    ui.touch();
  }

  /* ---------------------------- real generation ---------------------------- */

  async _runReal(prompt) {
    const ui = this.screenUI;
    this.abort = new AbortController();
    const t0 = performance.now();
    let text = '';
    let firstAt = null;

    await this.ollama.generate({
      prompt,
      signal: this.abort.signal,
      onChunk: (frag, full) => {
        if (firstAt == null) {
          firstAt = performance.now();
          ui.metrics.ttft = (firstAt - t0) / 1000; // measured latency to first token
        }
        text = full;
        ui.modelStatus = 'GENERATING';
        ui.updateLast(full, false);
      },
      onLive: (tokens, elapsed) => {
        const m = ui.metrics;
        m.genTokens = tokens;
        m.tokLive = tokens / Math.max(0.25, elapsed);
        m.tokLiveLabel = 'ESTIMATED';
      },
      onFinal: (stats) => {
        this._finish({ stats });
      },
      onError: (e, info) => {
        if (info?.aborted) { this._finish({ stopped: true }); return; }
        ui.updateLast(text || ('RUNTIME ERROR — ' + e.message), true);
        this.ollama.status = 'disconnected';
        bus.emit('runtime', { status: 'disconnected', models: [], model: null });
        this.running = false;
        bus.emit('inference-state', { running: false });
        ui.touch();
      },
    });

    // stream sample into sparkline while running
    if (this._sparkTimer) clearInterval(this._sparkTimer);
    this._sparkTimer = setInterval(() => {
      if (!this.running) { clearInterval(this._sparkTimer); this._sparkTimer = null; return; }
      ui.spark.push(ui.metrics.tokLive || 0);
      ui.spark.shift();
      ui.touch();
    }, 320);
  }

  /* ------------------------------- demo mode ------------------------------- */

  _runDemo(prompt) {
    const ui = this.screenUI;
    const DEMO_TEXT =
      'A request lands at the local HTTP endpoint and is queued by the runtime. ' +
      'If the model weights are not resident, the loader first maps them from disk into accelerator memory — ' +
      'this shows up as model load time before the first token. ' +
      'Prompt evaluation then runs the whole input through the network in parallel, producing the KV cache and the ' +
      'first output token; its cost scales with prompt length and shows as prompt evaluation. ' +
      'Every token after that is produced one at a time, each attending to everything before it — ' +
      'that is output generation, and its rate is the tokens-per-second figure you see here. ' +
      'Prompt evaluation is one wide pass; output generation is a long chain of narrow passes. ' +
      'All of it stays on this machine: no cloud, no external API — which is the point of the room.';
    const words = DEMO_TEXT.split(' ');
    let text = '';
    let i = 0, tokens = 0;
    const t0 = performance.now();
    let firstAt = null;
    ui.modelStatus = 'GENERATING';
    this.demoTimer = setInterval(() => {
      const burst = 1 + (Math.random() < 0.2 ? 1 : 0);
      for (let k = 0; k < burst && i < words.length; k++) {
        text += (i === 0 ? '' : ' ') + words[i++];
        tokens++;
      }
      if (firstAt == null && tokens > 0) { firstAt = performance.now(); ui.metrics.ttft = (firstAt - t0) / 1000; }
      ui.updateLast(text, false);
      ui.metrics.genTokens = tokens;
      ui.metrics.tokLive = tokens / Math.max(0.25, (performance.now() - t0) / 1000);
      ui.metrics.tokLiveLabel = 'ESTIMATED (DEMO)';
      ui.spark.push(ui.metrics.tokLive); ui.spark.shift();
      if (i >= words.length) {
        const wall = (performance.now() - t0) / 1000;
        this._finish({ stats: { tokFinal: tokens / Math.max(0.25, wall), prompt_eval_count: Math.round(prompt.split(' ').length * 1.3), eval_count: tokens, eval_duration: wall * 1e9, ttft: ui.metrics.ttft, total: wall, wallTotal: wall, tokens } });
      }
    }, 42);
  }
}

const DEFAULT_PROMPT =
  'Explain how a private home AI server processes a language model request, from prompt submission and model loading to GPU inference and token generation.';
