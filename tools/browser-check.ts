/**
 * Plays the real game in a real browser with real key presses and touches, and reports what works.
 *
 *   npm run test:browser                          all checks, on its own dev server
 *   node tools/browser-check.ts --url=http://localhost:4173/ --only=desktop,phone
 *
 * Needs a Chrome or Chromium. Set CHROME=/path/to/chrome if it is not found.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { build, createServer, preview } from 'vite';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=') || '1']));
const only = opt.only?.split(',');
const CHROMES = [
  process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const chrome = CHROMES.find((p) => p && existsSync(p));
if (!chrome) throw new Error('No Chrome found. Set CHROME=/path/to/chrome.');

// biome-ignore lint: the page's own object, only known at run time
declare const window: any;

const results: { suite: string; name: string; ok: boolean; note: string }[] = [];
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

class Suite {
  readonly errors: string[] = [];
  readonly name: string;
  readonly page: Page;

  constructor(name: string, page: Page) {
    this.name = name;
    this.page = page;
    page.on('console', (m) => {
      if (m.type() === 'error' || (m.type() === 'warn' && /webgl|three/i.test(m.text()))) this.errors.push(m.text().slice(0, 300));
    });
    page.on('pageerror', (e) => this.errors.push(String((e as Error).stack ?? e).slice(0, 500)));
    page.on('requestfailed', (r) => {
      if (r.failure()?.errorText !== 'net::ERR_ABORTED') this.errors.push(`request failed: ${r.url()}`);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) this.errors.push(`${r.status()} ${r.url()}`);
    });
  }

  check(name: string, ok: boolean, note: string | number = ''): void {
    results.push({ suite: this.name, name, ok, note: String(note) });
    console.log(`${ok ? '  ok  ' : ' FAIL '} ${this.name}: ${name}${note !== '' ? `  (${note})` : ''}`);
  }

  async open(url: string): Promise<void> {
    await this.page.goto(`${url}?debug`, { waitUntil: 'load', timeout: 20000 });
    await this.page.waitForFunction('window.__sammy?.state.now === "title"', { timeout: 15000 });
  }

  /** Reads something from the game. */
  get<T>(expression: string): Promise<T> {
    return this.page.evaluate(`(() => { const g = window.__sammy; return ${expression}; })()`) as Promise<T>;
  }

  /** Milliseconds until something becomes true. */
  async until(expression: string, limit = 3000): Promise<number> {
    const t = performance.now();
    while (performance.now() - t < limit) {
      if (await this.get<boolean>(expression)) return Math.round(performance.now() - t);
      await wait(4);
    }
    return Infinity;
  }

  clean(): void {
    this.check('no errors in the console', this.errors.length === 0, this.errors.slice(0, 3).join(' | '));
  }
}

/** Rides with one key, the way the game teaches it: hold downhill, let go uphill, hold again to come down. */
const rideWithKeys = async (s: Suite, seconds: number): Promise<void> => {
  const t = performance.now();
  let held = false;
  while (performance.now() - t < seconds * 1000) {
    const want = await s.get<boolean>(`(() => { const b = g.session.bike; return b.mode === 'ground' ? b.slopeAngle < -0.09 : b.vy < -3.5; })()`);
    if (want !== held) {
      await (want ? s.page.keyboard.down('Space') : s.page.keyboard.up('Space'));
      held = want;
    }
    await wait(12);
  }
  if (held) await s.page.keyboard.up('Space');
};

