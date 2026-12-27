import { readFileSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CarId, Happening, SectionId, WeaponId } from '../src/rideout/Contract.ts';
import { moodOf } from '../src/art/rideout/street/Hours.ts';
import { Session } from '../src/game/Session.ts';
import { PHYSICS, PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { Pedals } from '../src/player/Pedals.ts';
import { CASUAL, GOOD, RidePilot, type Skill } from '../src/rideout/Pilot.ts';
import { RideOut, idle } from '../src/rideout/RideOut.ts';
import { RACE } from '../src/rideout/Rivals.ts';
import { PLAYERS, arrange, players, type Levels, type Moment, type Night, type Part } from '../src/systems/Arrangement.ts';
import { Audio, STAGE_SONGS, type RideSound } from '../src/systems/Audio.ts';
import { AMBIENCE, KITS, SFX, SONGS } from '../src/systems/AudioManifest.ts';
import { RideOutSound, type CrewKit } from '../src/systems/AudioRideOut.ts';
import { BAR, SongGrid, agrees, fit } from '../src/systems/Music.ts';
import { CHARTS, JINGLES, NOTES } from '../src/systems/MusicChart.ts';
import { FAST, Gale } from '../src/systems/Gale.ts';
import { DEFAULT_SETTINGS } from '../src/systems/Storage.ts';
import { smoothstep } from '../src/utils/Math.ts';

const PARTS = ['rideout', 'rideout-park', 'rideout-square', 'rideout-sunset', 'rideout-finale'] as const;
const WEAPONS: (WeaponId | null)[] = [null, 'paper', 'bread', 'umbrella', 'fish', 'noodle', 'balloon', 'linzer'];
const CARS: CarId[] = ['taxi', 'sedan', 'van', 'truck', 'bus', 'carriage'];

/** `t`: when it was asked for, `at`: when it begins. */
interface Heard { t: number; at: number; name: string; volume: number; rate: number; side: number; near: number; take: number | undefined }

/** Somebody who writes down what the engine is asked for. */
function ear(): { kit: CrewKit; heard: Heard[]; now: { t: number } } {
  const heard: Heard[] = [];
  const now = { t: 0 };
  const note = (name: string, volume = 1, rate = 1, side = 0, near = 1, take?: number, later = 0): void => void heard.push({ t: now.t, at: now.t + later, name, volume, rate, side, near, take });
  return {
    heard, now,
    kit: {
      from: note, play: (name, volume, rate, later) => note(name, volume, rate, 0, 1, undefined, later), climb: () => note('ro-place'),
      swell: (name) => note(name), lead: () => {}, fall: () => {},
    },
  };
}

/** The most new noises within a tenth of a second, by when they are asked for and by when they begin. */
const heaps = (heard: readonly Heard[]): [asked: number, begun: number] =>
  [heard.map((h) => h.t), heard.map((h) => h.at)].map((ts) => Math.max(...ts.map((t) => ts.filter((o) => o >= t && o < t + 0.1).length))) as [number, number];

function listen(skill: Skill, seed: number, evening?: number): { heard: Heard[]; ride: RideOut; loudest: number } {
  const { kit, heard, now } = ear();
  const ride = new RideOut(seed, undefined, evening), pilot = new RidePilot(skill, seed), crew = new RideOutSound(kit);
  let loudest = 0;
  ride.listener = (h) => crew.react(h, ride);
  for (let i = 0; i < 200 * 60 && ride.phase !== 'over'; i++) {
    now.t = i / 60;
    for (let k = 0; k < 2; k++) ride.step(pilot.decide(ride, 1 / 120), 1 / 120);
    crew.follow(ride, 1 / 60, false);
    expect(crew.scrape).toBeLessThanOrEqual(1);
    loudest = Math.max(loudest, ...Object.values(crew.air));
  }
  return { heard, ride, loudest };
}

/** Whoever has been struck, in one frame: seconds since then, and what one sees of him. */
interface Frame { s: number; x: number; up: boolean; pose: string | undefined; over: string | null | undefined }

/** One real blow at full speed, with nobody else near: everything one hears after it, in seconds since then, and what one sees meanwhile. */
function blow(weapon: WeaponId | null, falls = false): { after: (Heard & { s: number })[]; seen: Frame[] } {
  const { kit, heard, now } = ear();
  const ride = new RideOut(5, 0.01), crew = new RideOutSound(kit), { sammy } = ride, foe = ride.rivals.find((r) => r.id === 'boom')!;
  const seen: Frame[] = [];
  let struck = -1;
  ride.listener = (h) => {
    if (h.kind === 'hit') struck = now.t;
    crew.react(h, ride);
  };
  const go = (frames: number, swing = false): void => {
    for (let i = 0; i < frames; i++) {
      now.t += 1 / 60;
      for (let k = 0; k < 2; k++) ride.step({ ...idle(), swing: swing && k === 0 && i === 0 }, 1 / 120);
      crew.follow(ride, 1 / 60, false);
      if (struck < 0) continue;
      seen.push({ s: now.t - struck, x: foe.x, up: foe.y > 0.12, pose: foe.shows?.pose, over: foe.shows?.over });
      // Nobody strikes back in the middle of the story.
      sammy.safe = 1;
    }
  };
  // Until the last of them has seen that it is green.
  go(90);
  Object.assign(sammy, { x: 0, z: 70, v: 17 });
  // What he throws goes straight on, so whoever is to get it rides in front of him.
  const at = weapon === 'balloon' ? { x: 0.3, z: 74 } : { x: 1.2, z: 70.2 };
  for (const r of ride.rivals) Object.assign(r, r === foe ? { ...at, v: 17, weapon: null, balance: falls ? 0.04 : 1 } : { z: -230 });
  sammy.take(weapon);
  go(150, true);
  return { after: heard.filter((h) => h.t >= struck && !/oof|eww|whoa|place|bell/.test(h.name)).map((h) => ({ ...h, s: h.at - struck })), seen };
}

describe('the song of the ride-out', () => {
  it('goes from one part into the next without losing a beat', () => {
    const first = new SongGrid('rideout');
    for (const id of PARTS) {
      const grid = new SongGrid(id);
      expect(grid.sixteenth).toBe(first.sixteenth);
      const { stems } = SONGS[id];
      // Nobody hears the finale twice in one evening, so its tune may be half as long.
      expect(stems.lead.length).toBeCloseTo((id === 'rideout-finale' ? 8 : 16) * BAR * grid.sixteenth, 4);
      // All the others are shorter, and still in step after every round.
      for (const { length } of [...Object.values(stems), ...Object.values(KITS)]) expect((stems.lead.length / length) % 1).toBeCloseTo(0, 6);
      // Every chord begins on a beat, and the first one with the first bar.
      expect(CHARTS[id].chords[0]!.at).toBe(0);
    }
  });
});

describe('the noises of the ride-out', () => {
  it('has something to say to everything that can happen, and only things that exist', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(3), crew = new RideOutSound(kit);
    const who = ride.rivals.map((r) => r.id);
    const all: Happening[] = [
      { kind: 'steal' }, { kind: 'dry' }, { kind: 'land' }, { kind: 'fall', who: 'sammy', x: 0, z: 0 }, { kind: 'splash', x: 0, z: 0 }, { kind: 'close', x: 1 },
      { kind: 'door', x: 1, z: 1 }, { kind: 'jump', metres: 3 }, { kind: 'wheel', up: true, metres: 0 }, { kind: 'wheel', up: false, metres: 50 }, { kind: 'block', riders: 5 },
      { kind: 'place', now: 2, before: 3 }, { kind: 'pick', weapon: 'fish' }, { kind: 'broke', weapon: 'fish' }, { kind: 'catch', who: 'sammy' },
      { kind: 'crumbs', x: 0, y: 0, z: 0 }, { kind: 'splash', x: 0, z: 0, of: 'balloon' },
      ...WEAPONS.flatMap((weapon): Happening[] => [{ kind: 'swing', who: 'sammy', weapon }, { kind: 'hit', who: 'sammy', by: who[0]!, weapon, x: 0, z: 0, side: 1 }]),
      ...who.flatMap((id): Happening[] => [{ kind: 'hit', who: id, by: 'sammy', weapon: 'fish', x: 0, z: 0, side: 1 }, { kind: 'fall', who: id, x: 0, z: 0 }, { kind: 'bell', who: id }]),
      ...CARS.flatMap((car): Happening[] => [{ kind: 'bump', car, x: 0, z: 0 }, { kind: 'horn', car, x: 1 }]),
      ...(['cone', 'bags', 'barrier', 'pothole'] as const).map((car): Happening => ({ kind: 'bump', car, x: 0, z: 0 })),
    ];
    for (const h of all) {
      const before = heard.length;
      crew.react(h, ride);
      // Time goes by.
      for (let i = 0; i < 90; i++) crew.follow(ride, 1 / 60, false);
      expect(heard.length, JSON.stringify(h)).toBeGreaterThan(before);
    }
    ride.sammy.act = 'sit';
    crew.follow(ride, 1 / 60, false);
    expect(heard.at(-1)!.name).toBe('ro-dizzy');
    // Nobody cheers for whoever comes in too late, and for the first one they do so from both sides.
    const cheers = (place: number): number => {
      const before = heard.length;
      ride.place = place;
      crew.react({ kind: 'finish' }, ride);
      // Nobody comes in twice in the same moment.
      for (let i = 0; i < 60; i++) crew.follow(ride, 1 / 60, false);
      return heard.slice(before).filter((h) => h.name === 'ro-cheer').length;
    };
    expect([12, ride.evening.needs, 1].map(cheers)).toEqual([0, 1, 2]);
    for (const { name, take } of heard) {
      expect(SFX[name], name).toBeDefined();
      if (take !== undefined) expect(take, name).toBeLessThan(SFX[name]!.files.length);
    }
    // And nothing is fetched that is never played.
    const engine = readFileSync('src/systems/Audio.ts', 'utf8');
    const played = new Set(heard.map((h) => h.name));
    for (const name of Object.keys(SFX).filter((k) => k.startsWith('ro-'))) expect(played.has(name) || engine.includes(`'${name}'`), name).toBe(true);
  });

  it('lets nobody shout over a whole ride', () => {
    for (const [skill, seed] of [[GOOD, 3], [CASUAL, 5], [GOOD, 8]] as const) {
      const { heard, ride, loudest } = listen(skill, seed);
      expect(ride.phase).toBe('over');
      expect(loudest).toBeLessThan(1.6);
      const apart = (name: string, gap: number): void => {
        const ts = heard.filter((h) => h.name === name).map((h) => h.t);
        for (let i = 1; i < ts.length; i++) expect(ts[i]! - ts[i - 1]!, `${name} at ${ts[i]}`).toBeGreaterThan(gap);
      };
      apart('wheelie', 8.9);
      apart('ro-oof', 0.45);
      apart('pigeons', 0.9);
      // The pavement cheers for him, but not all the time.
      const cheers = heard.filter((h) => h.name === 'ro-cheer').length;
      expect(cheers).toBeGreaterThan(2);
      expect(cheers).toBeLessThan(26);
      for (const h of heard) {
        expect(Math.abs(h.side)).toBeLessThanOrEqual(0.8);
        expect(h.near).toBeGreaterThan(0);
        expect(h.volume * h.near).toBeLessThanOrEqual(1);
      }
      // Never more than a handful of new noises within a tenth of a second. One balloon that knocks two of them off makes nine.
      for (const h of heard) expect(heard.filter((o) => o.t >= h.t && o.t < h.t + 0.1).length, `at ${h.t}`).toBeLessThan(10);
    }
  });

  it.each([[1, 5], [6, 10], [11, 15]])('can be followed from evening %i to evening %i, and foam does not go on for ever', (from, to) => {
    for (let n = from; n <= to; n++) {
      const { heard } = listen(n % 2 ? GOOD : CASUAL, 1000 + n * 77, n), [asked, begun] = heaps(heard);
      // As above: what is asked for in one moment does not all begin in it.
      expect(asked, `evening ${n}`).toBeLessThan(10);
      expect(begun, `evening ${n}`).toBeLessThan(8);
      // On some evenings foam hits somebody forty times. In full one hears it about ten times, and it does not bounce much oftener.
      const foam = heard.filter((h) => h.name === 'ro-noodle'), full = foam.filter((h) => h.volume * h.near > 0.9).length;
      expect(full, `evening ${n}`).toBeLessThan(14);
      expect(heard.filter((h) => h.name === 'hop').length, `evening ${n}`).toBeLessThan(30);
    }
  });

  it('keeps away what matters least, whatever happens at once', () => {
    const { kit, heard, now } = ear();
    const ride = new RideOut(4), crew = new RideOutSound(kit), who = ride.rivals.map((r) => r.id), { x, z } = ride.sammy;
    let dice = 7;
    const roll = (n: number): number => (dice = (dice * 48271) % 2147483647) % n;
    const some = <T>(of: readonly T[]): T => of[roll(of.length)]!;
    const any = (): Happening => some<() => Happening>([
      () => ({ kind: 'hit', who: some(who), by: some(['sammy', ...who] as const), weapon: some(WEAPONS), x: x + 1, z: z + roll(20), side: 1 }), () => ({ kind: 'swing', who: some(['sammy', ...who] as const), weapon: some(WEAPONS) }),
      () => ({ kind: 'fall', who: some(who), x, z: z + roll(9) }), () => ({ kind: 'bump', car: some(CARS), x: x + 1, z }), () => ({ kind: 'horn', car: some(CARS), x: 1 }), () => ({ kind: 'bell', who: some(who) }),
      () => ({ kind: 'land' }), () => ({ kind: 'pick', weapon: some(WEAPONS)! ?? 'fish' }), () => ({ kind: 'steal' }), () => ({ kind: 'splash', x, z }), () => ({ kind: 'close', x: 1 }), () => ({ kind: 'finish' }),
    ])();
    for (let i = 0; i < 1800; i++) {
      now.t = i / 60;
      for (let k = i % 90 < 30 ? 1 + roll(4) : 0; k > 0; k--) crew.react(any(), ride);
      crew.follow(ride, 1 / 60, false);
    }
    expect(heard.length).toBeGreaterThan(300);
    expect(Math.max(...heaps(heard))).toBe(9);
    // Four are enough for a rattle, and for what two others do. What he does and gets himself is heard all the same.
    const names = (...told: Happening[]): string[] => {
      for (let i = 0; i < 60; i++) crew.follow(ride, 1 / 60, false);
      heard.length = 0;
      for (const h of told) crew.react(h, ride);
      crew.follow(ride, 1 / 60, false);
      return heard.map((h) => h.name);
    };
    const busy: Happening[] = [{ kind: 'pick', weapon: 'fish' }, { kind: 'horn', car: 'taxi', x: 1 }, { kind: 'close', x: 1 }];
    expect(names(...busy, { kind: 'land' }, { kind: 'hit', who: who[1]!, by: who[2]!, weapon: 'bread', x: x + 1, z, side: 1 }, { kind: 'hit', who: 'sammy', by: who[2]!, weapon: 'bread', x, z, side: 1 }, { kind: 'fall', who: 'sammy', x, z }))
      .toEqual(['ro-grab', 'ro-pick', 'ro-horn', 'ro-close', 'ro-bread', 'crash']);
    ride.place = 1;
    expect(names(...busy, { kind: 'finish' })).toEqual(['ro-grab', 'ro-pick', 'ro-horn', 'ro-close', 'ro-cheer', 'ro-cheer']);
    // Two of a kind say as much as three.
    expect(names(...[0, 1, 2].map((k): Happening => ({ kind: 'hit', who: who[k]!, by: 'sammy', weapon: 'noodle', x: x + k - 1, z, side: 1 })))).toEqual(['ro-noodle', 'ro-noodle']);
  });

  it('lets the crew have its say at the river, and then the sun set', () => {
    const { kit, heard, now } = ear();
    const ride = new RideOut(6), pilot = new RidePilot(GOOD, 6), crew = new RideOutSound(kit);
    let over = 0;
    for (let i = 0; !over || now.t < over + 60; i++) {
      now.t = i / 60;
      for (let k = 0; k < 2; k++) ride.step(over ? idle() : pilot.decide(ride, 1 / 120), 1 / 120);
      crew.follow(ride, 1 / 60, false);
      if (!over && ride.phase === 'over') over = now.t;
    }
    const said = heard.filter((h) => h.t > over && /^ro-(bell|whoa)$/.test(h.name)).map((h) => h.t - over);
    expect(said.filter((t) => t < 12).length).toBeGreaterThan(3);
    expect(said.filter((t) => t >= 45).length).toBeLessThan(4);
  });

  it('comes from where it happens', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    const z = ride.sammy.z;
    crew.react({ kind: 'splash', x: ride.sammy.x - 3, z: z + 2 }, ride);
    for (let i = 0; i < 60; i++) crew.follow(ride, 1 / 60, false);
    crew.react({ kind: 'splash', x: ride.sammy.x + 3, z: z + 20 }, ride);
    for (let i = 0; i < 60; i++) crew.follow(ride, 1 / 60, false);
    const [left, right] = heard.filter((h) => h.name === 'ro-splash');
    expect(left!.side).toBeLessThan(-0.4);
    expect(right!.side).toBeGreaterThan(0);
    expect(right!.near).toBeLessThan(left!.near * 0.5);
    crew.react({ kind: 'splash', x: 0, z: z + 200 }, ride);
    expect(heard.filter((h) => h.name === 'ro-splash')).toHaveLength(2);
  });

  it('tells one thing after the other, and only what matters', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    const by = ride.rivals[0]!, { x, z } = ride.sammy;
    [by.x, by.z] = [x + 1, z];
    const names = (...told: Happening[]): string[] => {
      heard.length = 0;
      for (const h of told) crew.react(h, ride);
      for (let i = 0; i < 60; i++) crew.follow(ride, 1 / 60, false);
      return heard.map((h) => h.name);
    };
    const swing: Happening = { kind: 'swing', who: by.id, weapon: 'bread' }, hit: Happening = { kind: 'hit', who: 'sammy', by: by.id, weapon: 'bread', x, z, side: 1 };
    // Whoever misses him is heard, and whoever hits him is heard by the hit.
    expect(names(swing)).toEqual(['ro-swing']);
    expect(names(swing, hit)).toEqual(['ro-bread']);
    // A long wheelie is worth a tune, unless it ends in somebody's bread or on the road.
    const down: Happening = { kind: 'wheel', up: false, metres: 60 };
    expect(names(hit, down)).toEqual(['ro-bread', 'wheel-down']);
    ride.sammy.act = 'fall';
    expect(names(down, { kind: 'fall', who: 'sammy', x, z })).toEqual(['crash']);
    ride.sammy.act = 'ride';
    expect(names(down)).toEqual(['wheel-down']);
    ride.phase = 'ride';
    expect(names(down)).toEqual(['wheel-down', 'wheelie']);
  });

  it('gives everything one can hold a sound of its own, from the hand that goes up to what is left of it', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit), foe = ride.rivals[0]!, { x, z } = ride.sammy;
    const own = new Map<string, WeaponId | null>();
    const say = (weapon: WeaponId | null, ...told: Happening[]): void => {
      heard.length = 0;
      for (const h of told) crew.react(h, ride);
      for (let i = 0; i < 90; i++) crew.follow(ride, 1 / 60, false);
      for (const h of heard.filter((o) => /^ro-(grab|swing|break|shove|paper|bread|umbrella|fish|noodle|splash|yum)$/.test(o.name))) {
        const key = `${h.name} ${h.take}`, whose = h.take === undefined ? weapon : (own.get(key) ?? weapon);
        expect(whose, key).toBe(weapon);
        own.set(key, weapon);
      }
    };
    for (const weapon of WEAPONS) {
      for (let i = 0; i < 2; i++) say(weapon, { kind: 'swing', who: 'sammy', weapon });
      say(weapon, { kind: 'hit', who: foe.id, by: 'sammy', weapon, x, z, side: 1 });
      if (weapon) say(weapon, { kind: 'pick', weapon }, { kind: 'broke', weapon });
      [foe.x, foe.z, foe.act, foe.at, foe.weapon] = [x + 1, z, 'swing', 0, weapon];
      say(weapon);
      foe.act = 'ride';
    }
    // Eight hands that go up, six things to swing with two takes each, and five that break. What is thrown does neither.
    const count = (name: string): number => [...own.keys()].filter((k) => k.startsWith(`${name} `)).length;
    expect([count('ro-grab'), count('ro-swing'), count('ro-break')]).toEqual([8, 12, 5]);
  });

  it('says when a blow will fall, however heavy it is, and falls silent if somebody gets in first', () => {
    const { kit } = ear();
    const heard: { name: string; at: number; side: number }[] = [], stopped: string[] = [];
    const ride = new RideOut(1), foe = ride.rivals[0]!;
    const crew = new RideOutSound({ ...kit, from: (name, _v, _r, side, _n, _t, later = 0) => (heard.push({ name, at: ride.t + later, side }), { stop: () => void stopped.push(name) }) });
    /** Lifts a hand that comes down after `wind` seconds, or is stopped after `until`. */
    const raise = (wind: number, ahead: number, until = wind): void => {
      heard.length = stopped.length = 0;
      [foe.x, foe.z, foe.act] = [ride.sammy.x + 1, ride.sammy.z + ahead, 'swing'];
      for (let i = 1; i / 60 <= until + 1e-6; i++) {
        ride.t = 10 + i / 60;
        foe.at = (0.5 * i) / 60 / wind;
        crew.follow(ride, 1 / 60, false);
      }
      foe.act = 'ride';
      crew.follow(ride, 1 / 60, false);
    };
    for (const wind of [0.5, 0.58, 0.7]) {
      raise(wind, 1);
      expect(heard.map((h) => h.name)).toEqual(['ro-grab', 'ro-raise']);
      expect(heard[1]!.side).toBeGreaterThan(0.3);
      // Nearly half a second of it, which is over when the arm comes down.
      expect(Math.abs(heard[1]!.at + 0.466 - 10 - wind)).toBeLessThan(0.002);
    }
    raise(0.5, 1, 0.3);
    expect(stopped).toEqual(['ro-raise']);
    expect(ride.t).toBeCloseTo(10.3, 5);
    // Whoever is further in front has somebody else in mind.
    raise(0.5, 5);
    expect(heard).toEqual([]);
  });

  it('tells with closed eyes what somebody has been struck by, and just when one sees it', () => {
    /** After the slap, and with which hand: an arm that flutters or wobbles belongs to one weapon only. */
    const what = (w: WeaponId | null, falls = false): string[] => blow(w, falls).after.filter((h) => h.s > 0.12).map((h) => (h.take === undefined || h.name !== 'ro-swing' ? h.name : `${h.name} ${WEAPONS[Math.floor(h.take / 2)]}`));
    const stands = {
      shove: what(null), paper: what('paper'), bread: what('bread'), umbrella: what('umbrella'), fish: what('fish'), noodle: what('noodle'), balloon: what('balloon'),
    };
    const page = 'ro-swing paper', slips = 'ro-swing fish';
    expect(stands).toEqual({
      shove: [], paper: [page, page, page, page, 'toss'], bread: ['wheel-down'], umbrella: ['launch', 'land-soft'], fish: [slips, slips, slips], noodle: ['hop', 'hop'], balloon: ['splash'],
    });
    // One too many: the same story, shorter, and the bicycle has the last word.
    expect(what(null, true)).toEqual(['clatter']);
    expect(what('paper', true)).toEqual([page, page, 'toss', 'clatter']);
    expect(what('bread', true)).toEqual(['wheel-down', 'clatter']);
    expect(what('umbrella', true)).toEqual(['launch', 'land-soft', 'clatter']);
    expect(what('noodle', true)).toEqual(['hop', 'clatter', 'hop']);
    expect(what('balloon', true)).toEqual(['splash', 'clatter']);

    /** The first frame after `from` in which it looks like that. */
    const when = (seen: readonly Frame[], looks: (f: Frame) => boolean, from = 0): number => seen.find((f) => f.s > from && looks(f))!.s;
    for (const falls of [false, true]) {
      const at = (w: WeaponId | null, name: string): { ss: number[]; seen: Frame[] } => {
        const { after, seen } = blow(w, falls);
        return { ss: after.filter((h) => h.name === name).map((h) => h.s), seen };
      };
      const paper = at('paper', 'toss'), bread = at('bread', 'wheel-down'), umbrella = at('umbrella', 'land-soft'), noodle = at('noodle', 'hop'), balloon = at('balloon', 'splash');
      expect(paper.ss[0]).toBeCloseTo(when(paper.seen, (f) => f.over !== 'sheet', 0.1), 5);
      expect(bread.ss[0]).toBeCloseTo(when(bread.seen, (f) => f.pose !== 'wheel', 0.1), 5);
      expect(umbrella.ss[0]).toBeCloseTo(when(umbrella.seen, (f) => !f.up, 0.2), 5);
      expect(noodle.ss[0]).toBeCloseTo(when(noodle.seen, (f) => !f.up, 0.2), 5);
      expect(noodle.ss[1]).toBeCloseTo(when(noodle.seen, (f) => !f.up, when(noodle.seen, (f) => f.up, noodle.ss[0]! + 0.02)), 5);
      // Down he goes, and the water answers.
      expect(balloon.ss[0]! - when(balloon.seen, (f) => f.pose === 'sit')).toBeCloseTo(0.1, 5);
      // A bicycle never lies on the road while its rider is still on his way.
      if (falls) for (const w of WEAPONS.slice(0, 7)) {
        const { ss, seen } = at(w, 'clatter');
        expect(ss, `${w}`).toHaveLength(1);
        const rests = seen.find((f) => Math.abs(f.s - ss[0]!) < 1e-6)!;
        expect([rests.up, rests.pose], `${w}`).toEqual([false, undefined]);
        expect(ss[0]!, `${w}`).toBeGreaterThan(0.3);
      }
    }
    // The fish goes from side to side, and with every turn one hears it slip.
    const fish = blow('fish'), slippery = fish.after.filter((h) => h.name === 'ro-swing');
    const turns = fish.seen.filter((f, i, all) => i > 1 && Math.sign(f.x - all[i - 1]!.x) !== Math.sign(all[i - 1]!.x - all[i - 2]!.x)).map((f) => f.s);
    for (const h of slippery) expect(Math.min(...turns.map((s) => Math.abs(s - h.s))), `at ${h.s}`).toBeLessThan(0.15);
    for (let i = 1; i < slippery.length; i++) expect(slippery[i]!.volume).toBeLessThan(slippery[i - 1]!.volume);
  });

  it('tells the joke with the foam in full once, then in short', () => {
    const [boing, ...bounces] = blow('noodle').after.filter((h) => h.name === 'ro-noodle' || h.name === 'hop');
    expect(boing!.volume * boing!.near).toBe(1);
    expect(bounces.map((h) => h.name)).toEqual(['hop', 'hop']);
    // Each one smaller, and higher.
    const loud = [boing!, ...bounces].map((h) => h.volume * h.near * SFX[h.name]!.gain);
    for (let i = 1; i < loud.length; i++) expect(loud[i]!).toBeLessThan(loud[i - 1]! * 0.8);
    expect(bounces[1]!.rate).toBeGreaterThan(bounces[0]!.rate * 1.1);

    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit), { x, z } = ride.sammy;
    /** Foam for these, who come down again so many times, and then a while in which nothing happens. */
    const foam = (who: readonly number[], wait: number): Heard[] => {
      heard.length = 0;
      const hit = who.map((i) => ride.rivals[i]!);
      hit.forEach((r, i) => {
        [r.x, r.y, r.z] = [x + (i ? -1 : 1), 0, z];
        crew.react({ kind: 'hit', who: r.id, by: 'sammy', weapon: 'noodle', x: r.x, z, side: i ? -1 : 1 }, ride);
      });
      for (let i = 1; i <= wait * 60; i++) {
        for (const r of hit) r.y = i < 80 ? Math.abs(Math.sin(i / 8)) * 0.6 : 0;
        crew.follow(ride, 1 / 60, false);
      }
      return heard.filter((h) => h.name === 'ro-noodle' || h.name === 'hop');
    };
    const sum = (hs: readonly Heard[], name: string): number => hs.filter((h) => h.name === name).reduce((n, h) => n + h.volume * h.near, 0);
    // On both sides at once: the second one answers the first, and one of them bounces for both.
    const two = foam([0, 1], 40);
    expect(two.map((h) => h.name)).toEqual(['ro-noodle', 'ro-noodle', 'hop', 'hop']);
    expect(two[1]!.volume).toBeLessThan(two[0]!.volume * 0.7);
    expect(two[1]!.at).toBeGreaterThan(two[0]!.at + 0.05);
    // Again and again: the blow is softer every time, and nothing bounces any more. After a while the joke is new again.
    const again = [foam([0], 2), foam([1], 2), foam([2], 2), foam([3], 2)];
    for (let i = 1; i < again.length; i++) {
      expect(sum(again[i]!, 'ro-noodle')).toBeLessThan(sum(again[i - 1]!, 'ro-noodle'));
      expect(sum(again[i]!, 'hop')).toBeLessThanOrEqual(sum(again[i - 1]!, 'hop'));
    }
    expect(sum(again[3]!, 'ro-noodle')).toBeGreaterThan(0.5);
    expect(again.map((hs) => hs.filter((h) => h.name === 'hop').length)).toEqual([2, 0, 0, 0]);
    foam([4], 40);
    const anew = foam([5], 2);
    expect(sum(anew, 'ro-noodle')).toBeGreaterThan(0.99);
    expect(sum(anew, 'hop')).toBeCloseTo(sum(again[0]!, 'hop'), 1);
  });

  it('never sounds as if it was him when it was not', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit), [a, b] = [ride.rivals[0]!, ride.rivals[1]!], { x, z } = ride.sammy;
    const names = (ahead: number, ...told: Happening[]): Heard[] => {
      heard.length = 0;
      for (const r of [a, b]) [r.x, r.z, r.act] = [x + 1, z + ahead, 'ride'];
      for (const h of told) crew.react(h, ride);
      for (let i = 0; i < 120; i++) crew.follow(ride, 1 / 60, false);
      return [...heard];
    };
    const between = (ahead: number, weapon: WeaponId | null): Happening[] =>
      [{ kind: 'swing', who: a.id, weapon }, { kind: 'hit', who: b.id, by: a.id, weapon, x: x + 1, z: z + ahead, side: 1 }, { kind: 'fall', who: b.id, x: x + 1, z: z + ahead }];
    for (const weapon of WEAPONS) {
      const mine = names(1, { kind: 'hit', who: b.id, by: 'sammy', weapon, x: x + 1, z: z + 1, side: 1 }), theirs = names(1, ...between(1, weapon));
      expect(mine[0]!.near, `${weapon}`).toBe(1);
      // Beside him one hears it, but nobody makes room for it, and further ahead there is less and less of it, until there is nothing.
      expect(theirs.length, `${weapon}`).toBeGreaterThan(1);
      const loudest = (hs: readonly Heard[]): number => Math.max(0, ...hs.map((h) => h.near));
      const far = [1, 6, 12, 40].map((d) => loudest(names(d, ...between(d, weapon))));
      expect(far[0]!, `${weapon}`).toBeLessThanOrEqual(0.6);
      for (let i = 1; i < far.length; i++) expect(far[i]!, `${weapon}`).toBeLessThan(far[i - 1]!);
      expect(far[3], `${weapon}`).toBe(0);
      // What people think of him is for him alone.
      expect(theirs.some((h) => h.name === 'ro-oof' || h.name === 'ro-eww'), `${weapon}`).toBe(false);
    }
    // Somebody else rides into a cab right beside him. His own cab is his own.
    const bump: Happening = { kind: 'bump', car: 'taxi', x: x + 1, z: z + 1 };
    expect(names(1, bump).map((h) => [h.name, h.near < 0.61])).toEqual([['ro-bump', true]]);
    expect(names(9, bump).map((h) => [h.name, h.near])).toEqual([['ro-bump', 1]]);
    // The same goes for whatever stands or lies on the road, and as long as somebody is still in it, that is one crash.
    const at = { x: x + 0.5, z: z + 0.5 };
    Object.assign(ride.things[0]!, at, { id: 'puddle' });
    for (const [told, name] of [[{ kind: 'splash', ...at }, 'splash'], [{ kind: 'bump', car: 'cone', ...at }, 'carton'], [{ kind: 'bump', car: 'van', ...at }, 'ro-bump']] as const) {
      const [his] = names(9, told), [theirs] = names(0.5, told);
      expect([his!.name, his!.near, theirs!.name], name).toEqual([name, 1, name]);
      expect(theirs!.near, name).toBeLessThan(0.61);
      heard.length = 0;
      for (const r of [a, b]) r.z = z + 9;
      for (let i = 0; i < 60; i++) {
        if (i < 30) crew.react(told, ride);
        crew.follow(ride, 1 / 60, false);
      }
      expect(heard.map((h) => h.name), name).toEqual([name]);
    }
    // One balloon bursts once, whomever it finds.
    expect(names(4, { kind: 'splash', x: x + 1, z: z + 4 }, { kind: 'hit', who: b.id, by: 'sammy', weapon: 'balloon', x: x + 1, z: z + 4, side: 1 }).filter((h) => h.name === 'ro-splash')).toHaveLength(1);
    // What he throws at nobody is heard where it comes down, and is softer than a hit.
    for (const [told, name] of [[{ kind: 'crumbs', x: x + 1, y: 0, z: z + 19 }, 'ro-break'], [{ kind: 'splash', x: x + 1, z: z + 19, of: 'balloon' }, 'ro-splash']] as const) {
      const [miss] = names(6, told);
      expect([miss!.name, miss!.near], name).toEqual([name, 1]);
      expect(miss!.volume, name).toBeLessThan(0.6);
    }
    // At the red light a bell is only a bell. In the race it says that somebody is right behind him.
    const bell: Happening = { kind: 'bell', who: a.id };
    ride.phase = 'wait';
    const idles = names(-1, bell)[0]!;
    ride.phase = 'ride';
    const comes = names(-1, bell)[0]!;
    expect([idles.name, comes.name]).toEqual(['ro-bell', 'ro-bell']);
    expect(idles.near).toBeLessThan(comes.near * 0.5);
    expect(idles.near).toBeGreaterThan(0.3);
  });

  it('counts places from the moment on when everybody is on his way', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    const notes = (t: number, place: number): number => {
      heard.length = 0;
      [ride.phase, ride.t, ride.place] = ['ride', t, place];
      crew.react({ kind: 'place', now: place, before: place + 1 }, ride);
      crew.follow(ride, 1 / 60, false);
      return heard.filter((h) => h.name === 'ro-place').length;
    };
    // Somebody has not seen yet that it is green. That is nothing to be proud of.
    expect([notes(0.2, 11), notes(0.9, 10)]).toEqual([0, 0]);
    // The next one he has overtaken himself.
    expect([notes(1.5, 9), notes(3, 8)]).toEqual([1, 1]);
  });

  it('gives every place a note, and the first one the highest', async () => {
    const { clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    await settled();
    const inside = audio as unknown as { mount(place: number, won: boolean): void; shot: (...a: unknown[]) => unknown; enter(part: string, on: number): void };
    const shots: { midi: number; volume: number }[] = [];
    inside.shot = (name, take, volume, rate) => void (name === 'ro-place' && shots.push({ midi: Math.round(NOTES['ro-place']![Number(take)]! + 12 * Math.log2(Number(rate))), volume: Number(volume) }));
    inside.enter('harlem', 0.01);
    /** The highest and the lowest note one hears for a place, over the length of the song. */
    const heard = (place: number, won = true): number[] => Array.from({ length: 90 }, () => {
      clock.now += 0.37;
      shots.length = 0;
      inside.mount(place, won);
      return Math.max(...shots.map((x) => x.midi));
    });
    const first = heard(1), all = Array.from({ length: 11 }, (_, i) => heard(i + 2));
    expect(Math.min(...first)).toBeGreaterThan(Math.max(...all.flat()));
    const mean = (x: number[]): number => x.reduce((p, q) => p + q, 0) / x.length;
    for (let i = 1; i < all.length; i++) expect(mean(all[i]!), `place ${i + 2}`).toBeLessThan(mean(all[i - 1]!));
    // Whoever loses one hears it softly.
    heard(3, false);
    expect(shots.map((x) => x.volume)).toEqual([0.45]);
  });

  it('rings in the race, once', () => {
    const { kit, heard } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    ride.phase = 'ride';
    for (let z = RACE - 30; z < RACE + 60; z += 0.2) {
      ride.sammy.z = z;
      crew.follow(ride, 1 / 60, false);
    }
    expect(heard.filter((h) => h.name === 'ro-lap')).toHaveLength(1);
  });

  it('has more and more people along the last metres before the river', () => {
    const { kit } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    ride.phase = 'ride';
    const crowd = (left: number): number => {
      ride.sammy.z = ride.course.length - left;
      crew.follow(ride, 1 / 60, false);
      return crew.air.crowd!;
    };
    expect(crowd(160)).toBe(0);
    expect(crowd(75)).toBeGreaterThan(0.4);
    expect(crowd(5)).toBeGreaterThan(crowd(75) * 1.6);
  });

  it('has an air for each part of the street', () => {
    const { kit } = ear();
    const ride = new RideOut(1), crew = new RideOutSound(kit);
    const at = (id: SectionId): Record<string, number> => {
      const s = ride.course.sections.find((o) => o.id === id)!;
      ride.sammy.z = (s.from + s.to) / 2;
      crew.follow(ride, 1 / 60, false);
      return { ...crew.air } as Record<string, number>;
    };
    expect(at('square').crowd!).toBeGreaterThan(at('harlem').crowd! * 2);
    expect(at('park').park!).toBeGreaterThan(1);
    expect(at('park').crowd!).toBe(0);
    expect(at('sunset').river!).toBeGreaterThan(0.5);
    for (const id of ['harlem', 'park', 'square', 'sunset'] as const) for (const k of Object.keys(at(id))) expect(AMBIENCE).toHaveProperty(k);
  });
});

