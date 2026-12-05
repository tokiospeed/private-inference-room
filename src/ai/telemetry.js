// Telemetry store. Polls the optional bridge (/api/telemetry) for real
// host figures and Ollama /api/ps for real VRAM. Anything unavailable
// stays null → the UI renders an honest N/A. Nothing is invented.

import { bus } from '../core/events.js';

export class Telemetry {
  constructor(ollama) {
    this.ollama = ollama;
    this.data = {
      cpuPct: null, cpuTemp: null, ramPct: null, diskPct: null,
      net: null, gpuName: null, gpuUtil: null, gpuTemp: null, gpuPower: null,
      vramUsed: null, vramTotal: null, uptime: null, host: false,
    };
    this.timer = null;
    this.uptime0 = Date.now();
  }

  start() {
    this.poll();
    this.timer = setInterval(() => this.poll(), 2500);
  }

  async poll() {
    // 1) host bridge (real CPU/RAM/disk/net where available)
    try {
      const r = await fetch('/api/telemetry', { signal: AbortSignal.timeout(1800) });
      if (r.ok) {
        const j = await r.json();
        this.data.cpuPct = j.cpu?.loadPct ?? null;
        this.data.cpuTemp = j.cpu?.tempC ?? null;
        this.data.ramPct = j.mem?.pct ?? null;
        this.data.diskPct = j.disk?.pct ?? null;
        this.data.net = j.net ?? null;
        const gpu = Array.isArray(j.gpu) ? j.gpu[0] : null;
        if (gpu) {
          this.data.gpuName = gpu.name || null;
          this.data.gpuUtil = gpu.utilPct ?? null;
          this.data.gpuTemp = gpu.tempC ?? null;
          this.data.gpuPower = gpu.powerW ?? null;
        }
        this.data.host = true;
        this.data.uptimeS = j.uptimeS ?? null;
      }
    } catch { this.data.host = false; }

    // 2) real VRAM from Ollama itself while a model is loaded
    if (this.ollama.status === 'ok') {
      const ps = await this.ollama.ps();
      if (ps && ps.sizeVram) {
        this.data.vramUsed = ps.sizeVram / 1073741824;
        this.data.gpuName = this.data.gpuName || 'ACCELERATOR (OLLAMA)';
      }
    }
    bus.emit('telemetry', this.data);
  }

  /** snapshot shaped for the rack LCD */
  snapshot() {
    const d = this.data;
    const up = d.uptimeS != null ? d.uptimeS : (Date.now() - this.uptime0) / 1000;
    const hh = Math.floor(up / 3600), mm = Math.floor((up % 3600) / 60), ss = Math.floor(up % 60);
    return {
      runtime: this.ollama.status,
      model: this.ollama.model,
      cpuPct: d.cpuPct != null ? d.cpuPct.toFixed(0) : null,
      cpuTemp: d.cpuTemp,
      gpuName: d.gpuName,
      gpuTemp: d.gpuTemp,
      vramUsed: d.vramUsed, vramTotal: d.vramTotal,
      ramPct: d.ramPct != null ? d.ramPct.toFixed(0) : null,
      diskPct: d.diskPct != null ? d.diskPct.toFixed(0) : null,
      net: d.net,
      uptime: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`,
    };
  }
}