const desktop = async (s: Suite, url: string): Promise<void> => {
  const { page } = s;
  await page.setViewport({ width: 1280, height: 720 });
  await s.open(url);
  s.check('title screen comes up', (await s.get('g.state.now')) === 'title');
  s.check('silent until something is pressed', !(await s.get<boolean>('g.audio.awake')));
  await wait(300);

  await page.keyboard.press('Space');
  const start = await s.until("g.state.now === 'ride'");
  s.check('space starts a ride', start < 1000, `${start} ms`);
  s.check('sound wakes up with the first press', (await s.until('g.audio.awake', 3000)) < 3000);

  for (const [key, sign, wheel] of [['ArrowLeft', 1, 'front'], ['ArrowRight', -1, 'back']] as const) {
    await page.keyboard.down(key);
    const up = await s.until(`g.session.bike.mode === 'ground' && g.session.bike.tip * ${sign} > 0.35`, 2500);
    s.check(`${key} pulls the ${wheel} wheel up`, up < 1000, `${up} ms`);
    await page.keyboard.up(key);
    s.check('and it comes down again', (await s.until('g.session.bike.tip === 0', 1500)) < 1500);
  }

  await page.keyboard.down('Space');
  s.check('holding space dives', await s.get('g.input.ride.dive'));
  await page.keyboard.up('Space');
  s.check('letting go stops', !(await s.get<boolean>('g.input.ride.dive')));
  await page.keyboard.down('ArrowDown');
  s.check('the down arrow dives too', await s.get('g.input.ride.dive'));
  await page.keyboard.up('ArrowDown');
  for (const [key, want] of [['ArrowLeft', -1], ['KeyA', -1], ['ArrowRight', 1], ['KeyD', 1]] as const) {
    await page.keyboard.down(key);
    s.check(`${key} leans ${want < 0 ? 'back' : 'forward'}`, (await s.get('g.input.ride.lean')) === want);
    await page.keyboard.up(key);
  }
  await page.keyboard.down('ShiftLeft');
  s.check('shift boosts', (await s.until('g.session.bike.boosting', 1500)) < 1500);
  await page.keyboard.up('ShiftLeft');

  await page.keyboard.press('KeyP');
  s.check('P pauses', (await s.get('g.state.now')) === 'pause');
  const still = await s.get<number>('g.session.bike.cx');
  await wait(250);
  s.check('nothing moves while paused', (await s.get('g.session.bike.cx')) === still);
  await page.keyboard.press('KeyP');
  s.check('P resumes', (await s.until("g.state.now === 'ride'", 800)) < 800);
  await page.keyboard.press('Escape');
  s.check('Escape pauses', (await s.get('g.state.now')) === 'pause');
  await page.keyboard.press('Escape');
  await s.until("g.state.now === 'ride'", 800);
  const muted = await s.get<boolean>('g.store.data.settings.muted');
  await page.keyboard.press('KeyM');
  s.check('M mutes', (await s.get('g.store.data.settings.muted')) === !muted);
  await page.keyboard.press('KeyM');

  // Restart, against the clock.
  await rideWithKeys(s, 1.6);
  await page.keyboard.press('KeyR');
  const again = await s.until("g.session.time < 0.4 && g.state.now === 'ride' && g.session.bike.cx < 6", 2000);
  s.check('R restarts in under a second', again < 1000, `${again} ms`);
  s.check('a restart starts from nothing', await s.get('g.session.distance < 8 && g.session.scoring.stats.stars === 0 && g.session.helmets === 3'));

  // Sixteen seconds of actual riding.
  await page.evaluate('window.__frames = []; (function f(t){ window.__frames.push(t); requestAnimationFrame(f); })(performance.now())');
  await rideWithKeys(s, 16);
  const ride = await s.get<{ d: number; v: number; p: number; ok: boolean; y: number }>(
    '({ d: g.session.distance, v: g.session.bike.speed, p: g.session.scoring.stats.perfects, ok: Number.isFinite(g.session.bike.cy), y: g.session.bike.cy - g.session.track.ground.y(g.session.bike.cx) })',
  );
  s.check('riding covers ground', ride.d > 200, `${Math.round(ride.d)} m`);
  s.check('good timing earns perfect landings', ride.p >= 1, `${ride.p} perfect`);
  s.check('Sammy is still above the road', ride.ok && ride.y > -0.5, `${ride.y.toFixed(1)} m`);
  const frames = await page.evaluate(() => {
    const f = window.__frames as number[];
    const gaps = f.slice(1).map((t: number, i: number) => t - f[i]!).sort((a: number, b: number) => a - b);
    return { fps: (1000 * (f.length - 1)) / (f[f.length - 1]! - f[0]!), p95: gaps[Math.floor(gaps.length * 0.95)]!, worst: gaps[gaps.length - 1]! };
  });
  s.check('sixty frames a second', frames.fps > 56, `${frames.fps.toFixed(1)} fps, 95% of frames under ${frames.p95.toFixed(1)} ms`);
  s.check('sounds play', (await s.get<number>('g.audio.played')) > 5, `${await s.get('g.audio.played')} effects`);
  s.check('music plays', (await s.until('g.audio.songs.some((x) => x.stems && !x.dying)', 5000)) < 5000);

  // A mouse that happens to lie on START OVER has not chosen it.
  await page.keyboard.press('KeyP');
  await wait(250);
  const at = await s.get<[number, number]>("(() => { const o = g.ui.hots.find((h) => h.id === 'row:again'); return [((o.x + o.w / 2) / g.ui.w) * innerWidth, ((o.y + o.h / 2) / g.ui.h) * innerHeight]; })()");
  await page.keyboard.press('KeyP');
  await wait(250);
  await page.mouse.move(...at);
  await wait(100);
  await page.keyboard.press('KeyP');
  await wait(250);
  await page.keyboard.press('Space');
  await wait(400);
  s.check('a resting mouse picks nothing', (await s.get('g.state.now')) === 'ride' && (await s.get<number>('g.session.distance')) > 200);
  await page.keyboard.press('KeyF');
  if ((await s.until('document.fullscreenElement !== null', 1500)) < 1500) {
    await page.keyboard.press('Escape');
    s.check('Escape in full screen pauses', (await s.until("g.state.now === 'pause'", 1500)) < 1500);
    if ((await s.get('document.fullscreenElement !== null'))) await page.keyboard.press('KeyF');
    await wait(300);
    await s.get('g.resume()');
  }

  // Three falls and out.
  await page.evaluate('window.__sammy.session.helmets = 1; window.__sammy.session.bike.crash("impact")');
  s.check('the last fall ends the ride', (await s.until("g.state.now === 'over'", 6000)) < 6000);
  const best = await s.get<number>('g.store.data.best.endless.distance');
  s.check('the record is kept', best > 200, `${Math.round(best)} m`);
  await wait(500);
  await page.keyboard.press('Space');
  const retry = await s.until("g.state.now === 'ride' && g.session.time < 1", 2000);
  s.check('space rides again in under a second', retry < 1000, `${retry} ms`);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction('window.__sammy?.state.now === "title"', { timeout: 15000 });
  s.check('the record survives a reload', Math.abs((await s.get<number>('g.store.data.best.endless.distance')) - best) < 1);
  s.clean();
};

