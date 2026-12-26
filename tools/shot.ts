/**
 * Takes screenshots of the running game in a clean headless Chrome.
 *   node tools/shot.ts <out-prefix> "<js>" [--w=1280] [--h=720] [--dpr=1] [--slow=4] [--query=debug] [--url=http://localhost:5173/]
 * The script runs in the page with `g` (the game) and `shot(name)` available.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import puppeteer from 'puppeteer-core';

const [out, script] = process.argv.slice(2);
const opt = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=') || '1']));
const profile = mkdtempSync(join(tmpdir(), 'sammy-shot-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  userDataDir: profile,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: Number(opt.w ?? 1280), height: Number(opt.h ?? 720), deviceScaleFactor: Number(opt.dpr ?? 1), hasTouch: opt.touch === '1', isMobile: opt.touch === '1' });
  page.on('console', (m) => console.log(`[${m.type()}]`, m.text().slice(0, 600)));
  // A page that breaks before it is up will not come up any more: no use waiting for it.
  const broken = new Promise<never>((_, no) => page.on('pageerror', (e) => {
    console.log('[error]', String((e as Error).stack ?? e).slice(0, 900));
    no(new Error('The page is broken.'));
  }));
  broken.catch(() => {});
  await page.goto(`${opt.url ?? 'http://localhost:5173/'}?${opt.query ?? 'debug'}`, { waitUntil: 'load', timeout: 45000 });
  await Promise.race([page.waitForFunction('window.__sammy', { timeout: 30000 }), broken]);
  // As on a slower phone: the processor alone, not the graphics.
  if (opt.slow) await page.emulateCPUThrottling(Number(opt.slow));
  mkdirSync(dirname(out!), { recursive: true });
  let n = 0;
  await page.exposeFunction('__save', async (name: string) => {
    const file = `${out}${name || n++}.png`;
    writeFileSync(file, await page.screenshot({ type: 'png' }));
    console.log('saved', file);
  });
  // A picture made in the page itself, such as a strip of several frames.
  await page.exposeFunction('__write', (name: string, url: string) => writeFileSync(`${out}${name}.png`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')));
  const res = await page.evaluate(`(async () => { const g = window.__sammy; const shot = async (n) => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await window.__save(n ?? ''); }; const wait = (ms) => new Promise(r => setTimeout(r, ms)); ${script} })()`);
  if (res !== undefined) console.log(JSON.stringify(res));
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