interface Start { file: string; at: number; offset: number; rate: number }

/** A sound card that says yes to everything, writes down what it is told to play, and has a clock one can turn by hand. Files come at once, or when `line` is there. */
function card(line: Promise<void> = Promise.resolve()): { fetched: string[]; starts: Start[]; clock: { now: number } } {
  const fetched: string[] = [];
  const starts: Start[] = [];
  const clock = { now: 0 };
  const param = (): object => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = (): object => ({
    connect: (to: object) => to, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
  });
  class Source {
    buffer: { file: string } | null = null;
    playbackRate = param() as { value: number };
    onended: (() => void) | null = null;
    private begun: Start | null = null;
    connect(to: object): object { return to; }
    disconnect(): void {}
    addEventListener(): void {}
    start(at = 0, offset = 0): void {
      starts.push((this.begun = { file: this.buffer?.file ?? '', at: Math.max(at, clock.now), offset, rate: this.playbackRate.value }));
      // Over before the next one: nobody waits for a voice here.
      queueMicrotask(() => this.onended?.());
    }
    /** What is stopped before its time has never been heard. */
    stop(): void { if (this.begun && this.begun.at > clock.now) starts.splice(starts.indexOf(this.begun), 1); }
  }
  /** Both channels say the same, and whoever copies one of them takes the name along. */
  const buffer = (file: string, numberOfChannels = 2): object => {
    const b = { file, duration: 2, length: 96000, sampleRate: 48000, numberOfChannels, getChannelData: () => Object.assign(new Float32Array(100), { file: b.file, set: (from: { file?: string }) => void (b.file = from.file ?? '') }) };
    return b;
  };
  class Card {
    state = 'running';
    sampleRate = 48000;
    destination = node();
    createGain = node; createBiquadFilter = node; createDynamicsCompressor = node; createConvolver = node; createStereoPanner = node; createOscillator = node; createWaveShaper = node; createChannelSplitter = node;
    get currentTime(): number { return clock.now; }
    createBufferSource = (): Source => new Source();
    createBuffer = (channels: number): object => buffer('', channels);
    resume = (): Promise<void> => Promise.resolve();
    suspend = (): Promise<void> => Promise.resolve();
    decodeAudioData = (data: { file: string }): Promise<object> => Promise.resolve(buffer(data.file));
  }
  vi.stubGlobal('AudioContext', Card);
  vi.stubGlobal('fetch', (url: unknown) => {
    fetched.push(String(url));
    return line.then(() => ({ ok: true, arrayBuffer: () => Promise.resolve({ file: String(url) }) }));
  });
  return { fetched, starts, clock };
}
const settled = async (rounds = 40): Promise<void> => { for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0)); };