const phone = async (s: Suite, url: string): Promise<void> => {
  const { page } = s;
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await s.open(url);
  await wait(300);
  await page.touchscreen.tap(195, 430);
  s.check('a tap starts a ride', (await s.until("g.state.now === 'ride'", 1500)) < 1500);
  await wait(400);
  const finger = await page.touchscreen.touchStart(200, 400);
  s.check('a finger anywhere dives', await s.get('g.input.ride.dive'));
  await finger.end();
  s.check('lifting it stops', !(await s.get<boolean>('g.input.ride.dive')));
  const boost = await page.touchscreen.touchStart(362, 806);
  s.check('the boost button boosts', (await s.get<boolean>('g.input.ride.boost')) && !(await s.get<boolean>('g.input.ride.dive')));
  await boost.end();
  // The wheel buttons are there from the first ride on, and do what they show from the first ride on.
  s.check('the wheel buttons are there in the first ride', await s.get('g.input.zones.length === 4'));
  const corner = await page.touchscreen.touchStart(52, 790);
  s.check('holding one is not the big press as well', (await s.until('g.input.held.has("back") && g.session.input.lean === -1', 500)) < 500 && !(await s.get<boolean>('g.session.input.dive')));
  await corner.end();
  for (let i = 0; i < 5; i++) await page.touchscreen.tap(200, 300);
  for (const [x, lean] of [[52, -1], [144, 1]] as const) {
    const wheel = await page.touchscreen.touchStart(x, 790);
    s.check(`the ${lean < 0 ? 'first' : 'second'} wheel button leans ${lean < 0 ? 'back' : 'forward'}`, (await s.get<number>('g.input.ride.lean')) === lean && !(await s.get<boolean>('g.input.ride.dive')));
    s.check('and lifts the wheel', (await s.until(`g.session.bike.tip * ${-lean} > 0.3`, 2500)) < 2500);
    await wheel.end();
    await s.until('g.session.bike.tip === 0', 1000);
  }
  const slide = await page.touchscreen.touchStart(52, 830);
  await slide.move(144, 830);
  s.check('a thumb slides from one wheel button to the other, down to the edge of the glass', (await s.get<number>('g.input.ride.lean')) === 1);
  await slide.end();
  s.check('and lets go of both', (await s.get<number>('g.input.ride.lean')) === 0 && (await s.get<number>('g.input.held.size')) === 0);
  s.check('the page never scrolls', (await page.evaluate('scrollX + scrollY + document.documentElement.scrollTop')) === 0);
  await page.touchscreen.tap(374, 20);
  s.check('the pause button pauses', (await s.until("g.state.now === 'pause'", 500)) < 500);
  await wait(300);
  const press = async (id: string): Promise<void> => {
    const [x, y] = await s.get<[number, number]>(`(({ x, y, w, h }) => [((x + w / 2) * innerWidth) / g.ui.w, ((y + h / 2) * innerHeight) / g.ui.h])(g.ui.hots.find((o) => o.id === '${id}'))`);
    await page.touchscreen.tap(x, y);
  };
  await press('row:resume');
  s.check('tapping KEEP RIDING resumes', (await s.until("g.state.now === 'ride'", 800)) < 800);

  // The other picture on the title, there and back again.
  await s.get('(g.quit(), 0)');
  await s.until("g.state.now === 'title'", 1500);
  await wait(300);
  await press('rideout');
  s.check('a tap on New York rides out', (await s.until("g.state.now === 'ride' && g.tour?.phase === 'ride'", 12000)) < 12000);
  await page.touchscreen.tap(374, 20);
  await s.until("g.state.now === 'pause'", 500);
  await wait(300);
  await press('row:quit');
  s.check('and leads back to the title', (await s.until("g.state.now === 'title' && !g.tour", 1500)) < 1500);
  await wait(300);
  await press('endless');
  await s.until("g.state.now === 'ride' && !g.tour", 1500);

  // A thumb pushing the page must not switch anything on its way.
  await page.setViewport({ width: 667, height: 320, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await wait(300);
  await s.get("(g.pause(), g.go('settings'))");
  await wait(300);
  const kept = await s.get<string>('JSON.stringify(g.store.data.settings)');
  const push = await page.touchscreen.touchStart(420, 250);
  for (let i = 1; i <= 10; i++) {
    await push.move(420, 250 - i * 14);
    await wait(16);
  }
  await push.end();
  await wait(200);
  s.check('the settings are all in sight on a low phone', await s.get('g.ui.hots.slice(0, g.ui.hotCount).filter((o) => o.id.startsWith("row:") && o.y + o.h <= g.ui.h).length >= 6'));
  s.check('and a swipe across them picks nothing', (await s.get<string>('JSON.stringify(g.store.data.settings)')) === kept && (await s.get('g.top === g.screens.settings')));
  await s.get('(g.back(), g.resume())');
  s.check('sound was allowed by a touch', await s.get<boolean>('g.audio.awake'));

  // The results take the upper two thirds of a phone held upright. The replay may begin a second later, and shows him there as well.
  await page.setViewport({ width: 390, height: 700, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await wait(300);
  if ((await s.get('g.state.now')) === 'pause') await s.get('g.resume()');
  await page.evaluate('window.__sammy.session.helmets = 1; window.__sammy.session.bike.crash("impact")');
  await s.until("g.state.now === 'over'", 6000);
  await wait(400);
  const he = await s.get<number>('g.anchor.y / g.ui.h');
  s.check('after the last fall he can be seen below the results', he > 0.76 && he < 0.95, `${Math.round(he * 100)}% down the window`);
  await page.touchscreen.tap(140, 200);
  await s.until("g.state.now === 'ride' && g.session.time < 1", 1500);
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await wait(300);
  s.check('turning the phone keeps the ride going', await s.get<boolean>("(g.state.now === 'ride' || g.state.now === 'pause') && g.renderer.outW > g.renderer.outH"));
  if ((await s.get('g.state.now')) === 'pause') await s.get('g.resume()');
  await page.evaluate('window.__sammy.session.helmets = 1; window.__sammy.session.bike.crash("impact")');
  await s.until("g.state.now === 'over'", 6000);
  await wait(500);
  await page.touchscreen.tap(140, 200);
  const again = await s.until("g.state.now === 'ride' && g.session.time < 1", 1500);
  s.check('after a run, a touch anywhere rides again', again < 1000, `${again} ms`);
  s.clean();
};

const sizes = async (s: Suite, url: string): Promise<void> => {
  const { page } = s;
  await page.setViewport({ width: 1280, height: 720 });
  await s.open(url);
  await s.get("g.play('endless', { seed: 11 })");
  await wait(600);
  for (const [w, h, d] of [[1920, 1080, 1], [1024, 768, 2], [768, 1024, 2], [320, 568, 2], [2560, 1080, 1], [3440, 1440, 1], [640, 360, 1], [1512, 860, 2]] as const) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: d });
    await wait(180);
    const v = await page.evaluate(() => {
      const g = window.__sammy;
      const c = document.querySelector('canvas')!;
      const r = c.getBoundingClientRect();
      return { w: r.width, h: r.height, vw: g.renderer.viewW, vh: g.renderer.viewH, gl: g.renderer.gl.getContext().getError() as number, state: g.state.now as string };
    });
    const ok = Math.abs(v.w - w) < 2 && Math.abs(v.h - h) < 2 && v.gl === 0 && v.vh >= 180 && v.vw >= 180 && Math.abs(v.vw / v.vh - w / h) < 0.05;
    s.check(`fills ${w}×${h} at ${d}×`, ok, `${v.vw}×${v.vh} art pixels${v.gl ? `, GL error ${v.gl}` : ''}`);
  }
  s.clean();
};

/** Shown inside somebody else's page, which keeps a round button in the bottom right corner. Nothing to press may lie under it. */
const framed = async (s: Suite, url: string): Promise<void> => {
  const { page } = s;
  const src = url + (url.includes('?') ? '&' : '?') + 'debug';
  // What is typed stays in the page around it until somebody clicks into the game, and as long the title must not ask for a key.
  await page.setViewport({ width: 1055, height: 870 });
  await page.setContent(`<style>*{margin:0;border:0}iframe{position:fixed;inset:40px 0 0;width:100%;height:830px}</style><input autofocus><iframe src="${src}"></iframe>`);
  const inner = await page.waitForFrame((f) => f.url().startsWith(url), { timeout: 8000 });
  await inner.waitForFunction('window.__sammy?.state.now === "title"', { timeout: 15000 });
  const now = (what: string): Promise<unknown> => inner.evaluate(`(() => { const g = window.__sammy; return ${what}; })()`);
  await page.focus('input');
  await page.keyboard.press('Space');
  await wait(300);
  s.check('without the keyboard it does not ask for a key', (await now('g.ui.typed')) === false && (await now('g.state.now')) === 'title');
  s.check('and leaves it to the page around it', (await page.evaluate(() => document.querySelector('input')!.value)) === ' ');
  const gear = (await now("(() => { const o = g.ui.hots.find((h) => h.id === 'settings'); const k = innerWidth / g.ui.w; return { x: (o.x + o.w / 2) * k, y: (o.y + o.h / 2) * k + 40 }; })()")) as { x: number; y: number };
  await page.mouse.click(gear.x, gear.y);
  await wait(300);
  await page.keyboard.press('Escape');
  await wait(300);
  s.check('a click brings it, and then it does', (await now('g.ui.typed')) === true && (await now('g.top === g.screens.title')) === true);
  await page.keyboard.press('Space');
  await inner.waitForFunction('window.__sammy.state.now === "ride"', { timeout: 3000 });
  for (const [name, w, h, touch] of [['window', 1055, 870, false], ['wide', 1280, 720, false], ['small', 640, 400, false], ['upright', 390, 700, true], ['narrow', 320, 560, true], ['sideways', 760, 340, true]] as const) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
    await page.setContent(`<style>*{margin:0;border:0}iframe{position:fixed;inset:0;width:100%;height:100%}b{position:fixed;right:14px;bottom:14px;width:44px;height:44px;border-radius:50%;background:#fff;opacity:.9}</style><iframe src="${src}"></iframe><b></b>`);
    const frame = await page.waitForFrame((f) => f.url().startsWith(url), { timeout: 8000 });
    await frame.waitForFunction('window.__sammy?.state.now === "title"', { timeout: 15000 });
    const under: string[] = [];
    const look = async (screen: string, show: string, seconds = 1.2): Promise<void> => {
      await frame.evaluate(`(() => { const g = window.__sammy; g.loop.manual = true; g.ui.touch = ${touch}; ${show}; g.advance(${seconds}); })()`);
      const found = await frame.evaluate((mine: boolean) => {
        const { ui, state } = window.__sammy;
        const k = innerWidth / ui.w;
        const x0 = (innerWidth - 58) / k;
        const y0 = (innerHeight - 58) / k;
        const over = ui.hots.slice(0, ui.hotCount).filter((o: { x: number; y: number; w: number; h: number }) => o.x + o.w > x0 && o.y + o.h > y0).map((o: { id: string }) => o.id) as string[];
        // The button itself, as it is drawn.
        if (mine && state.now === 'ride' && ui.thumb.x + 21 > x0 && ui.thumb.y + 21 > y0) over.push('boost');
        return over;
      }, touch);
      for (const id of found) under.push(`${screen}: ${id}`);
      await page.screenshot({ path: `tools/out/framed-${name}-${screen}.png` });
    };
    await look('title', 'g.quit()');
    await look('settings', "g.go('settings')");
    await look('locker', "g.back(); g.go('locker')");
    await look('album', "g.back(); g.go('album')");
    await look('ride', "g.play('endless', { seed: 11 })");
    await look('pause', 'g.pause()');
    await look('results', 'g.resume(); g.session.helmets = 1; g.session.bike.crash("impact")', 8);
    await look('rideout', 'g.rideOut()', 4);
    await look('rideout-pause', 'g.pause()');
    await look('river', 'g.resume(); g.tour.phase = "over"', 2.5);
    s.check(`leaves the corner to the page around it, ${name}`, under.length === 0, under.length ? `under the button: ${under.join(', ')}` : `${w}×${h}`);
  }
  s.clean();
};

