# THE PRIVATE INFERENCE ROOM

A private AI home server, built and run in front of you — a Three.js
engineering simulation of a developer workspace with an 18U rack, a
Supermicro 4U build, and **real local language-model inference** streamed
onto the monitor with **measured TOK/S**.

## Run it

```bash
node server/bridge.mjs
# → http://localhost:8787
```

For real inference, run Ollama locally (any model you have pulled):

```bash
ollama serve
ollama pull llama3.2        # or any model — the dropdown lists what exists
```

The bridge proxies Ollama at `/ollama/*`, so no CORS configuration is
needed. Opening `index.html` without the bridge also works if Ollama's
origins allow `localhost` (default in current releases).

## What is real

- **Model discovery** — `GET /api/tags`; the dropdown shows your installed models.
- **Generation** — `POST /api/generate` with `stream: true`; fragments appear as they arrive.
- **Statistics** — final TOK/S is computed from the response's own
  `eval_count / (eval_duration / 1e9)`; TTFT, prompt tokens, load time and
  total duration come from the same object. Live throughput during streaming
  is labeled **ESTIMATED**.
- **VRAM** — from Ollama's `/api/ps` (`size_vram`) once a model is loaded.
- **Host telemetry** — the bridge reports real CPU load, RAM, network and
  (on NVIDIA hosts) GPU figures via `nvidia-smi`. Anything unavailable
  renders as **N/A**. Nothing is fabricated.
- **Demonstration mode** (SOUND ▾ → checkbox) streams simulated tokens and
  is labeled DEMO everywhere. It never claims to be hardware output.

## The scenes

1. **Workspace introduction** — walnut desk, Dell U3223QE, the empty rack.
2. **Server assembly** — chassis on the bench, cover off, H13SSL-NT in,
   EPYC 9354P + cooler, 12× 64GB ECC RDIMMs, RTX 6000 Ada, fans, PSUs.
3. **Storage installation** — 8× Seagate Exos X24 24TB into hot-swap trays,
   2× Samsung 990 PRO onto the board.
4. **Rack installation** — UPS, MikroTik CRS317, the server, LCD panel,
   blanks, PDU, power + SFP+ cabling.
5. **Workstation connection** — DP cable, power-on, the console wakes.

Then: **INFERENCE** (or press Enter on the monitor) runs the demo prompt
against your local model. CINEMATIC plays the closing push-in.

## Controls

- Drag orbits · scroll zooms · click a part for its spec sheet ·
  double-click to fly to it · click the monitor's prompt area to type ·
  Enter sends · STOP aborts the stream.
- The power button on the rack edge of the HUD boots the server
  (fans, POST beep, rack LCD) — available once the rack install completes.

## Sound

All foley is synthesized in WebAudio (no assets): chassis placement, screw
ratchets, socket lever, DIMM latches, PCIe seating, tray handles, PSU
insertion, RJ45/SFP+ clicks, relay, POST beep, fan bed tied to the real fan
spin state. Master / hardware / ambient mixers in SOUND ▾. Audio starts
after your first click (browser autoplay policy).

## Layout

```
src/core      engine, cameras, tweens, textures, audio, events
src/model     room, desk, chair, monitor, rack, chassis, components, netgear, lcd7
src/sim       timeline (5 scenes), power
src/ai        ollama client, telemetry store, inference orchestration
src/ui        screen UI (monitor canvas), HUD, specs
server        bridge.mjs — static + Ollama proxy + telemetry
tools         console-watch.mjs — headless CDP console/screenshot/eval harness
vendor        three.js r187 (local, offline)
```

## Verification harness

Headless Chrome via CDP (console + screenshots + eval), used to verify every
stage:

```bash
node tools/console-watch.mjs "http://localhost:8787/?j=1&ct=41.5&pause=1" shots/s2end.png
```

URL params: `j=sceneIndex` (jump, applying every earlier cue),
`ct=seconds` (run cues up to this scene time), `pause=1`, `cam=preset` or
`camX/camY/camZ/tgtX/tgtY/tgtZ`, `power=1`, `mon=1`, `demo=1`, `infer=1`,
`explode=1`.