/** How far a moment is from the nearest bar line, if one of them is at 0. */
const BARS = 1.92;
const off = (t: number): number => Math.abs((((t % BARS) + BARS * 1.5) % BARS) - BARS / 2);
/** Of a loop in the ride-out: when its first downbeat was, or would have been. */
const zeroOf = (x: Start): number => x.at + 0.5 - x.offset;

describe('the band on the road', () => {
  afterEach(() => vi.unstubAllGlobals());

  interface Night2 { ride: RideOut; green: number; river: number; over: number; end: number; radio: number; parts: { id: string; bar: number; z: number; first: number }[] }

  /** Rides out on some evenings, one right after the other. */
  async function evenings(list: readonly { n: number; seed: number; wait: number; falls?: readonly number[] }[], read = 9): Promise<{ starts: Start[]; nights: Night2[]; audio: Audio }> {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    await settled();
    const nights: Night2[] = [];
    for (const { n, seed, wait, falls = [] } of list) {
      const ride = new RideOut(seed, wait, n), pilot = new RidePilot(GOOD, seed);
      const began = clock.now, heard = starts.length;
      const night: Night2 = { ride, green: 0, river: 0, over: 0, end: 0, radio: 0, parts: [] };
      const places: [number, number][] = [];
      ride.listener = (h) => {
        if (h.kind === 'go') night.green = clock.now;
        if (h.kind === 'finish') night.river = clock.now;
        audio.rideOut(h, ride);
      };
      for (let i = 0; !night.over || clock.now < night.over + read; i++) {
        clock.now = began + (i + 1) / 60;
        for (let k = 0; k < 2; k++) ride.step(ride.phase === 'over' ? idle() : pilot.decide(ride, 1 / 120), 1 / 120);
        if (falls.some((t) => Math.abs(ride.t - t) < 1 / 120)) audio.fall();
        audio.along(ride, 1 / 60, false);
        if (ride.phase === 'over' && !night.over) night.over = clock.now;
        places.push([clock.now, ride.sammy.z]);
        if (i % 20 === 0) await settled(1);
      }
      night.end = clock.now;
      night.radio = starts.slice(heard).find((x) => x.file.includes('song-rideout-beat') && x.at > night.river)?.at ?? 0;
      const plan = arrange(n, moodOf(n, seed));
      const key = (id: string): Part => (id === 'rideout' ? 'harlem' : id.slice(8)) as Part;
      night.parts = starts.slice(heard).filter((x) => /song-rideout[\w-]*-lead/.test(x.file)).map((x) => {
        const id = /song-([\w-]+)-lead/.exec(x.file)![1]!, half = plan[key(id)].second ? 8 : 0;
        // At the red light it is there before its first bar, and everywhere else 20 ms.
        const bar = zeroOf(x) + half * BARS;
        return { id, bar, first: half, z: places.find(([t]) => t >= Math.max(bar, x.at))?.[1] ?? 0 };
      });
      nights.push(night);
    }
    return { starts, nights, audio };
  }

  it('begins with the green light, changes at the border of a district on a bar line, and ends on one behind the river', async () => {
    const { nights, starts } = await evenings([{ n: 1, seed: 3, wait: 3.2 }, { n: 2, seed: 4, wait: 1.5, falls: [12, 31.2, 32.4, 60] }]);
    for (const { parts, green, river, radio, ride } of nights) {
      expect(parts.map((p) => p.id)).toEqual([...PARTS]);
      // Under the results the loudspeaker from the red light is on again. It has no tune, so nobody has to unpack one.
      expect(radio).toBeGreaterThan(river);
      expect(Math.abs((parts[0]!.bar - green) % (16 * BARS))).toBeLessThan(0.02);
      const borders = [...ride.course.sections.map((s) => s.from), ride.course.length - 300];
      for (let i = 1; i < 5; i++) {
        // However often he falls: the band never loses the beat.
        expect(off(parts[i]!.bar - parts[0]!.bar)).toBeLessThan(0.001);
        // Half a bar is the most it can miss by, and a boost or a fall in the very last moment comes on top.
        expect(Math.abs(parts[i]!.z - borders[i]!)).toBeLessThan(34);
      }
      const [end, ...more] = starts.filter((x) => /ro-(finish|late)/.test(x.file) && x.at > green && x.at < river + 5);
      expect(more).toEqual([]);
      expect(end!.file).toContain(ride.made ? 'ro-finish' : 'ro-late');
      expect(off(end!.at - parts[0]!.bar)).toBeLessThan(0.001);
      expect(end!.at - river).toBeGreaterThan(0);
      expect(end!.at - river).toBeLessThan(BARS + 0.15);
      // Nobody plays into the last chord.
      expect(radio + 0.02 - end!.at).toBeGreaterThan(3);
      // Over the last metres a drum counts along, faster and faster, and it stops at the river.
      const roll = starts.filter((x) => x.file.includes('snare') && x.at > green && x.at < river + 5).map((x) => river - x.at), first = Math.max(...roll);
      expect(roll.length).toBeGreaterThan(20);
      expect(first).toBeLessThan(18);
      expect(Math.min(...roll)).toBeGreaterThan(-0.12);
      expect(roll.filter((t) => t < 3).length).toBeGreaterThan(2 * roll.filter((t) => t > first - 3).length);
    }
    // The shout comes with the light, and four beats before it the bell; or what is left of them.
    const go = starts.filter((x) => x.file.includes('ro-go')), count = starts.filter((x) => x.file.includes('ro-count'));
    nights.forEach(({ green }, i) => {
      expect(Math.abs(go[i]!.at - green)).toBeLessThan(0.02);
      expect(Math.abs(count[i]!.at + BARS - count[i]!.offset - green)).toBeLessThan(0.02);
    });
  });

  it('has nobody play twice, and nobody left over afterwards', async () => {
    const { nights, audio } = await evenings([{ n: 3, seed: 5, wait: 1.5 }]);
    const inside = audio as unknown as { songs: { id: string; stems: object }[]; buffers: Map<string, unknown> };
    // Only the loudspeaker, and only its files are still in the memory.
    expect(inside.songs.map((s) => s.id)).toEqual(['rideout']);
    expect([...inside.buffers.keys()].filter((f) => /song-/.test(f) && !/song-rideout-(bed|other|beat|lead|riff)/.test(f))).toEqual([]);
    expect(nights[0]!.parts).toHaveLength(5);
    expect(inside.buffers.has('audio/song-rideout-lead.mp3')).toBe(false);
    audio.place(0);
    await settled();
    audio.update(QUIET, 1 / 60);
    expect(inside.songs.filter((s) => s.id !== 'williamsburg').length).toBeLessThanOrEqual(1);
  });

  it('comes in later when the files do', async () => {
    let arrive!: () => void;
    const { starts, clock } = card(new Promise((r) => (arrive = r)));
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    const ride = new RideOut(3), pilot = new RidePilot(GOOD, 3);
    ride.listener = (h) => audio.rideOut(h, ride);
    for (let i = 0; ride.t < 50; i++) {
      clock.now = (i + 1) / 60;
      for (let k = 0; k < 2; k++) ride.step(pilot.decide(ride, 1 / 120), 1 / 120);
      if (ride.t > 6) arrive();
      audio.along(ride, 1 / 60, false);
      if (i % 20 === 0) await settled(1);
    }
    const beds = starts.filter((x) => /song-rideout[\w-]*-bed/.test(x.file));
    expect(beds.map((x) => x.file.replace(/.*song-|-bed.*/g, ''))).toEqual(['rideout', 'rideout-park']);
    expect(beds[0]!.at).toBeGreaterThan(9);
    expect(beds[0]!.at).toBeLessThan(11);
  });

  it('plays horns, bells and licks on the beat, in the chord of the moment they are heard', async () => {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    await settled();
    const ride = new RideOut(3, 1);
    while (ride.phase === 'wait') {
      clock.now += 1 / 60;
      ride.step(new RidePilot(GOOD, 3).decide(ride, 1 / 60), 1 / 60);
      audio.along(ride, 1 / 60, false);
      // The bass of the evening is on its way.
      await settled(1);
    }
    const bed = starts.find((x) => x.file.includes('song-rideout-bed'))!;
    const zero = bed.at + 0.5 - bed.offset, grid = new SongGrid('rideout');
    const tuned: Happening[] = [...CARS.map((car): Happening => ({ kind: 'horn', car, x: 1 })), ...ride.rivals.map((r): Happening => ({ kind: 'bell', who: r.id })), { kind: 'steal' }, { kind: 'pick', weapon: 'fish' }];
    for (let i = 0; i < 200; i++) {
      clock.now += 0.27;
      audio.along(ride, 0.27, false);
      const before = starts.length;
      audio.rideOut(tuned[i % tuned.length]!, ride);
      // What one takes in hand rustles at once. The notes wait for the beat.
      const x = starts.slice(before).find((o) => /sfx-ro-(?!grab)/.test(o.file))!;
      const step = Math.round(grid.stepAt(x.at - zero) * 2) / 2;
      expect(Math.abs(grid.secondsAt(step) - (x.at - zero)), x.file).toBeLessThan(0.002);
      expect(12 * Math.log2(x.rate), `${x.file} at ${x.at}`).toBeCloseTo(fit(JINGLES[/sfx-(ro-[a-z]+)/.exec(x.file)![1]!]!, grid.chordAt(step)), 5);
      await settled(1);
    }
    // The big chord of the whole block lands on a beat, and never on a chord it does not agree with while a better one is near.
    let kept = 0;
    for (let i = 0; i < 64; i++) {
      clock.now += 1.13;
      audio.along(ride, 1.13, false);
      const before = starts.length;
      audio.rideOut({ kind: 'block', riders: 5 }, ride);
      const x = starts.slice(before).find((o) => o.file.includes('ro-block'))!;
      const lands = x.at - zero + (0.72 - x.offset) / x.rate, step = Math.round(grid.stepAt(lands) / 4) * 4;
      expect(Math.abs(grid.secondsAt(step) - lands)).toBeLessThan(0.002);
      expect(lands + zero - clock.now).toBeLessThan(1.7);
      const good = agrees(JINGLES['ro-block']!, grid.chordAt(step));
      if (!good) for (const later of [4, 8]) expect(agrees(JINGLES['ro-block']!, grid.chordAt(step + later))).toBe(false);
      if (good) kept++;
      await settled(1);
    }
    expect(kept).toBeGreaterThan(56);
  });
});

