import { describe, expect, it } from 'vitest';
import { C } from '../src/art/Palette.ts';
import { GAME, HOT } from '../src/game/GameConfig.ts';
import { STAGES } from '../src/world/Stages.ts';
import { LATE, Phone, type Print } from './phone.ts';
import { SKILLS, rideOut } from './rideout-rides.ts';

/** Anything that tells a thumb what to do: in words, or as a hand or a key. */
const TELLS = /^(TOUCH|TAP|HOLD|LET GO|PRESS|PUSH|PULL|LEAN|RELEASE|KEEP|BOOST$|BOOST OVER|HELD|NOT DOWNHILL|THAT FILLS)/;
const telling = (p: Print): boolean => (p.text ? TELLS.test(p.what) : p.what === 'ui-hand' || p.what.startsWith('key-'));

/** Words over the road: below the sky, where the name of a neighborhood hangs, and above the buttons. */
const words = (ps: readonly Print[], h: number): Print[] => ps.filter((p) => p.text && /[A-Z]{3}/.test(p.what) && p.y0 > h * 0.3 && p.y1 < h * 0.66);

const SEEDS = [1, 7920, 15839, 23758, 31677, 39596];

/** A whole ride, or the first seconds of one, by a casual thumb that is often late. In the end it is written into the book. */
const ride = (phone: Phone, seed: number, seconds: number, more = {}): number => {
  let told = 0;
  phone.begin(seed, more);
  for (let t = 0; t < seconds; t += 1 / 60) {
    phone.thumb(LATE);
    if (phone.picture().some(telling)) told++;
  }
  phone.file();
  return told / 60;
};

interface Heard {
  /** Seconds in which something tells him what to do, how often it came up, and the last time it was there. */
  told: number;
  times: number;
  last: number;
  what: Set<string>;
  /** The lowest and the outermost edge of it, as parts of the height and the width, and how much of the picture it takes. */
  low: number;
  wide: number;
  part: number;
  /** Seconds in which something was written over the road, and seconds in which something hung in the sky below the gauges. */
  over: number;
  sky: number;
  /** The most things that hung there at once. */
  most: number;
}

/** A ride with a casual thumb that is often late, after some others. */
const listen = (rides: number, seed: number, seconds: number, size: readonly [number, number] = [390, 700]): Heard => {
  const phone = new Phone(...size);
  for (let i = 0; i < rides; i++) ride(phone, seed * 3 + i, 12);
  phone.begin(seed);
  const out: Heard = { told: 0, times: 0, last: 0, what: new Set(), low: 0, wide: 0, part: 0, over: 0, sky: 0, most: 0 };
  const { w, h } = phone.ui;
  let seen = -9;
  for (let t = 0; t < seconds; t += 1 / 60) {
    phone.thumb(LATE);
    const ps = phone.picture();
    const now = ps.filter(telling);
    if (now.length) {
      out.told += 1 / 60;
      // Lettering may blink when it goes. Only what has been away for a while comes up again.
      if (t - seen > 0.3) out.times++;
      seen = out.last = t;
      for (const p of now) {
        out.what.add(p.what);
        out.low = Math.max(out.low, p.y1 / h);
        out.wide = Math.max(out.wide, p.x1 / w);
      }
      out.part = Math.max(out.part, now.reduce((sum, p) => sum + (p.x1 - p.x0) * (p.y1 - p.y0), 0) / (w * h));
    }
    if (words(ps, h).length) out.over += 1 / 60;
    // A plate and what stands on it are one thing.
    const plates = ps.filter((p) => p.what === 'plate');
    const free = ps.filter((p) => p.text && /[A-Z]{3}/.test(p.what) && p.y0 > h * 0.13 && p.y1 < h * 0.3 && !plates.some((q) => p.y0 >= q.y0 && p.y1 <= q.y1));
    const things = plates.length + new Set(free.map((p) => p.what)).size;
    if (things) out.sky += 1 / 60;
    out.most = Math.max(out.most, things);
    if (phone.session.phase === 'over' && phone.session.overTime > 1) {
      phone.file();
      phone.begin(++seed);
    }
  }
  return out;
};

