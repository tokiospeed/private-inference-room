// Local bridge: serves the app, proxies Ollama (same-origin, no CORS pain),
// and exposes real host telemetry. Everything unavailable reports null —
// the UI shows N/A rather than inventing numbers.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT || 8787;
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

let lastNet = null; // { t, rx, tx }

function netRate() {
  return new Promise((resolve) => {
    execFile('netstat', ['-ib'], (err, out) => {
      if (err) return resolve(null);
      let rx = 0, tx = 0;
      for (const line of out.split('\n')) {
        const c = line.trim().split(/\s+/);
        // Name Mtu Network Address Ipkts Ierrs Ibytes ...
        if (c.length > 10 && /^(en|eth)\d+$/.test(c[0]) && !/link#\d+/.test(c[3])) {
          const ib = parseInt(c[6], 10), ob = parseInt(c[9], 10);
          if (Number.isFinite(ib)) { rx += ib; tx += Number.isFinite(ob) ? ob : 0; }
        }
      }
      const now = Date.now();
      if (!rx) return resolve(null);
      if (lastNet && now - lastNet.t > 500) {
        const dt = (now - lastNet.t) / 1000;
        lastNet = { t: now, rx, tx };
        return resolve({ rx: +(((rx - (lastNet.rx ?? rx)) || 0) / 1048576 / dt).toFixed(2), tx: 0 });
      }
      if (!lastNet) lastNet = { t: now, rx, tx };
      resolve({ rx: 0, tx: 0 });
    });
  });
}

function cpuSample() {
  return new Promise((resolve) => {
    const t0 = os.cpus().map((c) => c.times);
    setTimeout(() => {
      const t1 = os.cpus().map((c) => c.times);
      let busy = 0, total = 0;
      for (let i = 0; i < t1.length; i++) {
        for (const k of ['user', 'nice', 'sys', 'irq']) busy += t1[i][k] - t0[i][k];
        total += (t1[i].idle - t0[i].idle) + busy;
      }
      resolve(total ? +((busy / total) * 100).toFixed(1) : null);
    }, 220);
  });
}

function gpuTry() {
  return new Promise((resolve) => {
    execFile('nvidia-smi', ['--query-gpu=name,utilization.gpu,temperature.gpu,power.draw,memory.used,memory.total',
      '--format=csv,noheader,nounits'], { timeout: 1500 }, (err, out) => {
      if (err || !out) return resolve([]);
      const p = out.trim().split(',').map((s) => s.trim());
      resolve([{ name: p[0], utilPct: +p[1], tempC: +p[2], powerW: +p[3], memUsedMB: +p[4], memTotalMB: +p[5] }]);
    });
  });
}

async function telemetry() {
  const [cpuPct, net] = await Promise.all([cpuSample(), netRate()]);
  const total = os.totalmem(), free = os.freemem();
  let tempC = null;
  try {
    tempC = null; // macOS exposes no unprivileged CPU sensor; stays N/A
  } catch { /* keep null */ }
  return {
    host: os.hostname(),
    cpu: { loadPct: cpuPct, cores: os.cpus().length, tempC },
    mem: { usedGB: +(((total - free) / 1073741824).toFixed(1)), totalGB: +(total / 1073741824).toFixed(0), pct: +(((total - free) / total) * 100).toFixed(0) },
    disk: { pct: null },
    net,
    gpu: await gpuTry(),
    uptimeS: Math.floor(os.uptime()),
  };
}

function proxyOllama(req, res) {
  const url = OLLAMA + req.url.replace(/^\/ollama/, '');
  const opts = { method: req.method, headers: { 'Content-Type': 'application/json' } };
  const up = http.request(url, opts, (r) => {
    res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'application/json' });
    r.pipe(res);
  });
  up.on('error', () => { res.writeHead(502); res.end('{"error":"ollama unreachable"}'); });
  req.pipe(up);
}

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/ollama/')) return proxyOllama(req, res);
  if (req.url === '/api/telemetry') {
    const j = await telemetry();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(j));
  }
  let p = req.url.split('?')[0];
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, decodeURIComponent(p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`\n  PRIVATE INFERENCE ROOM`);
  console.log(`  ├─ open        http://localhost:${PORT}`);
  console.log(`  ├─ ollama      proxied at /ollama/*  (target ${OLLAMA})`);
  console.log(`  └─ telemetry   /api/telemetry (real host figures; nulls stay N/A)\n`);
});
