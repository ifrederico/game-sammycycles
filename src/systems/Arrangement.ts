import type { Mood } from '../art/rideout/street/Hours.ts';
import type { SectionId } from '../rideout/Contract.ts';

/**
 * Who plays in the band of the ride-out, and when. Somebody rides out ten evenings in a row, so every evening the same band has thought of
 * something else: which half of the tune comes first, where the riff takes over from it, who is at the drums, and by which chords the tune goes
 * home. On top of that it answers the ride. All of this is decided here and happens at bar lines (see Audio.ts).
 *
 * `bed`: bass and chords. `other`: another bass and other chords for the same tune. `beat`: the drums that belong to a part. `soft`, `skip` and `top` are drums that fit any of them: brushes, a carnival
 * and something on top of the others. `lead`: the tune. `riff`: eight bars for another instrument.
 */
export const PLAYERS = ['bed', 'other', 'beat', 'soft', 'skip', 'top', 'lead', 'riff'] as const;
export type Player = (typeof PLAYERS)[number];
export type Levels = Record<Player, number>;

/** The sections of the street, and the last metres to the river. */
export type Part = SectionId | 'finale';

/** What one part sounds like tonight, from the bar on in which it begins: a letter stands for two bars, and after sixteen it starts again. */
export interface Sheet {
  /** The second half of the tune comes first. */
  readonly second: boolean;
  /** `t` tune, `r` riff, `.` neither of them. */
  readonly tune: string;
  /** `a` the chords it was written with, `b` the other ones. */
  readonly chords: string;
  /** `o` the drums of the part, `k` the ones that skip, `s` the soft ones. */
  readonly drums: string;
  /** How loud the drums that fit everywhere have to be here. */
  readonly room: number;
}
export type Night = Readonly<Record<Part, Sheet>>;

/** Five ways with the tune and four with the drums. As five and four have nothing in common, it takes twenty evenings until a part has had them all. */
const TUNES = ['tttttttt', 'rrrrtttt', 'ttttrrrr', '.ttttrrr', 'rr.ttttt'] as const;
const DRUMS = ['oooooooo', 'kkkkoooo', 'ookkookk', 'sooooooo'] as const;
/** Where each part begins with that. On the first evening Harlem plays the tune as it was written. */
const FIRST: Readonly<Record<SectionId, number>> = { harlem: 0, park: 7, square: 16, sunset: 5 };
const ALL_SOFT = 'ssssssss';
/**
 * On which evenings a part goes the other way: `b` all of it, `m` its second half. After the twelfth evening it goes on with the
 * fourth. The first three are for getting to know the tune; from there on the turns are spread so that every evening has about as much that nobody
 * has heard yet (see tests/crewsound.test.ts).
 */
const TURNS: Readonly<Record<SectionId, string>> = { harlem: 'aaaaaabbabmb', park: 'aaambaabaaab', square: 'aaaaabbbbaab', sunset: 'aaaaaaaabbmb' };
const CHORDS: Readonly<Record<string, string>> = { a: 'aaaaaaaa', b: 'bbbbbbbb', m: 'aaaabbbb' };
const KNOWN = 3;

/** The band's plan for evening `n`. After the rain and by moonlight it plays more softly. */
export const arrange = (n: number, mood: Mood): Night => {
  const sheet = (id: SectionId, p: number): Sheet => {
    const i = n - 1 + FIRST[id];
    const tune = TUNES[i % TUNES.length]!;
    const turns = TURNS[id];
    let turn = turns[n <= turns.length ? n - 1 : KNOWN + ((n - 1 - KNOWN) % (turns.length - KNOWN))]!;
    // Songs are big once they are unpacked: whoever brings the riff leaves one of the two basses at home.
    if (turn !== 'a' && tune.includes('r')) turn = 'b';
    let drums: string = DRUMS[i % DRUMS.length]!;
    if (mood === 'rain') drums = id === 'harlem' || id === 'park' ? ALL_SOFT : id === 'sunset' ? `ss${drums.slice(2)}` : drums;
    else if (mood === 'moon') drums = id === 'park' ? ALL_SOFT : id === 'square' ? drums : `ssss${drums.slice(4)}`;
    return { second: (n - 1 + 2 * p) % 3 === 1, tune, chords: CHORDS[turn]!, drums, room: id === 'park' ? 0.78 : 1 };
  };
  return {
    harlem: sheet('harlem', 0), park: sheet('park', 1), square: sheet('square', 2), sunset: sheet('sunset', 3),
    // Nobody saves anything for later.
    finale: { second: false, tune: TUNES[0], chords: CHORDS.a!, drums: DRUMS[0], room: 1 },
  };
};

/** What the band wants to know about the ride. */
export interface Moment {
  /** Still at the red light, where all of this comes out of somebody's loudspeaker. */
  waits: boolean;
  /** Sits on the road. */
  down: boolean;
  /** Everybody else is far ahead, and has been for a while. */
  lost: boolean;
  /** Nobody is ahead. */
  leads: boolean;
  /** The whole block is up on one wheel. */
  all: boolean;
  /** One reason or another to play the tune as loud as it goes. */
  bright: boolean;
}

/** Which two bars of the plan the `bar`th bar of a part belongs to. */
const letter = (bar: number): number => Math.floor(Math.max(0, bar) / 2) % 8;

/** Whether the `bar`th bar of a part has the other chords. */
export const turned = (s: Sheet, bar: number): boolean => s.chords[letter(bar)] === 'b';

/** How loud everybody is in the `bar`th bar of a part (0 is the first), if this is how the ride is going. */
export const players = (s: Sheet, bar: number, m: Moment, out: Levels): Levels => {
  const k = letter(bar);
  const drums = m.waits || m.all ? 'o' : m.lost ? 's' : s.drums[k];
  const quiet = m.waits || m.down;
  const hit = quiet ? 0.33 : 1;
  const sings = quiet ? 0 : m.lost ? 0.45 : m.bright || m.all ? 1 : 0.8;
  const riff = s.tune[k] === 'r';
  out.other = turned(s, bar) ? 1 : 0;
  out.bed = 1 - out.other;
  out.beat = drums === 'o' ? hit : 0;
  out.soft = drums === 's' ? hit * s.room : 0;
  out.skip = drums === 'k' ? hit * s.room : 0;
  out.top = (m.leads || m.all) && !quiet ? s.room : 0;
  out.lead = s.tune[k] === 't' || (m.all && !riff) ? sings : 0;
  out.riff = riff ? sings : 0;
  return out;
};
