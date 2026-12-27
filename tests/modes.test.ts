import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Atlas } from '../src/art/Atlas.ts';
import { BIG, TINY, textWidth } from '../src/art/Font.ts';
import { GAME } from '../src/game/GameConfig.ts';
import type { ModeId } from '../src/game/GameModes.ts';
import type { Box } from '../src/ui/Menu.ts';
import type { RideOut } from '../src/rideout/RideOut.ts';
import type { Shell } from '../src/ui/Screen.ts';
import { drawAvenue } from '../src/ui/AvenueArt.ts';
import { besideTitle, titlePlan } from '../src/ui/TitlePlan.ts';
import { Ui, type Hot } from '../src/ui/Ui.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

const run = promisify(execFile);

/** What a player would call the rides that are gone. */
const THEIRS = /COURIER|DAILY|TIME ATTACK|GHOST|PACKAGE|DELIVER|LINZER|TRAIN|MEDAL|MISSIONS|FREE RIDE|NO CLOCK/i;

/** The game's menus and book. */
const load = async () => {
  const [title, screens, results, river, progression, storage, session] = await Promise.all([
    import('../src/ui/TitleScreen.ts'), import('../src/ui/Screens.ts'), import('../src/ui/GameOver.ts'), import('../src/ui/AtTheRiver.ts'),
    import('../src/systems/Progression.ts'), import('../src/systems/Storage.ts'), import('../src/game/Session.ts'),
  ]);
  return { ...title, ...screens, ...results, ...river, ...progression, ...storage, ...session };
};
type Loaded = Awaited<ReturnType<typeof load>>;

const memory = (saved?: object): globalThis.Storage => {
  const m = new Map<string, string>(saved ? [[GAME.saveKey, JSON.stringify({ version: 1, ...saved })]] : []);
  return {
    get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(k) ?? null, key: (i) => [...m.keys()][i] ?? null, removeItem: (k) => void m.delete(k), setItem: (k, v) => void m.set(k, v),
  };
};

/** Somebody who has done everything there was to do in the rides that are gone, and nothing else. */
const VETERAN = {
  lastMode: 'courier', rides: 90,
  courier: { bread: { medal: 3, left: 51 }, river: { medal: 1, left: 12 }, lunch: { medal: 2, left: 30 } },
  missions: { linzer: { medal: 3, best: 24, of: 24 }, beach: { medal: 2, best: 6 } },
  daily: [{ key: '2026-12-23', attempts: 2, best: 3100 }, { key: '2026-12-22', attempts: 1, best: 900 }, { key: '2026-12-20', attempts: 4, best: 1500 }],
  best: { endless: { distance: 0, score: 0 }, attack: { distance: 2350, score: 9000 }, daily: { distance: 3100, score: 12000 } },
  goals: { courier1: 5, courier3: 6, opening: 7, attack: 8, daily: 9 },
  settings: { ghost: false },
  look: { bike: 'cyan', frame: 'bmx', wheels: 'mag', jacket: 'satin', helmet: 'classic', bag: 'mail', hair: 'chestnut' },
};

/** A screen of paper: whatever is printed on it, or read out, can be read again. */
const hold = (g: Loaded, saved?: object, size: { w: number; h: number; touch?: boolean } = { w: 227, h: 407 }) => {
  const store = new g.Storage(memory(saved));
  const session = new g.Session();
  const lines: string[] = [];
  const done: string[] = [];
  let hots: Hot[] = [];
  const say = (text: string): number => {
    lines.push(text);
    return textWidth(BIG, text);
  };
  const b: object = new Proxy({}, { get: () => () => b });
  const quiet = (): number => 0;
  const ui = {
    b, corner: 0, inset: { l: 0, t: 0, r: 0, b: 0 }, touch: true, still: true, mono: false, time: 0, mx: -1, my: -1, ...size, portrait: size.w < size.h,
    has: () => ({ w: 14, h: 14 }), hot: (id: string, x: number, y: number, w: number, h: number) => (hots.push({ id, x, y, w, h }), false), wrap: (t: string) => [t], blink: () => true,
    type: say, fine: say, say, small: say, spaced: say, bullet: (_x: number, _y: number, _c: number, ch: string) => say(ch),
    rect: quiet, plate: quiet, icon: quiet, stamp: quiet, photo: quiet, bar: quiet, dim: quiet, leave: quiet,
  } as unknown as Ui;
  const shell = {
    ui, store, session, progress: new g.Progression(store), encore: { ready: false, watching: false },
    calm: () => false, play: (mode: ModeId) => done.push(`play ${mode}`), go: (id: string) => done.push(`go ${id}`), announce: say,
    tour: null, moor: () => {}, anchor: { x: 60, y: 250 }, span: { top: 170, bottom: 260 },
    ...Object.fromEntries(['rideOut', 'again', 'resume', 'quit', 'back', 'settingsChanged', 'lookChanged', 'erase', 'toggleMute', 'toggleFullscreen', 'sound'].map((k) => [k, () => (k === 'sound' ? 0 : done.push(k))])),
  } as unknown as Shell;
  const show = (screen: { draw(ui: Ui, dt: number): void }, seconds = 1): Hot[] => {
    hots = [];
    screen.draw(ui, seconds);
    return hots;
  };
  return { shell, store, lines, done, show };
};

let g: Loaded;
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', { fullscreenEnabled: false });
  g = await load();
});