/** A long ride through every neighbourhood and into the second lap, watching memory. */
const long = async (s: Suite, url: string): Promise<void> => {
  const { page } = s;
  await page.setViewport({ width: 960, height: 540 });
  await s.open(url);
  const cdp = await page.createCDPSession();
  const heap = async (): Promise<number> => {
    await cdp.send('HeapProfiler.collectGarbage');
    return ((await cdp.send('Runtime.getHeapUsage')) as { usedSize: number }).usedSize / 1e6;
  };
  await page.evaluate(`(async () => {
    const g = window.__sammy;
    g.loop.manual = true;
    g.play('endless', { seed: 5, stage: 0 });
    g.advance(0.5);
    // The built game has no single source files. There a simple thumb has to do.
    const dev = document.querySelector('script[src^="/src/"]') !== null;
    const pilot = dev ? new (await import('/src/player/Autopilot.ts')).Autopilot() : null;
    window.__ride = (seconds) => g.advance(seconds, 30, () => {
      const b = g.session.bike;
      g.session.helmets = 3;
      g.input.ride.dive = pilot ? pilot.decide(b, g.session.track, 1 / 30).dive : b.mode === 'ground' ? b.slopeAngle < -0.09 : b.vy < -3.5;
    });
  })()`);
  const snap = (): Promise<{ textures: number; geometries: number; programs: number; km: number; stage: number }> =>
    s.get('({ textures: g.renderer.gl.info.memory.textures, geometries: g.renderer.gl.info.memory.geometries, programs: g.renderer.gl.info.programs.length, km: g.session.distance / 1000, stage: g.session.stage })');
  for (let i = 0; i < 8; i++) await page.evaluate('window.__ride(20)');
  const h0 = await heap();
  const a = await snap();
  for (let i = 0; i < 16; i++) await page.evaluate('window.__ride(20)');
  const h1 = await heap();
  const b = await snap();
  s.check('rides on for kilometres', b.km > a.km + 4, `${a.km.toFixed(1)} → ${b.km.toFixed(1)} km`);
  s.check('memory stays level', h1 - h0 < 8, `${h0.toFixed(1)} → ${h1.toFixed(1)} MB`);
  s.check('no textures or meshes pile up', b.textures <= a.textures && b.geometries <= a.geometries && b.programs <= a.programs + 1, `${b.textures} textures, ${b.geometries} meshes, ${b.programs} programs`);
  s.clean();
};