describe('a phone held upright', () => {
  it('says one line about the thumb in the first seconds of the first ride, and then never again', () => {
    for (const seed of SEEDS) {
      const ride = listen(0, seed, 100);
      expect(ride.times, `seed ${seed}`).toBe(1);
      expect([...ride.what], `seed ${seed}`).toEqual(['HOLD TO DIVE.', 'LET GO TO FLY.']);
      expect(ride.told).toBeGreaterThan(2);
      expect(ride.told).toBeLessThan(7.1);
      expect(ride.last).toBeLessThan(7.1);
    }
  });

  it.each([[2, 1], [3, 2], [5, 4], [10, 9]])('says nothing about it in ride %i', (_, rides) => {
    for (const seed of SEEDS) {
      const ride = listen(rides, seed, 60);
      expect([...ride.what], `seed ${seed}`).toEqual([]);
      expect(ride.told).toBe(0);
    }
  });

  it('says it to somebody who has only been to flat New York when he comes to the hills, and just as often', () => {
    const phone = new Phone();
    const out = rideOut(SKILLS.casual!, 1).ride;
    for (let i = 0; i < 5; i++) phone.progress.rideOut(out);
    expect(phone.store.data.rides).toBe(5);
    phone.begin(7920);
    expect(phone.session.setup).toMatchObject({ intro: true, first: true });
    expect(ride(phone, 7920, 12)).toBeGreaterThan(2);
    expect(ride(phone, 7920, 12)).toBe(0);
  });

  it('keeps the middle of the picture free of it, however large the glass is', () => {
    for (const size of [[390, 700], [320, 568], [360, 740], [430, 932], [768, 1024]] as const) {
      const ride = listen(0, 7920, 12, size);
      expect(ride.times, size.join('×')).toBe(1);
      expect(ride.low, size.join('×')).toBeLessThan(0.3);
      expect(ride.wide, size.join('×')).toBeLessThan(0.96);
      expect(ride.part, size.join('×')).toBeLessThan(0.07);
    }
  });

  it('lets the line lie across nothing else, upright, sideways, and beside a notch', () => {
    for (const [w, h, notch] of [[390, 700, 0], [320, 568, 0], [844, 390, 0], [844, 390, 27], [667, 375, 0], [1024, 768, 0]] as const) {
      const phone = new Phone(w, h);
      Object.assign(phone.ui.inset, { l: notch, r: notch });
      phone.begin(7920);
      let there = 0;
      for (let t = 0; t < 9; t += 1 / 60) {
        phone.thumb(LATE);
        const ps = phone.picture();
        const line = ps.filter(telling);
        if (line.length) there++;
        for (const a of line) for (const b of ps) if (a !== b) expect(a.x0 >= b.x1 || b.x0 >= a.x1 || a.y0 >= b.y1 || b.y0 >= a.y1, `${w}×${h}, notch ${notch}: ${a.what} / ${b.what}`).toBe(true);
      }
      expect(there).toBeGreaterThan(120);
    }
  });

  it('writes nothing over the road or over Sammy, and one thing at a time in the sky, which is empty most of the time', () => {
    let sky = 0;
    for (const seed of SEEDS) {
      for (const rides of [0, 9]) {
        const ride = listen(rides, seed, 60);
        expect(ride.over, `seed ${seed}, ride ${rides + 1}`).toBe(0);
        // The name of a neighborhood has a small line below it.
        expect(ride.most, `seed ${seed}, ride ${rides + 1}`).toBeLessThan(3);
        if (rides) sky += ride.sky / 60 / SEEDS.length;
      }
    }
    // Somebody who has hardly any trophies yet: every second plate up there is a new one.
    expect(sky).toBeLessThan(0.42);
  });

  it('leaves the line there over the first hill for whoever only taps, or tries the button once on the flat', () => {
    for (const press of [(t: number) => t % 0.9 < 0.11, (t: number) => t % 0.35 < 0.1, (t: number) => t > 0.5 && t < 1.1]) {
      const phone = new Phone();
      phone.begin(7920);
      let [last, road] = [0, 0];
      const from = phone.session.bike.cx;
      for (let t = 0; t < 9; t += 1 / 60) {
        phone.session.input.dive = press(t);
        if (!phone.picture().some(telling)) continue;
        last = t;
        road = phone.session.bike.cx - from;
      }
      expect(last).toBeGreaterThan(5);
      expect(last).toBeLessThan(7.1);
      expect(road).toBeGreaterThan(30);
    }
  });

  it('has nothing in a corner that beats all the time: a full tank says so three times and is quiet then', () => {
    const phone = new Phone();
    phone.begin(7920);
    phone.session.bike.boostEnergy = 0.9;
    let [was, changes, last] = [0, 0, 0];
    const { rect } = phone.ui;
    // On a phone the gauge is the rim of its button, painted point by point.
    phone.ui.rect = (x, y, w, h, rgb, a) => {
      rect.call(phone.ui, x, y, w, h, rgb, a);
      if (w !== 1 || h !== 1 || (rgb !== C.paper && rgb !== C.cyan)) return;
      if (was && rgb !== was) {
        changes++;
        last = phone.time;
      }
      was = rgb;
    };
    for (let t = 0; t < 40; t += 1 / 60) {
      phone.thumb(LATE);
      phone.picture();
      if (t > 4) phone.session.bike.boostEnergy = 1;
    }
    expect(changes).toBe(6);
    expect(last).toBeLessThan(6);
  });

  it('shows a high multiplier in one color after a few flashes', () => {
    const phone = new Phone();
    phone.begin(7920);
    const colors: { t: number; rgb: number }[] = [];
    const { say } = phone.ui;
    phone.ui.say = (s, x, y, rgb, align, scale) => {
      // Orange is the warning before a bad landing, and may come at any time.
      if (s === '×5' && rgb !== undefined && rgb !== 0xff9a5c) colors.push({ t: phone.time, rgb });
      return say.call(phone.ui, s, x, y, rgb, align, scale);
    };
    for (let t = 0; t < 2; t += 1 / 60) phone.picture();
    for (let t = 0; t < 5; t += 1 / 60) {
      Object.assign(phone.session.scoring, { streak: 12 });
      phone.thumb(LATE);
      phone.picture();
    }
    expect(new Set(colors.filter((c) => c.t < 3).map((c) => c.rgb)).size).toBeGreaterThan(1);
    expect(new Set(colors.filter((c) => c.t > 3.2).map((c) => c.rgb)).size).toBe(1);
    // Pink says that a turn has doubled it, and nothing else does.
    expect(colors.map((c) => c.rgb)).not.toContain(C.pink);
  });

  it('takes its praise back when he falls, and leaves it to the results to say why he fell', () => {
    for (const [cause, why] of [['back', /^TOO FAR BACK$/], ['impact', /^(CAME DOWN TOO HARD|LANDED UPHILL)$/]] as const) {
      const phone = new Phone();
      phone.store.data.rides = 20;
      phone.store.data.told.ride = true;
      phone.begin(7920);
      for (let t = 0; t < 6; t += 1 / 60) phone.picture();
      phone.hud.shout('GOLDEN BELL!', 1, true, 1.5, 4);
      expect(phone.picture().map((p) => p.what)).toContain('GOLDEN BELL!');
      phone.session.bike.crash(cause);
      const said = new Set<string>();
      for (let i = 0; i < 90; i++) for (const p of phone.picture()) if (p.text && /[A-Z]{3}/.test(p.what)) said.add(p.what);
      expect([...said].filter((w) => w === 'GOLDEN BELL!' || why.test(w))).toEqual([]);
      expect([...said]).toContain('2 HELMETS LEFT');
      expect(phone['effects'].fell).toMatch(why);
    }
  });

  it('has at most two pieces of news for him in the first minute and a half of the first ride, and no postcards', () => {
    const later: number[] = [];
    for (const seed of SEEDS) for (const rides of [0, 9]) {
      const phone = new Phone();
      const { hud, session } = phone;
      phone.store.data.rides = rides;
      phone.store.data.told.ride = rides > 0;
      phone.begin(seed);
      expect(session.setup.first ?? false).toBe(!rides);
      let news = 0;
      const { say } = hud;
      hud.say = (...what) => {
        const said = say.apply(hud, what);
        if (said) news++;
        return said;
      };
      for (let t = 0; t < 90; t += 1 / 60) {
        phone.thumb(LATE);
        phone.picture();
        if (!rides && session.track.legs.length < 3) expect(session.track.pickups.some((p) => p.kind === 'postcard')).toBe(false);
      }
      if (rides) later.push(news);
      else expect(news, `seed ${seed}`).toBeLessThan(3);
      // It is only put off. After that he hears of everything.
      phone.picture();
      if (session.phase !== 'over') expect(hud.say('NEW POSTCARD')).toBe(true);
    }
    expect(Math.max(...later)).toBeGreaterThan(2);
  });

  it('is told once for all: not after a fall, and not in the next ride', () => {
    const phone = new Phone();
    expect(ride(phone, 5, 8)).toBeGreaterThan(0);
    expect(ride(phone, 6, 8)).toBe(0);

    const other = new Phone();
    other.begin(5);
    for (let t = 0; t < 9; t += 1 / 60) other.picture();
    other.session.bike.crash('impact');
    let after = 0;
    for (let t = 0; t < 12; t += 1 / 60) if (other.picture().some(telling)) after++;
    expect(after).toBe(0);
  });
});