describe('What is on offer', () => {
  it('plays differently, each in its own way', () => {
    expect(g.CHOICES.map((m) => m.id)).toEqual(['endless', 'rideout']);
    // Two rides, two cities, and both hang there as pictures.
    expect(g.CHOICES.map((m) => m.card.city)).toEqual(['SAN FRANCISCO', 'NEW YORK']);
  });

  it('is one tap away, all of it', () => {
    for (const [id, to] of [['endless', 'play endless'], ['rideout', 'rideOut']] as const) {
      const { shell, store, done, show } = hold(g);
      const title = new g.TitleScreen(shell);
      title.open();
      const spot = show(title).find((o) => o.id === id)!;
      // A thumb needs about 44 pixels of the page, which are 26 of these.
      expect(spot.h, id).toBeGreaterThanOrEqual(26);
      title.tap(id);
      expect(done).toEqual([to]);
      // The next visit begins with it.
      expect(store.data.lastMode).toBe(id);
      const next = new g.TitleScreen(shell);
      next.open();
      next.press('ok');
      expect(done[1]).toBe(to);
    }
  });

  it('can be reached with the arrow keys from anywhere, and so can the tools', () => {
    for (const size of [{ w: 227, h: 407 }, { w: 480, h: 270, touch: false }]) {
      const reach = (path: readonly string[]): string => {
        const { shell, done } = hold(g, undefined, size);
        const title = new g.TitleScreen(shell);
        title.open();
        for (const p of path) title.press(p as 'up');
        title.press('ok');
        return done[done.length - 1]!;
      };
      const seen = new Map<string, number>();
      let paths: string[][] = [[]];
      for (let n = 0; n < 5; n++) {
        for (const p of paths) if (!seen.has(reach(p))) seen.set(reach(p), n);
        paths = paths.flatMap((p) => ['left', 'right', 'up', 'down'].map((k) => [...p, k]));
      }
      expect([...seen.keys()].sort()).toEqual(['go album', 'go locker', 'go settings', 'play endless', 'rideOut', 'toggleMute']);
      expect(seen.get('play endless')).toBe(0);
      expect(seen.get('rideOut')).toBe(1);
      expect(seen.get('go locker')).toBeLessThanOrEqual(2);
      // And back again: from the tools to what was lit before, and all the way round to one of the pictures.
      expect(reach(['up', 'down'])).toBe('play endless');
      expect(reach(['right', 'up', 'down'])).toBe('rideOut');
      expect(reach(size.w < size.h ? ['down', 'down', 'down'] : ['down', 'down'])).toBe('play endless');
    }
  });

  it('has a place for everything on every window', () => {
    const { h: high, w: wide } = { w: 169, h: 71 };
    const modes = g.CHOICES;
    for (const [w, h] of [[227, 407], [227, 491], [186, 326], [186, 279], [288, 384], [442, 198], [491, 227], [388, 186], [330, 186], [330, 135], [480, 270], [346, 285], [372, 233], [640, 270]] as const) {
      for (const corner of [0, 20, 35]) {
        for (const inset of [{ l: 0, t: 0, r: 0, b: 0 }, w < h ? { l: 0, t: 27, r: 0, b: 20 } : { l: 27, t: 0, r: 27, b: 12 }]) {
          // Phones that small have no notch, and the lowest window of all has its corner to itself.
          if ((inset.b && Math.min(w, h) < 190) || (h === 135 && corner)) continue;
          const name = `${w}×${h}, corner ${corner}, home bar ${inset.b}`;
          const p = titlePlan({ w, h, corner, inset }, modes, 4);
          const tools = Array.from({ length: 4 }, (_, i): Box => ({ x: p.tools.x + i * p.tools.step - 10, y: p.tools.y - 10, w: 21, h: 21 }));
          const sign: Box = { x: p.name.x - wide / 2, y: p.name.y, w: wide, h: high + (p.name.line ? 18 : 0) };
          const things = [...p.spots, ...tools];
          expect(p.spots).toHaveLength(modes.length);
          for (const o of [...things, sign]) {
            expect(o.x, name).toBeGreaterThanOrEqual(inset.l);
            expect(o.y, name).toBeGreaterThanOrEqual(inset.t);
            expect(o.x + o.w, name).toBeLessThanOrEqual(w - inset.r);
            expect(o.y + o.h, name).toBeLessThanOrEqual(h - inset.b);
          }
          const apart = (a: Box, b: Box): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          things.forEach((a, i) => things.slice(i + 1).forEach((b) => expect(apart(a, b), name).toBe(true)));
          for (const o of p.spots) expect(apart(o, sign), name).toBe(true);
          // The corner belongs to the page around the game.
          for (const o of things) expect(apart(o, { x: w - inset.r - corner, y: h - inset.b - corner, w: corner, h: corner }), name).toBe(true);
          p.spots.forEach((o, i) => {
            const m = modes[i]!;
            for (const words of [m.card.what, m.card.city]) expect(textWidth(BIG, words) + 9, `${words}, ${name}`).toBeLessThanOrEqual(o.w);
          });
          // Whoever rides behind it stays in the picture: above the block on a tall phone, to the left of it elsewhere.
          if (w > h && !inset.l) expect(p.spots[0]!.x, name).toBeGreaterThan(w * besideTitle(w) + 18);
          if (w < h) expect(p.spots[0]!.y - (sign.y + sign.h), name).toBeGreaterThan(45);
        }
      }
    }
  });

  it('hangs there as large as the window allows', () => {
    const share = (w: number, h: number): number => {
      const p = titlePlan({ w, h, corner: 0, inset: { l: 0, t: 0, r: 0, b: 0 } }, g.CHOICES, 4);
      return p.spots.reduce((sum, o) => sum + (o.w - 4) * p.photo, 0) / (w * h);
    };
    // A third of a phone held upright are the two pictures, and a seventh of everything else.
    for (const [w, h] of [[227, 407], [218, 360], [227, 491]] as const) expect(share(w, h), `${w}×${h}`).toBeGreaterThan(0.29);
    for (const [w, h] of [[442, 198], [480, 270], [346, 285]] as const) expect(share(w, h), `${w}×${h}`).toBeGreaterThan(0.14);
    // Two below each other where it is tall, two side by side where it is wide.
    const spots = (w: number, h: number) => titlePlan({ w, h, corner: 0, inset: { l: 0, t: 0, r: 0, b: 0 } }, g.CHOICES, 4).spots;
    expect(new Set(spots(227, 407).map((o) => o.x)).size).toBe(1);
    expect(new Set(spots(442, 198).map((o) => o.y)).size).toBe(1);
  });

  it('puts the pause where Sammy is not, and beside the button of the page around the game', () => {
    // How high and how low he comes on these phones in a ride through the hills.
    for (const [w, h, high, low] of [[186, 330, 124, 243], [218, 360, 92, 245], [209, 372, 107, 257], [227, 407, 127, 292], [227, 491, 203, 363]] as const) {
      for (const corner of [0, 35]) {
        const { shell, show } = hold(g, undefined, { w, h });
        Object.assign(shell.ui, { corner });
        const menu = new g.PauseMenu(shell);
        for (let y = high; y <= low; y += 3) {
          Object.assign(shell.anchor, { y });
          const rows = show(menu);
          const at = `${w}x${h}, he is at ${y}, corner ${corner}`;
          const { box } = menu as unknown as { box: { x: number; y: number; w: number; h: number } };
          expect(Math.min(box.y + box.h, y + 14) - Math.max(box.y, y - 26), at).toBeLessThanOrEqual(0);
          expect(box.y, at).toBeGreaterThanOrEqual(0);
          expect(box.y + box.h, at).toBeLessThanOrEqual(h);
          expect(rows.length, at).toBeGreaterThanOrEqual(4);
          for (const r of rows) expect(r.x + r.w <= w - corner || r.y + r.h <= h - corner, `${r.id} on ${at}`).toBe(true);
        }
      }
    }
  });

  it('keeps the pause off him in New York as well, with what he holds, up on one wheel and in the air', () => {
    const { ride } = rideOut(SKILLS.beginner!, 5);
    // The highest and the lowest he and his weapon came on these phones, on the road and off it.
    for (const [w, h, spans] of [
      [186, 330, [[168, 283], [142, 263], [122, 227], [83, 196]]],
      [227, 407, [[208, 348], [178, 325], [149, 280], [104, 242]]],
    ] as const) {
      for (const corner of [0, 35]) {
        for (const [top, bottom] of spans) {
          const { shell, show } = hold(g, undefined, { w, h });
          Object.assign(shell, { tour: ride, span: { top, bottom } });
          Object.assign(shell.ui, { corner });
          const menu = new g.PauseMenu(shell);
          const rows = show(menu);
          const { box } = menu as unknown as { box: Box };
          const at = `${w}x${h}, from ${top} to ${bottom}, corner ${corner}`;
          expect(Math.min(box.y + box.h, bottom) - Math.max(box.y, top), at).toBeLessThanOrEqual(0);
          for (const r of rows) expect(r.x + r.w <= w - corner || r.y + r.h <= h - corner, `${r.id} at ${at}`).toBe(true);
        }
      }
    }
  });

  it('has six settings, in this order, and all of them in sight and wide enough for a thumb on every phone', () => {
    // Where the browser lets the page have all of the glass, and on an iPhone, where only the home screen can.
    const devices = [['FULL SCREEN', { document: { fullscreenEnabled: true, fullscreenElement: null } }], ['INSTALL', { navigator: { userAgent: 'iPhone' }, document: { fullscreenEnabled: false, fullscreenElement: null } }]] as const;
    for (const [glass, device] of devices) {
      for (const [what, is] of Object.entries(device)) vi.stubGlobal(what, is);
      // The last three lie on their side. The very last is so low that a row is 39 pixels of the page there.
      for (const [w, h, least] of [[228, 401, 26], [218, 388, 26], [186, 279, 26], [401, 228, 26], [388, 218, 26], [388, 186, 22]] as const) {
        const { shell, lines, show } = hold(g, undefined, { w, h });
        const menu = new g.SettingsMenu(shell);
        menu.open();
        const rows = show(menu).filter((o) => o.id.startsWith('row:'));
        expect(rows.map((o) => o.id), `${w}x${h}`).toEqual(['row:music', 'row:sound', 'row:units', 'row:calm', glass === 'INSTALL' ? 'row:install' : 'row:full', 'row:wipe']);
        expect(lines.filter((l) => ['MUSIC', 'SOUND', 'SPEED IN', 'REDUCED EFFECTS', glass, 'ERASE PROGRESS'].includes(l))).toHaveLength(6);
        for (const o of rows) expect(o.h, `${o.id} at ${w}x${h}`).toBeGreaterThanOrEqual(least);
        const { box } = menu as unknown as { box: Box };
        expect(box.y + box.h).toBeLessThanOrEqual(h);
      }
      vi.stubGlobal('document', { fullscreenEnabled: false });
    }
    vi.unstubAllGlobals();
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('document', { fullscreenEnabled: false });
  });

  it('follows the device until somebody says what he wants, and does not erase anything at the first touch', () => {
    const { shell, store, lines, done, show } = hold(g);
    let device = true;
    Object.assign(shell, { calm: () => store.data.settings.reduced ?? device });
    const menu = new g.SettingsMenu(shell);
    menu.open();
    show(menu);
    for (let i = 0; i < 3; i++) menu.press('down');
    expect(lines.at(-1)).toBe('REDUCED EFFECTS, ON. NO BLUR, NO SHAKING, NO FLASHES.');
    expect(store.data.settings.reduced).toBe(null);
    menu.press('ok');
    expect(store.data.settings.reduced).toBe(false);
    device = false;
    menu.tap('row:calm', 0.9);
    expect(store.data.settings.reduced).toBe(true);
    menu.tap('row:units', 0.9);
    expect(store.data.settings.mph).toBe(true);
    menu.tap('row:sound', 1);
    expect(store.data.settings.sound).toBe(10);

    menu.tap('row:wipe', 0.2);
    show(menu);
    menu.tap('row:music', 0.2);
    menu.tap('row:wipe', 0.2);
    expect(done).not.toContain('erase');
    show(menu);
    menu.tap('row:wipe', 0.2);
    expect(done).toContain('erase');
  });

  it('shows everybody whole who rides through New York, on every window', () => {
    const atlas = new Atlas(1024);
    drawAvenue(atlas);
    atlas.pack();
    const wall = atlas.get('rideout-hero');
    const { crop } = g.CHOICES[1]!.card!;
    for (const [w, h] of [[227, 407], [227, 491], [186, 330], [186, 279], [209, 372], [218, 360], [250, 500], [288, 384], [372, 209], [388, 218], [407, 227], [491, 227], [480, 270], [432, 270], [363, 272], [640, 270]] as const) {
      for (const corner of [0, 35]) {
        const p = titlePlan({ w, h, corner, inset: { l: 0, t: 0, r: 0, b: 0 } }, g.CHOICES, 4);
        const [wide, high] = [Math.min(p.spots[1]!.w - 4, wall.w), p.photo];
        const top = crop!.top(high);
        expect(top + high).toBeLessThanOrEqual(wall.h);
        const crew = crop!.parts!(wide, high).filter(([who]) => who !== 'avenue-tower');
        // Sammy is in the middle, in front of all the others, and never alone.
        expect(crew[crew.length - 1]).toEqual(['avenue-sammy', 0]);
        expect(crew.length).toBeGreaterThanOrEqual(wide > 180 ? 5 : 3);
        for (const [who, x] of crew) {
          const name = `${who} on ${w}×${h}`;
          const { w: over, ax, ay } = atlas.get(who);
          const drawn = atlas.cut(who);
          expect((wide >> 1) + x - ax, name).toBeGreaterThanOrEqual(0);
          expect((wide >> 1) + x - ax + over, name).toBeLessThanOrEqual(wide);
          expect(-top - ay, `${name}, head`).toBeGreaterThanOrEqual(0);
          let [seen, hidden, all] = [0, 0, 0];
          for (let v = 0; v < drawn.h; v++) {
            for (let u = 0; u < drawn.w; u++) {
              if (drawn.get(u, v) < 0) continue;
              all++;
              if (v - top - ay < high) seen++;
              // The button that starts the ride stands in the corner of the picture.
              if (Math.hypot((wide >> 1) + x - ax + u - 11.5, v - top - ay - 11.5) < 10) hidden++;
            }
          }
          expect(seen / all, `${name}, down to the wheels`).toBeGreaterThan(0.75);
          expect(hidden, `${name}, behind the button`).toBeLessThan(12);
        }
      }
    }
  });

  it('leaves him a street of his own on a phone, between the name and the pictures', () => {
    for (const [w, h] of [[186, 279], [186, 330], [209, 372], [218, 303], [218, 360], [227, 407], [227, 491], [250, 500], [288, 384]] as const) {
      const at = `${w}x${h}`;
      const { name, spots, street } = titlePlan({ w, h, corner: 35, inset: { l: 0, t: 0, r: 0, b: 0 } }, g.CHOICES, 4);
      expect(name.y, at).toBeGreaterThanOrEqual(10);
      // From the middle of his bicycle it is 26 up to the air above his helmet, and 14 down to its wheels.
      expect((street.y - street.up) * h - 26, at).toBeGreaterThan(name.y + 71 + (name.line ? 18 : 0) - 1);
      expect((street.y + street.down) * h + 14, at).toBeLessThan(spots[0]!.y + 1);
    }
  });

  it('says on the card how far somebody has come with the crew', () => {
    const card = (evening: object, size?: { w: number; h: number }): string[] => {
      const { shell, lines, show } = hold(g, { evening }, size);
      const title = new g.TitleScreen(shell);
      title.open();
      show(title);
      return lines.filter((l) => l.startsWith('EVENING'));
    };
    expect(card({ open: 1, best: 0 })).toEqual([]);
    expect(card({ open: 1, best: 8 })).toEqual(['EVENING 1 · 8TH']);
    expect(card({ open: 4, best: 0 })).toEqual(['EVENING 4']);
    expect(card({ open: 4, best: 2 })).toEqual(['EVENING 4 · 2ND']);
    // Where the name leaves no room for both, the evening is what counts.
    expect(card({ open: 4, best: 2 }, { w: 218, h: 360 })).toEqual(['EVENING 4']);
  });
});