/** Builds the game, opens it once, pulls the plug on the server and plays on. */
const offline = async (s: Suite): Promise<void> => {
  const { page } = s;
  const outDir = 'tools/out/check';
  // The dev server of the other suites has put this process in development mode; players get the other one.
  const mode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  await build({ mode: 'production', logLevel: 'error', build: { outDir, emptyOutDir: true } });
  process.env.NODE_ENV = mode;
  const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 4199, strictPort: false } });
  const home = server.resolvedUrls!.local[0]!;
  await page.setViewport({ width: 960, height: 540 });
  await page.evaluateOnNewDocument(() => {
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data === 'offline-ready') window.__stored = true;
    });
  });
  await s.open(home);
  s.check('the built game runs', (await s.get('g.state.now')) === 'title');
  await page.waitForFunction('window.__stored', { timeout: 20000 });
  const kept = (await page.evaluate(async () => {
    const c = await caches.open((await caches.keys())[0]!);
    return (await c.keys()).length;
  })) as number;
  s.check('everything is stored for later', kept > 100, `${kept} files`);
  await new Promise<void>((done) => {
    server.httpServer.close(() => done());
    if ('closeAllConnections' in server.httpServer) server.httpServer.closeAllConnections();
  });
  const gone = await fetch(home).then(() => false, () => true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction('window.__sammy?.state.now === "title"', { timeout: 6000 });
  s.check('starts again without a server', gone && (await s.get('g.state.now')) === 'title');
  await page.keyboard.press('Space');
  await s.until("g.state.now === 'ride'", 2000);
  // It is this browser's first ride, and that begins with a run-up on the level.
  await rideWithKeys(s, 4.5);
  s.check('rides without a server', (await s.get<number>('g.session.distance')) > 15, `${Math.round(await s.get<number>('g.session.distance'))} m`);
  s.check('plays music without a server', (await s.until('g.audio.songs.some((x) => x.stems && !x.dying)', 5000)) < 5000);
  s.clean();
};

