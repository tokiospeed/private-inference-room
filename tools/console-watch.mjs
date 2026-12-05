// Headless console watcher: loads a URL with CDP, prints page console
// messages and exceptions, optional screenshot. Usage:
//   node tools/console-watch.mjs "http://localhost:8787/?j=1" [out.png] [ms]

import { spawn } from 'node:child_process';

const url = process.argv[2] || 'http://localhost:8787/';
const shot = process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : null;
const waitMs = +(process.argv[4] || 8000);
const evalExpr = process.argv[5] || null;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--use-angle=metal',
  '--no-first-run', '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null;

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const tabs = await r.json();
      const page = tabs.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* retry */ }
    await sleep(250);
  }
  throw new Error('no CDP');
}

let msgId = 0;
const pending = new Map();
function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

try {
  ws = new WebSocket(await getWsUrl());
  await new Promise((r) => (ws.onopen = r));
  const logs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      logs.push(`[${m.params.type}] ${text}`);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      logs.push(`[EXCEPTION] ${d.text} ${d.exception?.description || ''}`);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  await sleep(waitMs);
  if (shot) {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(shot, Buffer.from(data, 'base64'));
    console.log('shot →', shot);
  }
  if (evalExpr) {
    const r = await send('Runtime.evaluate', { expression: evalExpr, returnByValue: true, awaitPromise: true });
    console.log('EVAL →', JSON.stringify(r.result?.value ?? r, null, 1));
  }
  for (const l of logs) console.log(l);
  if (!logs.length) console.log('(no console output — clean)');
} finally {
  chrome.kill();
  process.exit(0);
}