describe('What is gone', () => {
  it('is mentioned nowhere, not even to somebody who has seen all of it', () => {
    for (const saved of [undefined, { ...VETERAN, goals: {} }]) {
      const { shell, lines, show } = hold(g, saved);
      const walk = (screen: { open?(): void; press(p: 'down' | 'right'): void; draw(ui: Ui, dt: number): void }, down: number, right: number): void => {
        screen.open?.();
        for (let i = 0; i < down; i++) {
          for (let k = 0; k < right; k++) {
            show(screen);
            screen.press('right');
          }
          screen.press('down');
        }
      };
      walk(new g.TitleScreen(shell), 4, 4);
      // Thirteen jackets are the longest of its rows.
      walk(new g.LockerMenu(shell), 9, 13);
      walk(new g.SettingsMenu(shell), 5, 7);
      walk(new g.Album(shell), 1, 8);
      const session = shell.session;
      session.start({ mode: 'endless', stage: 2, seed: 11, stay: false, intro: false, auto: false, best: 0 });
      for (let i = 0; i < 1200; i++) session.step();
      walk(new g.PauseMenu(shell), 4, 1);
      const results = new g.GameOver(shell);
      results.show(shell.progress.finish(session), [...shell.progress.goals], 'LANDED UPHILL');
      lines.push(results.spoken());
      for (let i = 0; i < 80; i++) show(results, 1.8);
      // Of the other ride, too: somebody who came in last, and somebody who won.
      for (const skill of [SKILLS.beginner!, SKILLS.perfect!]) {
        Object.assign(shell, { tour: rideOut(skill, 5).ride });
        walk(new g.PauseMenu(shell), 4, 1);
        const river = new g.AtTheRiver(shell);
        river.show({ ...shell.progress.rideOut(shell.tour!), goals: [...shell.progress.goals] });
        lines.push(river.spoken());
        for (let i = 0; i < 80; i++) show(river, 1.8);
      }
      expect(lines.length).toBeGreaterThan(2000);
      expect(lines).toContain('TO KEEP IT: RIDE OUT WITH THE CREW, TO THE RIVER.');
      expect([...new Set(lines.filter((l) => THEIRS.test(l)))]).toEqual([]);
    }
  });

  it('leaves room between any two words of its results, on the narrowest phone as well', () => {
    for (const [w, h] of [[186, 279], [186, 330], [209, 372], [227, 407], [407, 227], [480, 270]] as const) {
      for (const far of [12, 160, 2160, 12160]) {
        const { shell, show } = hold(g, undefined, { w, h, touch: w < 480 });
        let said: { text: string; x0: number; x1: number; y0: number; y1: number }[] = [];
        const print = (face: typeof BIG) => (text: string, x: number, y: number, _rgb?: number, align = 0, scale = 1): number => {
          const wide = textWidth(face, text) * scale;
          const x0 = x - (wide * align) / 2;
          if (text.length > 1) said.push({ text, x0, x1: x0 + wide, y0: y, y1: y + face.height * scale });
          return wide;
        };
        Object.assign(shell.ui, { type: print(BIG), fine: print(TINY) });
        const { session } = shell;
        session.start({ mode: 'endless', stage: 0, seed: 11, stay: false, intro: false, auto: false, best: 0 });
        Object.assign(session.scoring.stats, { distance: far, score: far * 104, maxSpeed: 52.3, longestJump: 59.6, longestWheelie: far > 200 ? 134 : 0, stars: 140, bestStreak: 172, perfects: 128 });
        session.scoring.highest = 10;
        const results = new g.GameOver(shell);
        const place = { stage: 3, words: 'BEST JUMP 103 M', by: '5 M SHORT', beaten: false };
        results.show({ best: far !== 160 && far !== 2160, bestBefore: 3, points: far === 2160 ? 1234567 : 0, today: far === 160, place }, far > 2000 ? [...shell.progress.goals] : [], 'CAME DOWN IN THE GAP');
        // News take turns, so it is looked at for a while.
        for (let i = 0; i < 12; i++) {
          said = [];
          show(results, 1.3);
          // The first thing in the small print is what all the multiplying was for.
          if (i > 1) expect(said.find((a) => ['SCORE', 'TOP SPEED', 'STARS'].includes(a.text))?.text ?? 'SCORE', `${w}x${h}`).toBe('SCORE');
          for (const a of said) {
            expect(a.x0, `${a.text} at ${w}x${h}`).toBeGreaterThanOrEqual(0);
            expect(a.x1, `${a.text} at ${w}x${h}`).toBeLessThanOrEqual(w);
            for (const b of said) if (a !== b && a.x0 <= b.x0 && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)) expect(b.x0 - a.x1, `${a.text} and ${b.text} at ${w}x${h}`).toBeGreaterThanOrEqual(4);
          }
        }
      }
    }
  });

  it('takes a tap on MENU at its word, unless the thumb has never stopped tapping since the ride', () => {
    const { shell, done } = hold(g);
    shell.session.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
    const tap = (after: number, pumping: boolean): string => {
      const results = new g.GameOver(shell);
      results.show({ best: false, bestBefore: 0, points: 0, today: false }, [], 'LANDED UPHILL');
      Object.assign(shell, { pumping });
      results.draw(shell.ui, after);
      done.length = 0;
      results.tap('quit');
      return done.join();
    };
    expect([tap(0.5, false), tap(0.5, true), tap(1.3, true)]).toEqual(['quit', 'again', 'quit']);
  });

  it('leaves the book alone, and whoever was there last begins with the first choice', () => {
    for (const lastMode of ['mission', 'courier', 'attack', 'daily', 'free', 'nonsense']) {
      const { shell, store, done, show } = hold(g, { ...VETERAN, lastMode });
      const before = JSON.stringify(store.data);
      const title = new g.TitleScreen(shell);
      title.open();
      show(title);
      expect(JSON.stringify(store.data)).toBe(before);
      title.press('ok');
      expect(done).toEqual(['play endless']);
      const { courier, missions, daily, best, goals, settings, look } = VETERAN;
      expect(store.data).toMatchObject({ courier, missions, daily, best, goals, settings, look });
    }
  });
});