/** A bicycle that stands still. */
const QUIET: RideSound = { riding: true, alone: false, speed: 10, danger: 0, grounded: true, push: 0, crank: 0, air: 0, boosting: false, multiplier: 1, under: false, rain: 0, paused: false, energy: 0, x: 0, height: 0, vy: 0, airTime: 0, feat: false, ahead: Infinity, surface: 'street', wet: 0, snow: 0 };

describe('ten evenings in a row', () => {
  const nights = (mood: 'gold' | 'rose' | 'rain' | 'moon'): Night[] => Array.from({ length: 20 }, (_, i) => arrange(i + 1, mood));
  const sound = (s: Night[Part]): string => [s.second, s.tune, s.chords, s.drums].join();
  const parts = ['harlem', 'park', 'square', 'sunset'] as const;

  it('plays every part differently from the evening before, and no evening like another', () => {
    const all = nights('gold');
    for (const p of parts) {
      for (let i = 1; i < all.length; i++) expect(sound(all[i]![p]), `${p} on evening ${i + 1}`).not.toBe(sound(all[i - 1]![p]));
      expect(new Set(all.slice(0, 10).map((n) => sound(n[p]))).size, p).toBe(10);
    }
    expect(new Set(all.map((n) => parts.map((p) => sound(n[p])).join())).size).toBe(20);
    // The first time one hears the tune as it was written.
    expect(sound(all[0]!.harlem)).toBe([false, 'tttttttt', 'aaaaaaaa', 'oooooooo'].join());
  });

  it('has something nobody has heard yet for twelve evenings, and as much on the tenth as on the fifth', () => {
    // A part lasts about fifteen bars. Riffs and basses come round after eight of them, the tune after sixteen.
    const known = new Set<string>();
    const fresh = nights('gold').map((night) => {
      let bars = 0, isNew = 0;
      const tonight: string[] = [];
      for (const p of parts) for (let bar = 0; bar < 15; bar++) {
        const s = night[p], k = Math.floor(bar / 2) % 8, at = (bar + (s.second ? 8 : 0)) % 16;
        const what = [p, s.tune[k] === 't' ? at : at % 8, s.tune[k], s.chords[k], s.drums[k]].join();
        bars++;
        if (!known.has(what)) isNew++;
        tonight.push(what);
      }
      for (const w of tonight) known.add(w);
      return isNew / bars;
    });
    for (let n = 1; n < 12; n++) expect(fresh[n], `evening ${n + 1}`).toBeGreaterThan(0.25);
    expect(fresh.slice(6, 11).reduce((a, b) => a + b, 0) / 5).toBeGreaterThan(0.4);
  });

  it('leaves one of two basses at home where somebody brings a riff', () => {
    for (const mood of ['gold', 'rain'] as const) for (const n of nights(mood)) for (const p of parts) if (n[p].tune.includes('r')) expect(new Set(n[p].chords).size, p).toBe(1);
    // They go together with the tune, wherever it is played: no strong note of it is foreign to the other chords (see tools/audio/verify.ts score).
    for (const id of PARTS) expect(!!SONGS[id].stems.other, id).toBe('other' in CHARTS[id]);
  });

  it('is softer after the rain and by moonlight', () => {
    const soft = (mood: Parameters<typeof nights>[0]): number => nights(mood).flatMap((n) => parts.map((p) => n[p].drums.split('s').length - 1)).reduce((a, b) => a + b, 0);
    expect(soft('rain')).toBeGreaterThan(soft('gold') * 2);
    expect(soft('moon')).toBeGreaterThan(soft('gold') * 2);
    // But nobody rides home to brushes.
    for (const mood of ['gold', 'rose', 'rain', 'moon'] as const) for (const n of nights(mood)) expect(n.finale.drums).not.toContain('s');
  });

  it('answers the ride', () => {
    const out: Levels = { bed: 0, other: 0, beat: 0, soft: 0, skip: 0, top: 0, lead: 0, riff: 0 };
    const calm: Moment = { waits: false, down: false, lost: false, leads: false, all: false, bright: false };
    const hear = (n: Night[Part], bar: number, m: Partial<Moment>): Levels => ({ ...players(n, bar, { ...calm, ...m }, out) });
    const drums = (l: Levels): number => l.beat + l.soft + l.skip, tune = (l: Levels): number => l.lead + l.riff;
    for (const mood of ['gold', 'rain', 'moon'] as const) for (const n of nights(mood)) for (const p of [...parts, 'finale'] as const) for (let bar = 0; bar < 24; bar++) {
      const sheet = n[p], usual = hear(sheet, bar, {});
      // Somebody is always at the bass and somebody at the drums, and never two at the same place.
      expect([usual.bed, usual.other].sort()).toEqual([0, 1]);
      expect([usual.beat, usual.soft, usual.skip].filter((v) => v > 0)).toHaveLength(1);
      expect(usual.lead * usual.riff).toBe(0);
      for (const k of PLAYERS) { expect(usual[k]).toBeGreaterThanOrEqual(0); expect(usual[k]).toBeLessThanOrEqual(1); }
      // Far behind it gets thinner, in front there is one more, and with the whole block up everybody plays.
      const lost = hear(sheet, bar, { lost: true });
      expect(lost.soft).toBeGreaterThan(0);
      expect(tune(lost)).toBeLessThanOrEqual(tune(usual) * 0.6);
      expect(usual.top).toBe(0);
      expect(hear(sheet, bar, { leads: true }).top).toBeGreaterThan(0.5);
      const all = hear(sheet, bar, { all: true });
      expect([all.beat, tune(all), all.top > 0.5]).toEqual([1, 1, true]);
      for (const how of [{ down: true }, { waits: true }]) {
        expect(tune(hear(sheet, bar, how))).toBe(0);
        expect(drums(hear(sheet, bar, how))).toBeLessThan(0.4);
      }
    }
  });

  it('knows who is far behind, who leads, and that the whole block is up', () => {
    const { kit } = ear();
    const ride = new RideOut(1, undefined, 1), crew = new RideOutSound(kit), sheet = arrange(1, 'gold').harlem;
    const loud: Levels = { bed: 0, other: 0, beat: 0, soft: 0, skip: 0, top: 0, lead: 0, riff: 0 };
    const after = (seconds: number): Levels => {
      for (let i = 0; i < seconds * 60; i++) crew.follow(ride, 1 / 60, false);
      return { ...crew.band(sheet, 0, loud) };
    };
    ride.phase = 'ride';
    ride.t = 20;
    ride.sammy.z = 300;
    ride.rivals.forEach((r, i) => (r.z = 360 + i));
    ride.place = 12;
    expect(after(2).soft).toBe(0);
    expect(after(5).soft).toBe(1);
    // It is enough to come nearer.
    ride.rivals[0]!.z = 315;
    expect(after(0.1).soft).toBe(0);
    ride.rivals.forEach((r, i) => (r.z = 200 + i));
    ride.place = 1;
    crew.react({ kind: 'place', now: 1, before: 2 }, ride);
    expect(after(3).top).toBe(1);
    expect(after(3).lead).toBe(0.8);
    crew.react({ kind: 'block', riders: 6 }, ride);
    expect(after(1).lead).toBe(1);
    expect(after(8).lead).toBe(0.8);
  });
});

