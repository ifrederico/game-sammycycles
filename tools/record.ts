/**
 * Records what the game really plays while the bot rides, as a WAV file.
 *   node tools/record.ts <out.wav> [stage] [seconds] [url]
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? 'tools/out/ride.wav';
const stage = Number(process.argv[3] ?? 0);
const seconds = Number(process.argv[4] ?? 30);
const url = process.argv[5] ?? 'http://localhost:5173/';
const profile = mkdtempSync(join(tmpdir(), 'sammy-rec-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 640, height: 360 });
  page.on('pageerror', (e) => console.log('[error]', String(e)));
  await page.goto(`${url}?debug`, { waitUntil: 'load' });
  await page.waitForFunction('window.__sammy');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyM');
  await sleep(400);
  await page.evaluate(`(async () => {
    const g = window.__sammy, A = g.audio, ctx = A.ctx;
    const code = 'registerProcessor("tap", class extends AudioWorkletProcessor { process(i) { const c = i[0]; if (c.length) this.port.postMessage([c[0].slice(), (c[1] ?? c[0]).slice()]); return true; } });';
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const tap = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2 });
    const parts = window.__parts = [];
    tap.port.onmessage = (e) => parts.push(e.data);
    A.buses.master.connect(tap); tap.connect(ctx.destination);
    const { Autopilot } = await import('/src/player/Autopilot.ts');
    const pilot = new Autopilot();
    window.__marks = [];
    const t0 = ctx.currentTime;
    const play = A.play.bind(A);
    A.play = (name, ...rest) => { window.__marks.push([+(ctx.currentTime - t0).toFixed(3), name]); return play(name, ...rest); };
    g.play('endless', { seed: 11, stage: ${stage} });
    setInterval(() => { if (g.state.now === 'ride') g.input.ride.dive = pilot.decide(g.session.bike, g.session.track, 1 / 60).dive; }, 16);
  })()`);
  await sleep(seconds * 1000);
  const { rate, count, marks } = (await page.evaluate('({ rate: window.__sammy.audio.ctx.sampleRate, count: window.__parts.length, marks: window.__marks })')) as { rate: number; count: number; marks: [number, string][] };
  const pcm = Buffer.alloc(count * 128 * 4);
  const CHUNK = 3000;
  for (let i = 0; i < count; i += CHUNK) {
    const text = (await page.evaluate(`(() => {
      const p = window.__parts.slice(${i}, ${i + CHUNK}); const a = new Int16Array(p.length * 256);
      p.forEach(([l, r], k) => { for (let j = 0; j < 128; j++) { a[(k * 128 + j) * 2] = Math.max(-1, Math.min(1, l[j])) * 32767; a[(k * 128 + j) * 2 + 1] = Math.max(-1, Math.min(1, r[j])) * 32767; } });
      const u = new Uint8Array(a.buffer); let s = ''; for (let j = 0; j < u.length; j += 8192) s += String.fromCharCode(...u.subarray(j, j + 8192)); return btoa(s);
    })()`)) as string;
    Buffer.from(text, 'base64').copy(pcm, i * 512);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
  writeFileSync(out, Buffer.concat([head, pcm]));
  const names: Record<string, number> = {};
  for (const [, n] of marks) names[n] = (names[n] ?? 0) + 1;
  console.log(out, `${((count * 128) / rate).toFixed(1)} s at ${rate} Hz`, JSON.stringify(names));
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
