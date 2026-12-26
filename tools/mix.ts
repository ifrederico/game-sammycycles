/**
 * Measures how loud music, effects and city sounds are while the bot rides.
 *   node tools/mix.ts [stage] [url]
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const stage = Number(process.argv[2] ?? 0);
const url = process.argv[3] ?? 'http://localhost:5173/';
const profile = mkdtempSync(join(tmpdir(), 'sammy-mix-'));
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
  await sleep(500);
  await page.evaluate(`(() => {
    const g = window.__sammy, A = g.audio;
    const taps = window.__taps = {};
    for (const n of ['music', 'effects', 'ambience', 'master']) {
      const a = A.ctx.createAnalyser(); a.fftSize = 32768; A.buses[n].connect(a);
      taps[n] = { a, sum: 0, n: 0, peak: 0 };
    }
    const buf = new Float32Array(32768);
    window.__read = () => { for (const t of Object.values(taps)) { t.a.getFloatTimeDomainData(buf); let s = 0, p = 0; for (let i = 0; i < buf.length; i++) { const v = buf[i]; s += v * v; const m = v < 0 ? -v : v; if (m > p) p = m; } t.sum += s / buf.length; t.n++; if (p > t.peak) t.peak = p; } };
    window.__report = () => { const o = {}; for (const n in taps) { const t = taps[n]; o[n] = (10 * Math.log10(t.sum / t.n + 1e-12)).toFixed(1) + ' rms ' + (20 * Math.log10(t.peak + 1e-9)).toFixed(1) + ' peak'; t.sum = t.n = t.peak = 0; } return o; };
  })()`);
  const listen = async (label: string, seconds: number): Promise<void> => {
    const n = Math.round(seconds / 0.7);
    for (let i = 0; i < n; i++) {
      await sleep(700);
      await page.evaluate('window.__read()');
    }
    const about = await page.evaluate('({ x: window.__sammy.session.scoring.multiplier, v: Math.round(window.__sammy.session.bike.speed), played: window.__sammy.audio.played })');
    console.log(`stage ${stage} ${label.padEnd(8)}`, JSON.stringify(await page.evaluate('window.__report()')), JSON.stringify(about));
  };
  await page.evaluate(`window.__sammy.audio.place(${stage})`);
  await listen('title', 5);
  await page.evaluate(`(async () => {
    const g = window.__sammy;
    const { Autopilot } = await import('/src/player/Autopilot.ts');
    const pilot = new Autopilot();
    g.play('endless', { seed: 11, stage: ${stage} });
    setInterval(() => { if (g.state.now === 'ride') g.input.ride.dive = pilot.decide(g.session.bike, g.session.track, 1 / 60).dive; }, 16);
  })()`);
  await listen('early', 8);
  await listen('later', 12);
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