describe('one perfect landing after the other', () => {
  afterEach(() => vi.unstubAllGlobals());

  interface Note { voice: string; midi: number; step: number; late: number }
  /** Every so many seconds he comes down, over so many hills: the notes that answer it. */
  async function row(stage: number, deeds: readonly { hills: number; streak: number; raised?: boolean }[], gap = 2.3): Promise<{ notes: Note[][]; grid: SongGrid }> {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    audio.place(stage);
    await settled();
    const song = STAGE_SONGS[stage]!, grid = new SongGrid(song);
    const zero = zeroOf(starts.find((x) => x.file.includes(`song-${song}-bed`))!);
    const notes: Note[][] = [];
    for (const { hills, streak, raised } of deeds) {
      clock.now += gap;
      const before = starts.length;
      audio.land({ quality: 'perfect', impact: 0 }, streak, raised, hills);
      notes.push(starts.slice(before).flatMap((x) => {
        const [, voice, take] = /sfx-(chime|blip|warm)-(\d+)/.exec(x.file) ?? [];
        return voice ? [{ voice, midi: Math.round(NOTES[voice as 'chime']![Number(take) - 1]! + 12 * Math.log2(x.rate)), step: grid.stepAt(x.at - zero), late: x.at - clock.now }] : [];
      }));
      await settled(1);
    }
    return { notes, grid };
  }
  const top = (x: readonly Note[]): number => Math.max(...x.filter((n) => n.voice === 'chime').map((n) => n.midi));

  it('is heard rising, from the first to the twentieth, in every song', async () => {
    for (const stage of [0, 1, 2, 3, 4, 7, 8]) for (const gap of [1.7, 2.3, 3.1]) {
      const { notes, grid } = await row(stage, Array.from({ length: 40 }, (_, i) => ({ hills: (i * 7) % 4, streak: i + 1 })), gap);
      const tops = notes.map(top), where = `${STAGE_SONGS[stage]}, every ${gap} s: ${tops.join(' ')}`;
      for (let i = 1; i < tops.length; i++) {
        // Up there a chord may not have the very same note. Then it is the nearest one, and never the one an octave below.
        expect(tops[i], where).toBeGreaterThanOrEqual(tops[i - 1]! - (i < 15 ? 0 : 4));
      }
      expect(tops[0], where).toBeLessThan(72);
      expect(tops[9]! - tops[0]!, where).toBeGreaterThan(7);
      expect(tops[19]! - tops[9]!, where).toBeGreaterThan(5);
      expect(Math.min(...tops.slice(24)), where).toBeGreaterThan(90);
      for (const x of notes.flat()) {
        // The very first moment of the beat, in the chord, and never later than a sixteenth and what it takes to roll up to it.
        const near = Math.round(x.step * 4) / 4;
        expect(Math.abs(grid.secondsAt(near) - grid.secondsAt(x.step)), where).toBeLessThan(0.0125);
        expect(grid.chordAt(near).tones, `${x.voice} at ${x.step}, ${where}`).toContain(x.midi % 12);
        expect(x.late, where).toBeLessThan(0.7);
      }
    }
  });

  it('begins again at the bottom after a bad one, after a fall and in a new ride', async () => {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    audio.place(0);
    await settled();
    const next = async (): Promise<number> => {
      await settled(1);
      clock.now += 2.3;
      const before = starts.length;
      audio.land({ quality: 'perfect', impact: 0 }, 3);
      return Math.max(...starts.slice(before).map((x) => { const m = /sfx-chime-(\d+)/.exec(x.file); return m ? NOTES.chime![Number(m[1]) - 1]! + 12 * Math.log2(x.rate) : 0; }));
    };
    for (const ends of [() => audio.land({ quality: 'poor', impact: 9 }, 0), () => audio.fall(), () => audio.fresh()]) {
      for (let i = 0; i < 12; i++) await next();
      expect(await next()).toBeGreaterThan(79);
      ends();
      expect(await next()).toBeLessThan(72);
    }
  });

  it('gets more of an answer the more hills he has flown over', async () => {
    for (const stage of [0, 2, 8]) {
      const { notes } = await row(stage, Array.from({ length: 24 }, (_, i) => ({ hills: i % 4, streak: 5 })));
      const count = [0, 1, 2, 3].map((h) => notes.filter((_, i) => i % 4 === h).map((x) => x.length));
      for (let h = 1; h < 4; h++) expect(Math.min(...count[h]!), `${h} hills`).toBeGreaterThanOrEqual(Math.max(...count[h - 1]!));
      // One deep note for two hills and more, and none for less.
      expect(notes.map((x) => x.filter((n) => n.voice === 'warm').length)).toEqual(notes.map((_, i) => (i % 4 > 1 ? 1 : 0)));
    }
  });

  it('strikes a chord on the next beat when everything counts five times as much, and ten times', async () => {
    const { notes } = await row(0, [{ hills: 0, streak: 9 }, { hills: 0, streak: 10, raised: true }, { hills: 0, streak: 11 }, { hills: 0, streak: 20, raised: true }]);
    const chord = (x: readonly Note[]): number => x.filter((n) => n.voice === 'chime' && Math.abs(n.step / 4 - Math.round(n.step / 4)) < 0.02 && n.late > 0.1).length;
    expect(notes.map(chord)).toEqual([0, 3, 0, 3]);
  });
});