describe('a helmet that comes back', () => {
  // Sideways and high up in the air he is level with the words himself. There they are written over it.
  it.each([
    [390, 700, 'ground', 12], [390, 700, 'air', 12], [320, 568, 'air', 12], [430, 932, 'ground', 12],
    [844, 390, 'ground', 9], [844, 390, 'ground', 12], [844, 390, 'ground', 17], [844, 390, 'ground', 20],
  ] as const)('is seen all the way from him to its place in the row, and flies over no word, on %i × %i from the %s after %i seconds', (w, h, from, after) => {
    const phone = new Phone(w, h);
    const { session: s } = phone;
    phone.begin(1, { first: false });
    for (let t = 0; t < after || s.bike.mode !== from; t += 1 / 60) {
      if (t > after - 2) s.helmets = 1;
      phone.thumb(LATE);
      phone.picture();
    }
    const row = phone.picture().filter((q) => q.what.startsWith('icon-helmet'));
    expect(row.map((q) => q.what)).toEqual(['icon-helmet', 'icon-helmet-off', 'icon-helmet-off']);
    const place = row[1]!;
    // The last perfect landing of the row that brings one back.
    s.scoring.streak = GAME.mendRow - 1;
    s.onLand(s.bike, { quality: 'perfect', angleError: 0, impact: 3, airtime: 1, distance: 20, height: 3, slope: -0.3, speedBefore: 18, speedAfter: 19, flips: 0, x: s.bike.cx, y: s.bike.cy });
    expect(s.helmets).toBe(2);
    const way: Print[] = [];
    for (let i = 0; i < 90; i++) {
      const ps = phone.picture();
      const there = ps.some((q) => q.what === 'icon-helmet' && q.x0 === place.x0 && Math.abs(q.y0 - place.y0) < 7);
      const flying = ps.find((q) => q.what === 'icon-helmet' && q.y0 > place.y0 + 6);
      if (!flying) continue;
      // It is in one place at a time.
      expect(there).toBe(false);
      if (!way.length) expect(Math.hypot(flying.x0 - phone['anchor'].x, flying.y0 - phone['anchor'].y)).toBeLessThan(45);
      for (const q of ps.filter((x) => x.text && /[A-Z×]{2}/.test(x.what) && x.y1 < phone.ui.h * 0.3)) {
        expect(flying.x0 < q.x1 && flying.x0 + 12 > q.x0 && flying.y0 < q.y1 && flying.y0 + 9 > q.y0, `over ${q.what}`).toBe(false);
      }
      way.push(flying);
    }
    // It always takes 0.8 seconds. The last of them, level with the row, are not counted here, and the higher he is, the more they are.
    expect(way.length / 60).toBeGreaterThan(0.45);
    expect(way.length / 60).toBeLessThan(0.9);
    // No leaps.
    way.slice(1).forEach((q, i) => expect(Math.hypot(q.x0 - way[i]!.x0, q.y0 - way[i]!.y0)).toBeLessThan(24));
    expect(phone.picture().filter((q) => q.what.startsWith('icon-helmet')).map((q) => q.what)).toEqual(['icon-helmet', 'icon-helmet', 'icon-helmet-off']);
  });
});

