/**
 * Looks for straight cuts where one neighborhood ends and the next begins: takes pictures of the border in a real browser, with the page
 * standing still, and measures the longest vertical line in them within two pixels of the border.
 *
 *   node tools/seam-check.ts --url=http://localhost:5173/ [--only=0,7] [--seeds=5,8] [--most=10] [--out=tools/out/seam-]
 *
 * It needs the server of the project (`npm run dev`), and ends with an error if there is a line longer than `most` pixels of the art in every ride.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import puppeteer from 'puppeteer-core';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, ...v]) => [k, v.join('=') || '1']));
const list = (s: string | undefined, or: number[]): number[] => (s ? s.split(',').map(Number) : or);
const most = Number(opt.most ?? 10);
/** Lines with a reason, by the place that ends there: from which to which row under the road something was built. The end of the steel and the piers under the two bridges. */
const BUILT: Readonly<Record<number, readonly [number, number]>> = { 0: [4, 140], 1: [4, 140], 7: [4, 160], 8: [4, 140] };
const profile = mkdtempSync(join(tmpdir(), 'sammy-seam-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
let bad = 0;
const seen = new Map<string, number[]>();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 690, deviceScaleFactor: 1 });
  await page.goto(`${opt.url ?? 'http://localhost:5173/'}?debug`, { waitUntil: 'load', timeout: 45000 });
  await page.waitForFunction('window.__sammy', { timeout: 30000 });
  for (const stage of list(opt.only, [0])) {
    for (const seed of list(opt.seeds, [5, 8, 11])) {
      const found = (await page.evaluate(`(async () => {
        const g = window.__sammy;
        const { Autopilot } = await import('/src/player/Autopilot.ts');
        const pilot = new Autopilot();
        const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1 / 60); g.input.ride.dive = d.dive; g.input.ride.boost = false; g.session.helmets = 3; };
        g.loop.manual = true; g.store.data.rides = 20; g.hud.draw = g.hud.touchButtons = g.hud.pauseChip = () => undefined;
        g.stack.length = 0; g.input.menus = false; g.state.to('ride');
        g.begin({ mode: 'endless', seed: ${seed}, stage: ${stage}, route: null, stay: false, intro: false, auto: false, best: 0 });
        const legs = () => g.session.track.legs;
        const next = () => legs().find((q, i) => i > 0 && legs()[i - 1].stage === ${stage});
        for (let i = 0; i < 30000 && !next(); i++) g.advance(1 / 60, 60, drive);
        const edge = next().x0;
        const out = [];
        for (const at of [-14, -8, -3]) {
          for (let i = 0; i < 20000 && g.session.bike.cx < edge + at; i++) g.advance(1 / 60, 60, drive);
          g.draw(1, 1 / 60);
          const c = document.querySelector('canvas');
          const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
          const x = copy.getContext('2d'); x.drawImage(c, 0, 0);
          const l = g.renderer.layers.street;
          const k = c.width / g.renderer.viewW;
          const px = Math.round(l.X(edge * 12));
          const top = Math.round(l.Y(g.session.track.ground.y(edge) * 12)) - 30;
          const data = x.getImageData(0, 0, c.width, c.height).data;
          const tone = (cx, cy) => { const i = (Math.floor((cy + 0.5) * k) * c.width + Math.floor((cx + 0.5) * k)) * 4; return [data[i], data[i + 1], data[i + 2]]; };
          let longest = 0; let where = 0;
          for (let cx = px - 2; cx <= px + 2; cx++) {
            let run = 0;
            for (let cy = Math.max(0, top); cy < c.height / k - 1; cy++) {
              const down = cy - top - 30;
              if (down >= ${(BUILT[stage] ?? [1e6, 0])[0]} && down <= ${(BUILT[stage] ?? [1e6, 0])[1]}) { run = 0; continue; }
              const a = tone(cx - 1, cy); const b = tone(cx + 1, cy);
              run = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 54 ? run + 1 : 0;
              if (run > longest) { longest = run; where = cy - top - 30; }
            }
          }
          out.push({ at, longest, where, picture: copy.toDataURL('image/png') });
        }
        return out;
      })()`)) as { at: number; longest: number; where: number; picture: string }[];
      for (const f of found) {
        // A bird or a star in front of the border is there in one ride, a cut is there in all of them.
        const all = seen.get(`${stage} ${f.at}`) ?? [];
        seen.set(`${stage} ${f.at}`, [...all, f.longest]);
        console.log(`${stage} > ${(stage + 1) % 10}, course ${seed}, ${f.at} m: longest line ${f.longest} px${f.longest > most ? `, ends ${f.where} px under the road` : ''}`);
        if (opt.out) {
          mkdirSync(dirname(opt.out), { recursive: true });
          writeFileSync(`${opt.out}${stage}-${seed}${f.at}.png`, Buffer.from(f.picture.slice(f.picture.indexOf(',') + 1), 'base64'));
        }
      }
    }
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
for (const [at, all] of seen) {
  if (Math.min(...all) <= most) continue;
  bad++;
  console.log(`place and metre ${at}: a line of ${Math.min(...all)} px in every ride  TOO LONG`);
}
if (bad) {
  console.log(`${bad} straight cuts`);
  process.exitCode = 1;
}