describe('the bicycle', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** What the engine plays while `each` moves the bicycle on, sixty times a second. */
  async function rolling(seconds: number, each: (r: RideSound, t: number) => void): Promise<{ strokes: Start[]; breaths: Start[]; hub: (t: number) => number }> {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    await settled();
    clock.now = 1;
    const loops = (audio as unknown as { loops: Map<string, { loop: { want: number } | null }> }).loops;
    const ticking: number[] = [];
    const r = { ...QUIET };
    audio.update(r, 1 / 60);
    starts.length = 0;
    for (let i = 0; i < seconds * 60; i++) {
      clock.now += 1 / 60;
      each(r, i / 60);
      audio.update(r, 1 / 60);
      ticking.push((loops.get('freewheel')?.loop?.want ?? 0) + (loops.get('freewheel-fast')?.loop?.want ?? 0));
      await Promise.resolve();
    }
    return { strokes: starts.filter((x) => /sfx-pedal/.test(x.file)), breaths: starts.filter((x) => /sfx-breath/.test(x.file)), hub: (t) => ticking[Math.floor(t * 60)]! };
  }

  it('is heard at every push and ticks only while he rolls', async () => {
    // Four pushes, then he rolls for a second.
    const { strokes, breaths, hub } = await rolling(9, (r, t) => {
      const u = t % 3;
      r.push = u < 2 ? 1 : 0;
      if (u < 2) r.crank += 2.1 / 60;
    });
    expect(strokes).toHaveLength(12);
    expect(breaths).toHaveLength(0);
    for (const u of [0.5, 1, 1.9, 3.5, 6.2]) expect(hub(u), `at ${u}`).toBe(0);
    for (const u of [2.2, 2.9, 5.5, 8.5]) expect(hub(u), `at ${u}`).toBeGreaterThan(0.02);
    // The left foot does not sound like the right one, and takes its turn.
    const take = (x: Start): number => Number(/-(\d+)\.mp3/.exec(x.file)![1]) - 1;
    strokes.forEach((x, i) => expect(take(x) % 2).toBe((take(strokes[0]!) + i) % 2));
  });

  it('costs breath only in a sprint', async () => {
    const { strokes, breaths } = await rolling(6, (r, t) => {
      r.push = t < 3 ? 1 : 1.5;
      r.crank += (t < 3 ? 2 : 3) / 60;
    });
    expect(strokes.length).toBeGreaterThan(13);
    expect(Math.min(...breaths.map((x) => x.at))).toBeGreaterThan(3.9);
    expect(breaths.length).toBeGreaterThan(7);
    expect(new Set(breaths.map((x) => x.file)).size).toBe(6);
  });

  it('is silent in the air, on the ground after a fall, and on pause', async () => {
    for (const how of [{ grounded: false }, { riding: false }, { paused: true }] as const) {
      const { strokes } = await rolling(2, (r) => {
        Object.assign(r, how, { push: 1 });
        r.crank += 3 / 60;
      });
      expect(strokes).toHaveLength(0);
    }
  });

  it('knows on the hills, too, when the legs work and when they rest', () => {
    const s = new Session(), pilot = new Autopilot(), pedals = new Pedals();
    s.start({ mode: 'endless', seed: 501, stage: 0, stay: false, intro: true, auto: false, best: 0 });
    const { bike } = s;
    pedals.reset();
    let worked = 0, rested = 0;
    for (let i = 0; i < 40 * 120; i++) {
      const before = pedals.angle;
      s.input.dive = pilot.decide(bike, s.track, PHYSICS_DT).dive;
      s.step(PHYSICS_DT);
      pedals.update(bike, PHYSICS_DT);
      if (pedals.push > 0) {
        worked++;
        rested = 0;
        // After eight turns he counts from the beginning again.
        expect((pedals.angle - before + 16 * Math.PI) % (16 * Math.PI)).toBeLessThan(0.2);
        expect(bike.mode).not.toBe('air');
        expect(s.input.dive).toBe(false);
      } else if (++rested > 60) expect(Math.abs(Math.cos(pedals.angle))).toBeLessThan(0.05);
    }
    // Mostly he pumps, stretches and flies.
    expect(worked / (40 * 120)).toBeGreaterThan(0.01);
    expect(worked / (40 * 120)).toBeLessThan(0.7);
  });

  it('pushes with the legs one can see', async () => {
    const { starts, clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    await settled();
    const ride = new RideOut(6, 1.5, 2), pilot = new RidePilot(GOOD, 6);
    const loops = (audio as unknown as { loops: Map<string, { loop: { want: number } | null }> }).loops;
    const ticks = (): number => (loops.get('freewheel')?.loop?.want ?? 0) + (loops.get('freewheel-fast')?.loop?.want ?? 0);
    let pushes = 0, rolled = 0, half = 0, ticked = 0;
    while (ride.t < 50) {
      clock.now += 1 / 60;
      for (let k = 0; k < 2; k++) ride.step(pilot.decide(ride, 1 / 120), 1 / 120);
      const { sammy } = ride, h = Math.floor(sammy.pedal * 2);
      if (h !== half && sammy.push > 0.35 && sammy.y < 0.06 && sammy.act !== 'fall' && sammy.act !== 'sit' && ride.phase !== 'wait') pushes++;
      half = h;
      audio.along(ride, 1 / 60, false);
      await Promise.resolve();
      if (ride.phase !== 'ride') continue;
      // Off a ramp the wheel runs freely, whatever his feet do.
      if (sammy.push > 0.35 && sammy.y < 0.06) expect(ticks(), `at ${ride.t}`).toBe(0);
      if (sammy.push > 0 || sammy.act !== 'ride') continue;
      rolled++;
      if (ticks() > 0) ticked++;
    }
    const strokes = starts.filter((x) => /sfx-pedal/.test(x.file)).length;
    expect(rolled).toBeGreaterThan(60);
    expect(ticked / rolled).toBeGreaterThan(0.95);
    expect(pushes).toBeGreaterThan(25);
    expect(Math.abs(strokes - pushes)).toBeLessThan(4);
  });
});