describe('the corner around the multiplier', () => {
  /** A ride under way, with everything that is printed in one picture once the row is as it should be. */
  const corner = (streak: number, hot: number, helmets: number) => {
    const phone = new Phone(390, 844);
    phone.store.data.rides = 20;
    phone.store.data.told.ride = true;
    phone.begin(7920);
    const pips: number[] = [];
    let points = 0;
    const { rect, small } = phone.ui;
    phone.ui.rect = (x, y, w, h, rgb, a) => {
      if (w === 5 && h === 4 && y < phone.ui.h * 0.2) pips.push(rgb);
      rect.call(phone.ui, x, y, w, h, rgb, a);
    };
    phone.ui.small = (s, x, y, rgb, align, scale) => {
      if (s.endsWith(' PTS')) points = rgb!;
      return small.call(phone.ui, s, x, y, rgb, align, scale);
    };
    const { session: s } = phone;
    const look = () => {
      pips.length = 0;
      return phone.picture().filter((p) => p.y0 > 26 && p.y1 < phone.ui.h * 0.2).map((p) => p.what);
    };
    for (let i = 0; i < 90; i++) {
      Object.assign(s.scoring, { streak, hot });
      s.helmets = helmets;
      look();
    }
    return { phone, s, look, pips, said: look(), lit: pips.filter((c) => c === pips[0]).length, all: pips.length, first: pips[0], points };
  };

  it('has one row of pips at a time, and none when there is nothing to count', () => {
    for (const helmets of [GAME.helmets, 2]) {
      // On the way up they count to the next step.
      expect(corner(7, 0, helmets)).toMatchObject({ all: 2, lit: 1, first: C.taxi });
      // After a turn there are its five, and nothing is said about helmets, whether one is missing or not.
      const turned = corner(14, 4, helmets);
      expect(turned).toMatchObject({ all: HOT, lit: 4, first: C.pink });
      expect(turned.said).toContain('×10');
      expect(turned.said).not.toContain(String(GAME.mendRow));
      expect(turned.said).not.toContain('icon-mend');
    }
    const whole = corner(14, 0, GAME.helmets);
    expect(whole.all).toBe(0);
    expect(whole.said).not.toContain(String(GAME.mendRow));
    const hurt = corner(14, 0, 2);
    expect(hurt).toMatchObject({ all: 10, first: C.taxi });
    expect(hurt.said).toEqual(expect.arrayContaining(['×5', String(GAME.mendRow), 'icon-mend']));
  });

  it('writes the points in the color of what multiplies them', () => {
    expect(corner(14, 0, 3).points).toBe(C.paper);
    expect(corner(14, 4, 3).points).toBe(C.pink);
  });

  it('lets fall what stood there, and nothing where the number stays the same', () => {
    const { s, look } = corner(32, 4, 3);
    s.scoring.breakCombo(true);
    const fell = look();
    expect(fell.filter((w) => /^[×\d]$/.test(w))).toEqual(['×', '1', '0']);
    for (let i = 0; i < 50; i++) look();
    expect(look()).toContain('×5');
    // Half of a long row is still worth five.
    const long = corner(32, 0, 3);
    long.s.scoring.breakCombo(true);
    expect(long.look()).toContain('×5');
  });
});

