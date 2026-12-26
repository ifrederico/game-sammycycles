/**
 * Films the running game, with sound, while the autopilot rides. Needs ffmpeg and the dev server.
 *   node tools/film.ts <out.mp4> <stage:seed:seconds[:kind of weather[:seconds ridden before]]> … [--w=1280] [--h=720] [--url=http://localhost:5173/]
 * The first scene can also be title::<seconds>.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const plain = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=') as [string, string]));
const out = plain[0] ?? 'tools/out/ride.mp4';
const scenes = (plain.length > 1 ? plain.slice(1) : ['0:11:12']).map((s) => {
  const [stage, seed, seconds, weather, skip] = s.split(':');
  if (stage === 'title') return { title: true, stage: 0, seed: 0, seconds: Number(seconds ?? 10), weather: '', skip: 0 };
  return { title: false, stage: Number(stage), seed: Number(seed ?? 11), seconds: Number(seconds ?? 10), weather: weather ?? '', skip: Number(skip ?? 0) };
});
const profile = mkdtempSync(join(tmpdir(), 'sammy-film-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile,
  args: ['--no-first-run', '--mute-audio', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: Number(opt.w ?? 1280), height: Number(opt.h ?? 720) });
  page.on('pageerror', (e) => console.log('[error]', String(e)));
  await page.goto(`${opt.url ?? 'http://localhost:5173/'}?debug`, { waitUntil: 'load' });
  await page.waitForFunction('window.__sammy');
  // Sound may only start with a key. This one switches it off and on again.
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyM');
  await new Promise((r) => setTimeout(r, 1200));
  const frames = (await page.evaluate(`(async () => {
    const g = window.__sammy, A = g.audio;
    const { Autopilot } = await import('/src/player/Autopilot.ts');
    const pilot = new Autopilot();
    const ear = A.ctx.createMediaStreamDestination();
    A.buses.master.connect(ear);
    const eye = document.querySelector('canvas').captureStream(60);
    const tape = new MediaRecorder(new MediaStream([...eye.getVideoTracks(), ...ear.stream.getAudioTracks()]), { mimeType: 'video/webm;codecs=vp9,opus', videoBitsPerSecond: 40e6 });
    const parts = [];
    tape.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((r) => { tape.onstop = r; });
    let n = 0;
    const drive = () => {
      if (g.state.now !== 'ride' || g.session.phase !== 'riding') return;
      g.session.helmets = 3;
      const d = pilot.decide(g.session.bike, g.session.track, 1 / 60);
      g.input.ride.dive = d.dive;
      g.input.ride.boost = d.boost || (g.session.bike.boostEnergy > 0.7 && g.session.time % 6 > 3);
    };
    const look = () => {
      n++;
      drive();
      requestAnimationFrame(look);
    };
    g.store.data.rides = 9; Object.assign(g.store.data.told, { ride: true, boost: true, back: true, forward: true });
    let first = true;
    for (const s of ${JSON.stringify(scenes)}) {
      if (!first) tape.pause();
      if (!s.title) {
        g.stack.length = 0; g.input.menus = false;
        g.input.ride.lean = 0;
        g.state.to('ride');
        g.begin({ mode: 'endless', seed: s.seed, stage: s.stage, stay: true, intro: false, auto: false, best: 0 });
        if (s.weather) g.weather.reset(s.seed, s.weather, s.stage);
        A.place(s.stage);
        if (s.skip) g.advance(s.skip, 60, drive);
      }
      g.loop.manual = false;
      if (first) { look(); await new Promise((r) => setTimeout(r, 1500)); tape.start(500); n = 0; first = false; }
      else tape.resume();
      await new Promise((r) => setTimeout(r, s.seconds * 1000));
    }
    tape.stop();
    await done;
    window.__film = new Uint8Array(await new Blob(parts).arrayBuffer());
    return [n, window.__film.length];
  })()`)) as [number, number];
  const tape = Buffer.alloc(frames[1]);
  const CHUNK = 3 << 20;
  for (let i = 0; i < frames[1]; i += CHUNK) {
    const text = (await page.evaluate(`(() => { const u = window.__film.subarray(${i}, ${i + CHUNK}); let s = ''; for (let j = 0; j < u.length; j += 8192) s += String.fromCharCode(...u.subarray(j, j + 8192)); return btoa(s); })()`)) as string;
    Buffer.from(text, 'base64').copy(tape, i);
  }
  const raw = join(profile, 'ride.webm');
  writeFileSync(raw, tape);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-r', '60', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
  const total = scenes.reduce((a, s) => a + s.seconds, 0);
  console.log(out, `${total} s, ${(frames[0] / total).toFixed(1)} frames per second drawn`);
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