describe('Words that need more than one line', () => {
  const wrap = (text: string, width: number): string[] => Ui.prototype.wrap.call({ wraps: new Map() } as unknown as Ui, text, width);

  it('break where a sentence ends, if that takes no more lines', () => {
    const lines = wrap('SLIDE TO STEER. TAP TO SWING. PULL DOWN: WHEELIE. PUSH UP: BOOST.', 175);
    expect(lines).toEqual(['SLIDE TO STEER. TAP TO SWING.', 'PULL DOWN: WHEELIE. PUSH UP: BOOST.']);
  });

  it('fill as few lines as they can, and leave no last word alone', () => {
    for (const text of ['HOW HARD THE PICTURE BENDS AND GLOWS IN THE OTHER EDITIONS', 'EVERYTHING HERE IS EARNED ON THE ROAD', 'KEEP YOUR WHEELS IN LINE WITH THE HILL. THEN IT IS PERFECT.']) {
      // From the plates of the narrowest phone to those of a large window.
      for (let width = 120; width < 240; width += 5) {
        const lines = wrap(text, width);
        const at = `${width}: ${lines.join(' / ')}`;
        expect(lines.join(' '), at).toBe(text);
        expect(Math.max(...lines.map((l) => textWidth(TINY, l))), at).toBeLessThanOrEqual(width);
        expect(lines.length, at).toBeLessThanOrEqual(Math.ceil(textWidth(TINY, text) / width) + 1);
        if (lines.length > 1) expect(lines.at(-1)!.split(' ').length, at).toBeGreaterThan(1);
      }
    }
  });
});