describe('the name of a neighborhood', () => {
  it.each([[390, 844, true], [320, 568, true], [1440, 900, false]] as const)('comes once at every border, after the word for the landing, and nothing drives it away: %i×%i', (w, h, touch) => {
    const phone = new Phone(w, h);
    phone.ui.touch = touch;
    phone.store.data.rides = 20;
    Object.assign(phone.store.data.told, { ride: true, boost: true, back: true, forward: true });
    phone.begin(11);
    /** Of every border: how often the sign came up, how long it waited, and how long it hung there. */
    const borders: { name: string; at: number; times: number; late: number; up: number }[] = [];
    const { arrive } = phone.hud;
    phone.hud.arrive = (stage, cycle) => {
      arrive.call(phone.hud, stage, cycle);
      borders.push({ name: STAGES[stage]!.name, at: phone.time, times: 0, late: 0, up: 0 });
    };
    let was = false;
    let flew = false;
    /** When he was last on the road. */
    let down = 0;
    for (let t = 0; t < 420 && borders.length < 8; t += 1 / 60) {
      phone.session.helmets = GAME.helmets;
      phone.thumb(LATE);
      // Somebody who turns on every hill.
      const flies = phone.session.bike.mode === 'air';
      if (flew && !flies) phone.hud.shout('BACKFLIP!', C.cyan, false, 1.2, 3);
      flew = flies;
      if (!flies) down = phone.time;
      const ps = phone.picture();
      const now = borders.at(-1);
      if (!now) continue;
      const there = ps.some((p) => p.what === now.name && Math.abs((p.x0 + p.x1) / 2 - phone.ui.w / 2) < phone.ui.w * 0.25 && p.y1 < phone.ui.h * 0.4);
      if (there) {
        now.up += 1 / 60;
        expect(ps.map((p) => p.what)).not.toContain('BACKFLIP!');
        if (!was) {
          if (!now.times++) now.late = phone.time - now.at;
          // It needs a fifth of a second to open, and by then he may be off again.
          expect(phone.time - down < 0.3 || now.late > 2.5, `${now.name} in the air`).toBe(true);
        }
      }
      was = there;
    }
    expect(borders.length).toBe(8);
    for (const b of borders.slice(0, -1)) {
      expect(b.times, b.name).toBe(1);
      expect(b.late, b.name).toBeLessThan(4);
      expect(b.up, b.name).toBeGreaterThan(2);
    }
  });
});