const SUITES: Record<string, (s: Suite, url: string) => Promise<void>> = { desktop, phone, sizes, framed, long, offline };

let url = opt.url ?? '';
let close = async (): Promise<void> => {};
if (!url) {
  const server = await createServer({ logLevel: 'error', server: { port: 5199, strictPort: false } });
  await server.listen();
  url = server.resolvedUrls!.local[0]!;
  close = () => server.close();
}
const profile = mkdtempSync(join(tmpdir(), 'sammy-check-'));
mkdirSync('tools/out', { recursive: true });
const browser: Browser = await puppeteer.launch({
  executablePath: chrome, headless: true, userDataDir: profile,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
});
try {
  // Each suite in its own private window, so saved games do not mix. Timing-sensitive ones run alone.
  for (const group of [['desktop'], ['phone', 'sizes'], ['framed'], ['long'], ['offline']]) {
    await Promise.all(
      group.filter((n) => !only || only.includes(n)).map(async (n) => {
        const ctx = await browser.createBrowserContext();
        const s = new Suite(n, await ctx.newPage());
        try {
          await SUITES[n]!(s, url);
        } catch (e) {
          s.check('finished', false, String((e as Error).message ?? e).slice(0, 300));
          for (const line of s.errors.slice(0, 6)) console.log('         ', line);
          await s.page.screenshot({ path: `tools/out/fail-${n}.png` }).catch(() => {});
        }
        await ctx.close();
      }),
    );
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
  await close();
}
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length} of ${results.length} checks passed.`);
process.exit(bad.length ? 1 : 0);