describe('Trophies and the locker', () => {
  const book = (goals: Record<string, number>) => {
    const store = new g.Storage(memory({ goals }));
    return { store, p: new g.Progression(store) };
  };

  it('leave nothing in the locker that cannot be earned', () => {
    for (const i of g.ITEMS) {
      if (!i.goal) continue;
      const goal = g.goalById(i.goal);
      expect(goal && g.winnable(goal), `${i.slot} ${i.name}`).toBe(true);
    }
    // And whatever has been won in a way that is gone still has its thing in there.
    for (const goal of g.GOALS.filter((x) => !g.winnable(x))) expect(g.ITEMS.some((i) => i.or?.includes(goal.id)), goal.id).toBe(true);
    // The other way round, no trophy is only a line on a list.
    for (const goal of g.GOALS.filter(g.winnable)) expect(g.ITEMS.some((i) => i.goal === goal.id), goal.id).toBe(true);
  });

  it('say what to do, and what was done, in one line on the narrowest phone', () => {
    for (const goal of g.STEPS.filter(g.winnable)) for (const line of [goal.how, goal.did ?? goal.how]) expect(textWidth(TINY, line), line).toBeLessThanOrEqual(145);
    // And the number in the words is the one that counts.
    for (const goal of g.STEPS.filter((x) => g.winnable(x) && !x.only)) {
      for (const line of [goal.how, goal.did ?? goal.how]) expect(Number((/[\d,]+/.exec(line)?.[0] ?? String(goal.need)).replace(/,/g, '')), line).toBe(goal.need);
    }
  });

  it('go on after the first step, for the same trophy: one step at a time, each further than the last', () => {
    const { store, p } = book({ haul: 5 });
    const haul = g.goalById('haul')!;
    expect(haul.more!.length).toBe(4);
    // Whoever had it before there was more to it has the first step, and not one trophy more or less on the shelf.
    expect(p.step(haul)).toMatchObject({ done: 1, now: { id: 'haul#2', name: 'LONG HAUL' } });
    expect(p.goals).toHaveLength(43);
    const ride = (metres: number): string[] => {
      const s = new g.Session();
      s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
      s.touched = true;
      s.scoring.stats.longestJump = metres;
      p.begin();
      // What it takes now is told from where the last step ended.
      expect(p.progress(p.step(haul).now, s).share).toBeLessThanOrEqual(1);
      return p.reward(s).map((x) => x.id);
    };
    expect(ride(69)).toEqual([]);
    expect(p.progress(p.step(haul).now)).toMatchObject({ share: 0.8, words: '69 OF 70 M' });
    expect(ride(72)).toEqual(['haul#2']);
    expect(ride(72)).toEqual([]);
    expect(ride(78)).toEqual(['haul#3']);
    // Two in one jump: the second is done, and comes with the next ride.
    expect(ride(90)).toEqual(['haul#4']);
    expect(p.progress(p.step(haul).now).words).toBe('DONE, AND ON ITS WAY');
    expect(ride(10)).toEqual(['haul#5']);
    expect(ride(10)).toEqual([]);
    expect(p.step(haul)).toMatchObject({ done: 5, now: { id: 'haul#5' } });
    expect(store.data.goals.haul).toBe(5);
    for (const goal of g.GOALS) {
      const needs = [goal.need, ...(goal.more ?? []).map(([need]) => need)];
      expect([...needs].sort((a, b) => a - b), goal.id).toEqual(needs);
      // What adds up over all the rides has up to seven, a feat has five: more of them would be small change.
      expect(needs.length, goal.id).toBeLessThanOrEqual(/totals|route:/.test(goal.at.toString()) ? 7 : 5);
    }
  });

  it('always have one that is the nearest', () => {
    const { p } = book({});
    const s = new g.Session();
    s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
    Object.assign(s.scoring.stats, { distance: 900, longestJump: 61, maxSpeed: 40, flips: 0 });
    const near = p.nearest(s)!;
    expect(near.goal.id).toBe('haul');
    for (const goal of g.STEPS.filter(g.winnable)) if (!goal.of && !goal.only && !goal.luck) expect(p.progress(goal, s).share, goal.id).toBeLessThanOrEqual(near.share);
  });

  it('name another one after every ride, unless this ride has brought the same one a good piece closer, and never one that is up to luck', () => {
    const { store, p } = book({});
    const s = new g.Session();
    s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
    Object.assign(s.scoring.stats, { distance: 900, longestJump: 61, maxSpeed: 40, bestStreak: 3 });
    // Nearly there, and nobody can go and look for cars.
    store.data.totals.taxis = 5.9;
    const next = (): string => {
      const near = p.nearest(s)!;
      p.name(near);
      return near.goal.id;
    };
    const named = [next(), next(), next(), next(), next()];
    expect(named[0]).toBe('haul');
    for (let i = 1; i < named.length; i++) expect(named.slice(Math.max(0, i - 3), i)).not.toContain(named[i]);
    expect(named).not.toContain('taxi');
    expect(Object.keys(store.data.named)).toHaveLength(3);
    // Half of the way in one go: that one again.
    store.data.named = { haul: 0.8 };
    expect(next()).toBe('haul');
    store.data.named = { haul: 0.9 };
    expect(next()).not.toBe('haul');
  });

  it('put a star on the locker until somebody has looked at what is new', () => {
    const { shell, store, show } = hold(g, { fresh: ['frame:mini', 'mode:3', 'something:gone'] });
    const locker = new g.LockerMenu(shell);
    locker.open();
    show(locker);
    expect(shell.progress.news).toBe(true);
    locker.press('down');
    expect(store.data.fresh).toEqual(['mode:3', 'something:gone']);
    expect(shell.progress.news).toBe(true);
    locker.tap('door:2', 0.5);
    expect(shell.progress.news).toBe(false);
    // The next time it opens where something new lies.
    store.data.fresh.push('hair:surf');
    const next = new g.LockerMenu(shell);
    next.open();
    expect(show(next).map((o) => o.id)).toContain('row:hair');
  });

  it('show nine things behind three doors, and the arrow keys lead through all of them and back', () => {
    for (const size of [{ w: 228, h: 401 }, { w: 186, h: 330 }, { w: 401, h: 228 }, { w: 480, h: 270, touch: false }]) {
      const { shell, lines, show } = hold(g, undefined, size);
      const locker = new g.LockerMenu(shell);
      locker.open();
      for (const by of ['down', 'up'] as const) {
        lines.length = 0;
        for (let i = 0; i < 9; i++) locker.press(by);
        const order = lines.map((l) => /([A-Z]+), /.exec(l)![1]);
        const all = ['FRAME', 'WHEELS', 'JACKET', 'HELMET', 'BAG', 'HAIR', 'PICTURE', 'WEATHER', 'PAINT'];
        expect(order).toEqual(by === 'down' ? all : ['WEATHER', 'PICTURE', 'HAIR', 'BAG', 'HELMET', 'JACKET', 'WHEELS', 'FRAME', 'PAINT']);
      }
      // The plate is as high behind every door.
      const plates = [0, 1, 2].map((i) => {
        locker.tap(`door:${i}`, 0.5);
        const hots = show(locker);
        if (size.touch !== false) for (const o of hots) if (/^(row|door)/.test(o.id)) expect(o.h, o.id).toBeGreaterThanOrEqual(26);
        return { ...(locker as unknown as { box: Box }).box };
      });
      expect(new Set(plates.map((b) => `${b.y} ${b.h}`)).size).toBe(1);
    }
  });

  it('let everybody try on a picture and a sky, and keep only what is his', () => {
    const { shell, store, lines, show } = hold(g, { goals: { neon: 5 }, settings: { mode: 4, weather: 0 } });
    const tried: { mode: string; weather: string }[] = [];
    Object.assign(shell, { lookChanged: (t: { mode: string; weather: string }) => tried.push({ mode: t.mode, weather: t.weather }) });
    const locker = new g.LockerMenu(shell);
    locker.open();
    locker.tap('door:2', 0.5);
    // One that is not his is not what he begins with.
    show(locker);
    expect(lines).toContain('ORIGINAL');
    locker.press('right');
    expect(tried.at(-1)).toEqual({ mode: '1', weather: '0' });
    expect(store.data.settings.mode).toBe(4);
    lines.length = 0;
    show(locker);
    expect(lines.some((l) => l.startsWith('TO KEEP IT: '))).toBe(true);
    locker.press('right');
    expect(store.data.settings.mode).toBe(2);
    locker.press('down');
    locker.press('right');
    expect(tried.at(-1)).toEqual({ mode: '2', weather: '1' });
    expect(store.data.settings.weather).toBe(1);
  });

  it('do not show or count what nobody can win now', () => {
    const { p } = book({});
    const gone = g.GOALS.filter((x) => !g.winnable(x)).map((x) => x.id);
    expect(gone).toEqual(['park', 'harlem', 'midnight', 'balance', 'coffee', 'stars']);
    expect(p.goals.map((x) => x.id)).toEqual(g.GOALS.map((x) => x.id).filter((id) => !gone.includes(id)));
    // Thirty, a color from each of the seven hosts of New York, and six second and third steps there.
    expect(p.goals).toHaveLength(43);
  });

  it('take nothing from anybody', () => {
    const kept = [
      ['park', 'SPRING LEAF'], ['park', 'COPPER'], ['park', 'AUTUMN WIND'], ['harlem', 'TERRACOTTA'], ['midnight', 'FOG'], ['balance', 'ROAD CREW'], ['coffee', 'BAKERY'], ['stars', 'CANVAS'], ['bite', 'RAINCOAT'], ['jam', 'PLUM'], ['soldout', 'CAKE BOX'], ['baker', 'BAKER'],
      ['beach', 'BOARDWALK'], ['cone', 'SATIN'], ['keys', 'MAIL SACK'], ['courier1', 'RAINCOAT'], ['courier3', 'MAIL SACK'], ['opening', 'SATIN'], ['attack', 'MAGS'], ['daily', 'PLUM'],
    ] as const;
    expect(kept.map(([goal]) => goal).sort()).toEqual(g.ITEMS.flatMap((i) => i.or ?? []).sort());
    for (const [goal, item] of kept) {
      const { store, p } = book({ [goal]: 5 });
      const i = g.ITEMS.find((x) => x.name === item)!;
      expect(p.owns(i), item).toBe(true);
      expect(store.data.goals[goal]).toBe(5);
      // On the shelf stands what was won in the hills. The trophies of the other rides are gone, but not what they brought.
      const old = g.goalById(goal);
      expect(p.goals.includes(old!), goal).toBe(old !== undefined);
      if (old) expect(p.gifts(old).map((x) => x.name).sort()).toEqual(kept.filter(([x]) => x === goal).map(([, x]) => x).sort());
      // What takes its place is still something to win, but it is no news that the locker holds it.
      store.data.goals[i.goal] = 6;
      for (const x of [g.goalById(i.goal)!, old]) if (x) expect(p.gifts(x).map((y) => y.name)).not.toContain(item);
    }
  });

  it('can be won in New York, all of them', () => {
    const { store, p } = book({});
    const won = new Map<string, number>();
    const all = g.GOALS.filter((x) => x.only?.includes('rideout')).map((x) => x.id);
    for (let n = 1; n <= 40 && won.size < all.length; n++) {
      const { goals } = p.rideOut(rideOut(SKILLS.perfect!, n * 31, store.data.evening.open).ride);
      for (const x of goals) won.set(x.id, n);
    }
    expect([...won.keys()].sort()).toEqual(all.sort());
    // The first one is for being there, and the last ones take a while.
    expect(won.get('river')).toBe(1);
    expect(Math.max(...won.values())).toBeGreaterThan(3);
    expect(store.data.fresh).toEqual(expect.arrayContaining(['jacket:rain', 'jacket:satin', 'jacket:baker', 'jacket:grape', 'bag:mail', 'bag:plum', 'bag:linzer', 'bike:lime', 'bike:boardwalk']));
    expect(store.data.goals).not.toHaveProperty('kilometre');
  });

  it('bring the color of whoever has been beaten on an evening of their own, once, and it can be put on right there', () => {
    const { shell, store, lines, show } = hold(g, { evening: { open: 7, best: 0 }, goals: Object.fromEntries(g.GOALS.filter((x) => !x.id.startsWith('host-')).map((x) => [x.id, 1])) });
    const { progress } = shell;
    let seed = 1;
    const ride = (made: boolean): RideOut => {
      for (; ; seed++) {
        const r = rideOut(made ? SKILLS.perfect! : SKILLS.beginner!, seed, 7).ride;
        if (r.made === made) return r;
      }
    };
    // Whoever comes in behind her gets nothing, wherever that is.
    expect(progress.rideOut(ride(false)).goals).toEqual([]);
    const won = ride(true);
    const outcome = progress.rideOut(won);
    expect(outcome.goals.map((x) => x.name)).toEqual(["NANA'S EVENING"]);
    expect(progress.gifts(outcome.goals[0]!).map((i) => i.name)).toEqual(['CARDIGAN']);
    Object.assign(shell, { tour: won });
    const river = new g.AtTheRiver(shell);
    river.show(outcome);
    const wear = show(river).find((o) => o.id === 'wear')!;
    // As large as a thumb needs it, and not on top of one of the buttons.
    expect(Math.min(wear.w, wear.h)).toBeGreaterThanOrEqual(26);
    for (const o of show(river)) if (o.id !== 'wear') expect(o.y, o.id).toBeGreaterThanOrEqual(wear.y + wear.h);
    expect(lines).toContain('WEAR');
    river.tap('wear');
    expect(store.data.look.jacket).toBe('cardigan');
    expect(store.data.fresh).not.toContain('jacket:cardigan');
    lines.length = 0;
    show(river);
    expect(lines).not.toContain('WEAR');
    // Once is enough.
    expect(progress.rideOut(ride(true)).goals).toEqual([]);
    // Whatever else he has won with it, that is the first thing the board shows.
    const all = hold(g, { evening: { open: 7, best: 0 } }).shell.progress.rideOut(won).goals;
    expect(all.length).toBeGreaterThan(1);
    expect(all[0]!.name).toBe("NANA'S EVENING");
  });

  it('know who has been beaten by somebody who got further before there was anything for it', () => {
    const { p, store } = (() => {
      const kept = new g.Storage(memory({ evening: { open: 9, best: 0 }, outs: { knocked: 4, held: 5 } }));
      return { store: kept, p: new g.Progression(kept) };
    })();
    expect(Object.keys(store.data.goals).filter((id) => id.startsWith('host-')).sort()).toEqual(['host-kid1', 'host-nana']);
    expect(p.progress(g.goalById('river2')!).words).toBe('8 OF 12');
    expect(store.data.outs).toEqual({ knocked: 4, held: 5, rides: 0, off: 0, steals: 0, wheel: 0 });
  });

  it('are not given away there: somebody who only steers wins some of them, and none for which one has to lift a hand or a wheel', () => {
    const { store, p } = book({});
    for (let n = 1; n <= 8; n++) p.rideOut(rideOut(SKILLS.beginner!, n * 17, store.data.evening.open).ride);
    const won = Object.keys(store.data.goals).filter((id) => !id.startsWith('route:'));
    expect(won).toContain('river');
    for (const id of ['knock', 'block']) expect(won).not.toContain(id);
    // How far along somebody is, is there to read.
    expect(p.progress(g.goalById('knock')!).words).toMatch(/^\d OF 10$/);
  });

  it('do not have to be earned again by somebody who had done it before they were there', () => {
    const store = new g.Storage(memory({ goals: { courier1: 5 }, missions: { rideout: { medal: 2, best: 4 } }, peaks: { longestJump: 103 } }));
    const p = new g.Progression(store);
    expect(Object.keys(store.data.goals).sort()).toEqual(['courier1', 'river']);
    // The raincoat was in the locker already.
    expect(store.data.fresh).toEqual([]);
    // A jump of 103 m is as good as all five steps. They come one after the other, with whatever ride is the next one.
    const next = Array.from({ length: 6 }, () => {
      const s = new g.Session();
      s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: 0 });
      s.touched = true;
      p.begin();
      return p.reward(s).map((x) => x.id);
    });
    expect(next).toEqual([['haul'], ['haul#2'], ['haul#3'], ['haul#4'], ['haul#5'], []]);
    expect(store.data.fresh).toEqual(['wheels:mag', 'bag:canvas']);
    expect(p.rideOut(rideOut(SKILLS.good!, 3).ride).goals.map((x) => x.id)).not.toContain('river');
    expect(store.data.goals.courier1).toBe(5);
  });

  describe('in the first twenty-five rides', () => {
    /** Of four people who often come a little late: what each ride has brought, and how far its longest jump went. */
    let lives: { won: string[]; jump: number }[][];

    // Four lives at once, each on a processor of its own (tests/lives.ts).
    beforeAll(async () => {
      lives = await Promise.all([1, 2, 3, 4].map(async (who) => JSON.parse((await run(process.execPath, ['--no-warnings', fileURLToPath(new URL('./lives.ts', import.meta.url)), String(who)])).stdout) as { won: string[]; jump: number }[]));
    }, 60_000);

    it('come one after the other: a few with the first ride, and then there is always another one not far away', () => {
      /** For each of them, from one ride to another. Further steps of a trophy that hangs there already are counted only `all` in all. */
      const between = (a: number, b: number, all = true): number => lives.reduce((sum, rides) => sum + rides.slice(a - 1, b).flatMap((r) => r.won).filter((id) => all || !id.includes('#')).length, 0) / lives.length;
      expect(between(1, 1, false)).toBeGreaterThanOrEqual(2);
      // The page holds three. What there would be beyond that comes with the rides after it.
      for (const rides of lives) {
        for (const { won } of rides) {
          expect(won.length).toBeLessThanOrEqual(3);
          expect(new Set(won.map((id) => id.split('#')[0])).size).toBe(won.length);
        }
        expect(rides.filter((r) => r.won.length).length).toBeGreaterThanOrEqual(20);
      }
      // The shelf fills with first steps in the first dozen of rides, and after that it is the further ones.
      for (const [a, b] of [[2, 9], [10, 17], [18, 25]] as const) expect(between(a, b), `rides ${a} to ${b}`).toBeGreaterThan(6);
      expect(between(2, 17, false)).toBeGreaterThan(2.4);
    });

    it('ask for a jump that one makes now and then', () => {
      const far = lives.flat().filter((r) => r.jump >= g.goalById('haul')!.need).length;
      expect(far).toBeGreaterThanOrEqual(1);
      expect(far).toBeLessThanOrEqual(40);
    });
  });

  it('leave room for a good day: the best ride of it, and more of something than ever before', () => {
    const { store, p } = book({});
    const ride = (distance: number, bestStreak: number): { today: boolean; row: boolean } => {
      const s = new g.Session();
      s.start({ mode: 'endless', seed: 1, stage: 0, stay: false, intro: false, auto: false, best: p.bestFor('endless') });
      Object.assign(s.scoring.stats, { distance, bestStreak });
      p.begin();
      p.check(s);
      // It is filed when the window is hidden, too, and once more at its end.
      p.finish(s);
      return { today: p.finish(s).today, row: p.record('bestStreak', bestStreak) };
    };
    // The first ride of all is nothing to compare with.
    expect(ride(3000, 12)).toEqual({ today: false, row: false });
    expect(ride(2000, 13)).toEqual({ today: false, row: true });
    expect(ride(3500, 13)).toEqual({ today: true, row: false });
    store.data.today.day = '1999-01-01';
    expect(ride(900, 5)).toEqual({ today: false, row: false });
    expect(ride(1000, 5)).toEqual({ today: true, row: false });
    expect(store.data.today.distance).toBe(1000);
    expect(store.data.rides).toBe(5);
  });

  it('do not count a ride on the hills for New York, or the other way round', () => {
    const { store, p } = book({});
    Object.assign(store.data.outs, { knocked: 10, held: 5 });
    store.data.peaks.distance = 5000;
    const s = new g.Session();
    s.start({ mode: 'endless', seed: 3, stage: 0, stay: false, intro: false, auto: false, best: 0 });
    for (let i = 0; i < 600; i++) s.step();
    p.begin();
    const hills = p.check(s).map((x) => x.id);
    expect(hills).not.toContain('knock');
    expect(hills).not.toContain('arms');
    const york = p.rideOut(rideOut(SKILLS.beginner!, 3).ride).goals.map((x) => x.id);
    expect(york).toEqual(expect.arrayContaining(['knock', 'arms']));
    expect(york).not.toContain('kilometre');
  });
});