describe('a keyboard or a gamepad', () => {
  /** The first ride on a large screen: every telling thing in it, with the seconds it was there and where. */
  const watch = (pad: boolean, seconds: number): Map<string, { from: number; to: number; x: number; y: number }> => {
    const phone = new Phone(1280, 720);
    phone.ui.touch = false;
    phone.hud.pad = pad;
    phone.begin(7920);
    const seen = new Map<string, { from: number; to: number; x: number; y: number }>();
    for (let t = 0; t < seconds; t += 1 / 60) {
      phone.thumb(LATE);
      for (const p of phone.picture().filter(telling)) {
        const it = seen.get(p.what) ?? { from: t, to: t, x: p.x0 / phone.ui.w, y: p.y0 / phone.ui.h };
        it.to = t;
        seen.set(p.what, it);
      }
    }
    return seen;
  };

  it('gets the same line, with the name of the thing to hold', () => {
    expect([...watch(false, 8).keys()]).toEqual(['HOLD SPACE TO DIVE.', 'LET GO TO FLY.']);
    expect([...watch(true, 8).keys()]).toEqual(['HOLD A TO DIVE.', 'LET GO TO FLY.']);
  });

  it('is shown its other keys once, for a few seconds, low in the corner behind him', () => {
    const keys = [...watch(false, 180)].filter(([what]) => what.startsWith('key-'));
    expect(keys.map(([what]) => what)).toEqual(['key-shift', 'key-left', 'key-right']);
    for (const [what, k] of keys) {
      expect(k.to - k.from, what).toBeLessThan(5.1);
      expect(k.x, what).toBeLessThan(0.3);
      expect(k.y, what).toBeGreaterThan(0.85);
    }
  });
});

describe('the name of a place on a phone held sideways', () => {
  it('hangs in its corner from the arrival on, above every hill', () => {
    const phone = new Phone(760, 340);
    phone.store.data.told.ride = true;
    for (const [stage, lap] of [[1, 0], [9, 0], [2, 1]] as const) {
      phone.begin(4, { stage, intro: false, stay: true });
      phone.hud.arrive(stage, lap);
      let signs = 0;
      for (let t = 0; t < 4; t += 1 / 60) {
        phone.thumb(LATE);
        const ps = phone.picture().filter((p) => p.text);
        const names = ps.filter((p) => p.what === STAGES[stage]!.name);
        for (const p of names) {
          expect(p.x0).toBeGreaterThan(phone.ui.w * 0.6);
          expect(p.y1).toBeLessThan(50);
        }
        const laps = ps.filter((p) => p.what === `LAP ${lap + 1}`);
        if (laps.length) expect(laps[0]!.x1).toBeLessThan(names[0]!.x0);
        // The sign has a shadow under its letters.
        if (names.length > 1) signs++;
        expect(laps.length > 0).toBe(lap > 0 && names.length > 1);
      }
      expect(signs).toBeGreaterThan(110);
    }
  });
});