describe('the speed', () => {
  afterEach(() => vi.unstubAllGlobals());

  const danger = (kmh: number): number => smoothstep(PHYSICS.dangerFrom, PHYSICS.dangerFull, kmh / 3.6);

  /** The wind by itself: how loud its steady layers are together (dB), how high (Hz), how much it sways, and how many sources have been started. */
  function wind(): { gale: Gale; heard: () => { loud: number; high: number; sways: number }; started: () => number } {
    interface Knob { value: number }
    interface Node { type?: string; frequency: Knob; gain: Knob; to: unknown }
    const nodes: Node[] = [];
    let sources = 0;
    const knob = (): Knob => Object.assign({ value: 0 }, { setTargetAtTime(this: Knob, v: number) { this.value = v; }, cancelScheduledValues() {} });
    const node = (): Node => {
      const n = { frequency: knob(), Q: knob(), gain: knob(), playbackRate: knob(), to: null as unknown, connect(to: unknown) { n.to = to; }, disconnect() {}, start() { sources++; }, stop() { sources--; } };
      nodes.push(n);
      return n;
    };
    const ctx = {
      createGain: node, createBiquadFilter: node, createChannelSplitter: node, createBufferSource: node,
      createBuffer: (channels: number, length: number, rate: number) => { const data = Array.from({ length: channels }, () => new Float32Array(length)); return { duration: length / rate, getChannelData: (c: number) => data[c]! }; },
    };
    const gale = new Gale(ctx as unknown as BaseAudioContext, node() as unknown as AudioNode);
    const heard = (): { loud: number; high: number; sways: number } => {
      let all = 0, high = 0;
      // A layer that waits for a gust goes through one more fader, which is shut.
      for (const n of nodes) {
        if (n.type !== 'bandpass' || (n.to as Node).to !== nodes.find((x) => (x.to as Node | null)?.type === 'peaking')) continue;
        const e = (n.to as Node).gain.value ** 2;
        all += e;
        high += e * Math.log2(n.frequency.value);
      }
      const sway = nodes.find((n) => n.to && !(n.to as Node).gain && (n.to as Knob).value === 1)!;
      return { loud: 10 * Math.log10(all), high: 2 ** (high / all), sways: sway.gain.value };
    };
    return { gale, heard, started: () => sources };
  }

  it('can be heard in the wind from 100 km/h on, louder, higher and more restless with every step, up to 200', () => {
    const { gale, heard, started } = wind();
    for (let v = 0; v <= FAST; v += 0.5) gale.blow(v, 0, 1, 0, 0.05);
    expect(started()).toBe(0);
    const steps = [110, 130, 150, 170, 190, 205].map((v) => { gale.blow(v / 3.6, danger(v), 1, 1, 0.05); return { v, ...heard() }; });
    expect(started()).toBe(2);
    for (const [i, b] of steps.slice(1).entries()) {
      const a = steps[i]!;
      expect(b.loud - a.loud, `${b.v} against ${a.v} km/h`).toBeGreaterThan(1);
      expect(b.high / a.high, `${b.v} against ${a.v} km/h`).toBeGreaterThan(1.05);
      expect(b.sways, `${b.v} against ${a.v} km/h`).toBeGreaterThan(a.sways);
    }
    // Most of it comes where he really rides, and it is still far from full at 130.
    expect(steps.at(-1)!.loud - steps[1]!.loud).toBeGreaterThan(8);
    // It is put away a moment after he has got slow.
    gale.blow(20, 0, 1, 2, 0.05);
    expect(started()).toBe(2);
    gale.blow(20, 0, 1, 9, 0.05);
    expect(started()).toBe(0);
  });

  /** The engine on a road, and what its tyres, its wind and its single noises have been told. */
  async function riding(): Promise<{ audio: Audio; go: (r: Partial<RideSound>, seconds?: number) => Promise<void>; tyres: () => { gain: number; rate: number }; blown: number[][]; gusts: number[]; shots: { name: string; volume: number }[]; levels: (bar: number) => Levels }> {
    const { clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    audio.place(0);
    await settled();
    clock.now = 1;
    interface Inside { loops: Map<string, { loop: { want: number; rate: number } | null }>; gale: Gale; band: { first: number }; shot: (...a: unknown[]) => unknown; levels: (song: object, bar: number) => Levels }
    const inside = audio as unknown as Inside;
    const blown: number[][] = [], gusts: number[] = [], shots: { name: string; volume: number }[] = [];
    vi.spyOn(inside.gale, 'blow').mockImplementation((...a) => void blown.push(a));
    vi.spyOn(inside.gale, 'gust').mockImplementation((strong) => void gusts.push(strong));
    const shot = inside.shot.bind(audio);
    inside.shot = (...a) => { shots.push({ name: String(a[0]), volume: Number(a[2]) }); return shot(...a); };
    const r = { ...QUIET, energy: 1 };
    return {
      audio, blown, gusts, shots,
      go: async (how, seconds = 0.5) => {
        Object.assign(r, how);
        for (let i = 0; i < seconds * 60; i++) { clock.now += 1 / 60; audio.update(r, 1 / 60); await Promise.resolve(); }
      },
      tyres: () => { const l = inside.loops.get('tire')?.loop; return { gain: l?.want ?? 0, rate: l?.rate ?? 0 }; },
      levels: (bar) => ({ ...inside.levels(inside.band, inside.band.first + bar) }),
    };
  }
  const at = (kmh: number, slope = 0): Partial<RideSound> => ({ speed: kmh / 3.6, danger: danger(kmh), vy: (kmh / 3.6) * Math.sin(slope) });

  it('is still in the tyres after the valley: they rise with it, and a climb takes nothing away', async () => {
    const { go, tyres } = await riding();
    let last = { gain: 0, rate: 0 };
    for (const v of [60, 80, 100, 130, 160, 190]) {
      await go(at(v, -0.35));
      const down = tyres();
      await go(at(v, 0.35));
      expect(tyres(), `${v} km/h`).toEqual(down);
      expect(down.gain, `${v} km/h`).toBeGreaterThanOrEqual(last.gain);
      expect(down.rate, `${v} km/h`).toBeGreaterThan(last.rate + 0.1);
      last = down;
    }
  });

  it('leaves him only the wind in the air, and more of it the faster he falls', async () => {
    const { go, tyres, blown, shots } = await riding();
    await go(at(185));
    const [, , road] = blown.at(-1)!;
    expect(shots.filter((x) => x.name === 'rattle').length).toBeGreaterThan(1);
    shots.length = 0;
    await go({ ...at(185), grounded: false, airTime: 0.8, height: 4, vy: 2 });
    const [, , up] = blown.at(-1)!;
    await go({ vy: -20 });
    const [, , falling] = blown.at(-1)!;
    expect([tyres().gain, shots.length]).toEqual([0, 0]);
    expect(up).toBeGreaterThan(road!);
    expect(falling).toBeGreaterThan(up!);
  });

  it('sends a gust over the top of a hill, on the road and off it, but not on the flat', async () => {
    for (const over of [{ vy: -3 }, { grounded: false }]) {
      const { go, gusts } = await riding();
      await go(at(150));
      expect(gusts).toHaveLength(0);
      await go(at(150, 0.3));
      expect(gusts).toHaveLength(0);
      await go(over);
      expect(gusts).toHaveLength(1);
      expect(gusts[0]).toBeGreaterThan(0.2);
    }
  });

  it('is behind every landing, more the faster and harder it is, and not at all at 90', async () => {
    const hit = async (kmh: number, impact: number, quality: 'perfect' | 'poor' = 'perfect'): Promise<{ drum: number; gust: number; notes: number }> => {
      const { audio, go, gusts, shots } = await riding();
      await go(at(kmh));
      shots.length = gusts.length = 0;
      audio.land({ quality, impact }, 1);
      const drums = shots.filter((x) => x.name === 'boom');
      expect(drums.length).toBeLessThan(2);
      return { drum: drums[0]?.volume ?? 0, gust: gusts[0] ?? 0, notes: shots.filter((x) => x.name === 'chime').length };
    };
    expect(await hit(90, 16)).toEqual({ drum: 0, gust: 0, notes: 1 });
    // (From 22 on it is no landing any more.)
    const soft = await hit(130, 8), hard = await hit(130, 15), fast = await hit(170, 15), poor = await hit(170, 21, 'poor');
    for (const [a, b] of [[soft, hard], [hard, fast], [fast, poor]] as const) {
      expect(b.drum).toBeGreaterThan(a.drum * 1.08);
      expect(b.gust).toBeGreaterThan(a.gust);
    }
    expect(poor.drum).toBeLessThanOrEqual(1);
    // Even the first perfect one gets its run of notes if it was that fast.
    expect(fast.notes).toBeGreaterThan(hard.notes);
  });

  it('makes the band hold its breath once he has a hill behind him, and brings it back with his wheels', async () => {
    const { audio, go } = await riding();
    const inside = audio as unknown as { veil: { to(hz: number, at: number, time: number): void }; context: { currentTime: number } };
    const told: [hz: number, wait: number][] = [];
    const to = inside.veil.to.bind(inside.veil);
    let last = 20000;
    vi.spyOn(inside.veil, 'to').mockImplementation((hz, when, time) => { if (hz !== last) told.push([(last = hz), when - inside.context.currentTime]); to(hz, when, time); });
    const flies = { ...at(100), grounded: false, airTime: 0.6, height: 5, vy: 3 }, lands = { ...at(100), grounded: true, airTime: 0, height: 0, vy: 0, feat: false };
    // Not for a hop, and not if there is hardly any time left.
    await go(flies);
    await go({ ...flies, feat: true, height: 0.6, vy: -9 });
    expect(told).toEqual([]);
    await go({ ...flies, feat: true });
    expect(told.map(([hz]) => hz)).toEqual([190]);
    // On the next sixteenth everybody is back.
    audio.land({ quality: 'perfect', impact: 0 }, 1, false, 1);
    expect(told[1]![0]).toBe(20000);
    expect(told[1]![1]).toBeLessThan(0.13);
    // Not every time.
    await go(lands);
    await go({ ...flies, feat: true });
    expect(told).toHaveLength(2);
    await go(lands, 15);
    await go({ ...flies, feat: true });
    expect(told).toHaveLength(3);
    // If he falls out of it, they trip over each other and are all there within a second.
    audio.fall();
    expect(told.at(-1)![0]).toBe(20000);
    expect(told.length).toBeGreaterThan(5);
    expect(told.at(-1)![1]).toBeLessThan(0.75);
  });

  it('counts along on the last metres before the best he has ever done, and stops there', async () => {
    const { go, shots } = await riding();
    const taps = async (ahead: number): Promise<number[]> => {
      shots.length = 0;
      await go({ ...at(90), ahead }, 4);
      return shots.filter((x) => x.name === 'bucket').map((x) => x.volume);
    };
    expect(await taps(500)).toEqual([]);
    const far = await taps(250), near = await taps(30);
    expect(far.length).toBeGreaterThan(1);
    expect(near.length).toBeGreaterThan(far.length * 2);
    expect(Math.max(...near)).toBeGreaterThan(Math.max(...far) * 1.4);
    // No louder than a drum of the band.
    expect(Math.max(...near)).toBeLessThan(0.85);
    expect(await taps(Infinity)).toEqual([]);
  });

  it('puts more behind the band and leaves it its rest', async () => {
    const { go, levels } = await riding();
    await go(at(100), 9);
    const calm = [2, 8, 14].map(levels);
    expect(calm.map((l) => l.beat)).toEqual([1, 1, 0.33]);
    await go(at(200), 9);
    const wild = [2, 8, 14].map(levels);
    expect(wild.map((l) => l.beat)).toEqual([1.4, 1.4, 1.4]);
    expect(wild.map((l) => l.lead)).toEqual(calm.map((l) => l.lead));
    expect(wild[1]!.lead).toBe(0);
    await go(at(100), 9);
    expect([2, 8, 14].map(levels)).toEqual(calm);
  });

  it('never gets that far in New York', async () => {
    card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.openRideOut();
    audio.wake();
    await settled();
    const blow = vi.spyOn((audio as unknown as { gale: Gale }).gale, 'blow');
    for (const evening of [1, 6]) {
      const ride = new RideOut(evening, undefined, evening), pilot = new RidePilot(GOOD, evening);
      while (ride.phase !== 'over') {
        for (let k = 0; k < 2; k++) ride.step(pilot.decide(ride, 1 / 120), 1 / 120);
        audio.along(ride, 1 / 60, false);
      }
    }
    expect(blow.mock.calls.length).toBeGreaterThan(5000);
    expect(Math.max(...blow.mock.calls.map(([v]) => v))).toBeLessThan(FAST);
    expect(Math.max(...blow.mock.calls.map(([, d]) => d))).toBe(0);
  });
});

describe('a phone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is woken up again when it says that all is well while its clock stands still', async () => {
    const { clock } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    await settled();
    const ctx = (audio as unknown as { context: { suspend: () => Promise<void>; resume: () => Promise<void> } }).context;
    const suspend = vi.spyOn(ctx, 'suspend'), resume = vi.spyOn(ctx, 'resume');
    const second = (runs: boolean): void => {
      for (let i = 0; i < 60; i++) {
        if (runs) clock.now += 1 / 60;
        audio.update(QUIET, 1 / 60);
      }
    };
    second(true);
    audio.wake();
    expect(suspend).not.toHaveBeenCalled();
    // A call: the clock stands still. The next touch puts it right, once.
    second(false);
    audio.wake();
    audio.wake();
    await settled(1);
    expect(suspend).toHaveBeenCalledTimes(1);
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('never gets more than its speaker can take', () => {
    const { clock } = card();
    let curve: Float32Array | null = null;
    const Card = (globalThis as unknown as { AudioContext: { prototype: object } }).AudioContext;
    vi.stubGlobal('AudioContext', class extends (Card as unknown as new () => { createWaveShaper: () => object }) {
      override createWaveShaper = (): object => ({ connect: (to: object) => to, set curve(c: Float32Array) { curve = c; } });
    });
    clock.now = 0;
    new Audio({ ...DEFAULT_SETTINGS }).wake();
    const c = curve as unknown as Float32Array, at = (x: number): number => c[Math.round(((x + 1) / 2) * (c.length - 1))]!;
    for (let i = 1; i < c.length; i++) expect(c[i]!).toBeGreaterThanOrEqual(c[i - 1]!);
    expect(at(1)).toBeLessThan(0.86);
    expect(at(-1)).toBeGreaterThan(-0.86);
    // What is not loud goes through untouched.
    for (const x of [-0.6, -0.2, 0, 0.3, 0.6]) expect(at(x)).toBeCloseTo(x, 3);
  });
});

describe('what is fetched when', () => {
  afterEach(() => vi.unstubAllGlobals());
  const ours = (f: string): boolean => /(sfx-ro-|song-rideout|kit-)/.test(f);

  it('leaves the ride-out alone until somebody opens it', async () => {
    const { fetched } = card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    await settled();
    expect(fetched.length).toBeGreaterThan(50);
    expect(fetched.filter(ours)).toEqual([]);
    audio.openRideOut();
    audio.openRideOut();
    await settled();
    const mine = fetched.filter(ours);
    expect(new Set(mine).size).toBe(mine.length);
    // All noises, and of the first part of the song what every evening needs; the others follow on the way.
    expect(mine.filter((f) => f.includes('sfx-ro-')).length).toBe(Object.entries(SFX).filter(([k]) => k.startsWith('ro-')).reduce((n, [, s]) => n + s.files.length, 0));
    expect(mine.filter((f) => /song-|kit-/.test(f)).map((f) => /(song|kit)-[\w-]+/.exec(f)![0]).sort()).toEqual(['kit-soft', 'kit-top', 'song-rideout-beat', 'song-rideout-lead']);
  });

  it('brings the bass of that evening, and leaves the other one at home', async () => {
    for (const [n, bass] of [[1, 'bed'], [8, 'other']] as const) {
      const { fetched, clock } = card();
      const audio = new Audio({ ...DEFAULT_SETTINGS });
      audio.openRideOut();
      audio.wake();
      await settled();
      const ride = new RideOut(3, undefined, n);
      for (let i = 0; i < 30; i++) {
        clock.now += 1 / 60;
        ride.step(idle(), 1 / 60);
        audio.along(ride, 1 / 60, false);
      }
      await settled();
      expect(fetched.filter((f) => /song-rideout-(bed|other)/.test(f)).map((f) => /-(bed|other)/.exec(f)![1])).toEqual([bass]);
    }
  });

  it('keeps only one channel of whatever comes from the middle', async () => {
    card();
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    audio.wake();
    await settled();
    const kept = [...(audio as unknown as { buffers: Map<string, { file: string; numberOfChannels: number }> }).buffers];
    expect(kept.length).toBeGreaterThan(50);
    for (const [name, b] of kept) expect([b.file.endsWith(name), b.numberOfChannels], name).toEqual([true, 1]);
  });

  it('rides without a sound card, without music, and with everything off', async () => {
    for (const how of ['no card', 'no music', 'muted'] as const) {
      const { starts, clock } = card();
      if (how === 'no card') vi.stubGlobal('AudioContext', class { constructor() { throw new Error('none'); } });
      const audio = new Audio({ ...DEFAULT_SETTINGS, music: how === 'no music' ? 0 : 7, muted: how === 'muted' });
      audio.openRideOut();
      audio.wake();
      await settled();
      const ride = new RideOut(2), pilot = new RidePilot(GOOD, 2);
      ride.listener = (h) => audio.rideOut(h, ride);
      for (let i = 0; i < 20 * 60; i++) {
        clock.now = i / 60;
        for (let k = 0; k < 2; k++) ride.step(pilot.decide(ride, 1 / 120), 1 / 120);
        audio.along(ride, 1 / 60, false);
      }
      audio.place(0);
      const names = new Set(starts.map((x) => x.file));
      if (how === 'no card') expect(names.size).toBe(0);
      else expect(names.size).toBeGreaterThan(15);
    }
  });

  it('stays below three and a half megabytes, of which hardly more than one is needed before the first ride', () => {
    const size = (files: readonly string[]): number => files.reduce((n, f) => n + statSync(`public/${f}`).size, 0);
    const noises = Object.values(SFX).flatMap((s) => s.files).filter(ours), kits = Object.values(KITS).map((l) => l.file);
    const songs = Object.values(SONGS).flatMap((s) => Object.values(s.stems).map((l) => l.file)).filter(ours);
    expect(noises.length).toBeGreaterThan(70);
    // The other basses came later (0.44 of the 0.6 megabytes they were allowed), and nobody needs one of them on the first evenings.
    expect(size([...noises, ...kits, ...songs])).toBeLessThan(3.5e6);
    const { bed, beat, lead, riff } = SONGS.rideout.stems;
    expect(size([...noises, ...kits, ...[bed, beat, lead, riff!].map((l) => l.file)])).toBeLessThan(1.3e6);
  });
});
