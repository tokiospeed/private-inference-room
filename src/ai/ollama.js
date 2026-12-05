// Real Ollama client. Streams POST /api/generate (NDJSON) and reads the
// final statistics object. No cloud fallback, no invented numbers — every
// figure shown comes from the response.

import { bus } from '../core/events.js';

export class Ollama {
  constructor() {
    this.base = null;            // resolved working base URL
    this.customBase = null;      // user override
    this.status = 'connecting';  // connecting | ok | disconnected | nomodel
    this.models = [];
    this.model = null;
  }

  candidates() {
    const list = [];
    if (this.customBase) list.push(this.customBase.replace(/\/$/, ''));
    // same-origin proxy (bridge server exposes /ollama/*)
    list.push('/ollama');
    list.push('http://127.0.0.1:11434');
    return list;
  }

  async probe() {
    for (const base of this.candidates()) {
      try {
        const r = await fetch(base + '/api/tags', { signal: AbortSignal.timeout(2500) });
        if (!r.ok) continue;
        const j = await r.json();
        this.base = base;
        this.models = (j.models || []).map((m) => ({
          name: m.name,
          size: m.size,
          params: m.details?.parameter_size || '',
          quant: m.details?.quantization_level || '',
          family: m.details?.family || '',
        }));
        this.status = this.models.length ? 'ok' : 'nomodel';
        if (!this.model && this.models.length) this.model = this.models[0].name;
        bus.emit('runtime', { status: this.status, models: this.models, model: this.model });
        return true;
      } catch { /* try next candidate */ }
    }
    this.base = null;
    this.status = 'disconnected';
    bus.emit('runtime', { status: this.status, models: [], model: null });
    return false;
  }

  /** Loaded-model VRAM from Ollama itself (real numbers when present). */
  async ps() {
    if (!this.base) return null;
    try {
      const r = await fetch(this.base + '/api/ps', { signal: AbortSignal.timeout(2000) });
      const j = await r.json();
      const m = (j.models || []).find((x) => x.name === this.model) || (j.models || [])[0];
      if (!m) return null;
      return { name: m.name, sizeVram: m.size_vram ?? null, size: m.size ?? null, expiresAt: m.expires_at ?? null };
    } catch { return null; }
  }

  /**
   * Streamed generation. Callbacks:
   *   onChunk(text)           — incremental fragment
   *   onLive(tokens, elapsed) — rolling estimate while streaming
   *   onFinal(stats)          — the exact final statistics object
   */
  async generate({ prompt, signal, onChunk, onLive, onFinal, onError }) {
    if (!this.base) { onError?.(new Error('LOCAL RUNTIME NOT CONNECTED')); return; }
    const t0 = performance.now();
    let first = null, tokens = 0, lastEmit = 0, text = '';
    try {
      const res = await fetch(this.base + '/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.model, prompt, stream: true }),
        signal,
      });
      if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          let j; try { j = JSON.parse(line); } catch { continue; }
          if (j.response) {
            if (first == null) first = performance.now();
            text += j.response;
            tokens += 1;
            onChunk?.(j.response, text);
            const now = performance.now();
            if (now - lastEmit > 240) { lastEmit = now; onLive?.(tokens, (now - t0) / 1000); }
          }
          if (j.done) {
            const now = performance.now();
            const stats = {
              total_duration: j.total_duration ?? null,
              load_duration: j.load_duration ?? null,
              prompt_eval_count: j.prompt_eval_count ?? null,
              prompt_eval_duration: j.prompt_eval_duration ?? null,
              eval_count: j.eval_count ?? null,
              eval_duration: j.eval_duration ?? null,
              tokFinal: (j.eval_count && j.eval_duration) ? j.eval_count / (j.eval_duration / 1e9) : null,
              ttft: first != null ? (first - t0) / 1000 : null,
              wallTotal: (now - t0) / 1000,
              tokens,
            };
            onLive?.(tokens, stats.wallTotal);
            onFinal?.(stats);
            return stats;
          }
        }
      }
      onError?.(new Error('STREAM ENDED WITHOUT FINAL STATS'));
    } catch (e) {
      if (e.name === 'AbortError') { onError?.(e, { aborted: true, tokens, text }); return; }
      onError?.(e);
    }
  }
}
