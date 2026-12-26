/**
 * The song of the ride-out, in four parts and a finale at one tempo. Each goes round by itself for as long as its section of the
 * street lasts, and the game changes from one to the next at a bar line. Bass and chords come round after eight bars, the tune after sixteen.
 *
 * The tune is the Sammy motif of all songs, 5 6 1 3 2, on a rhythm of 3 + 3 + 2: whistled uptown, handed down through three keys
 * in the park, answered by the brass on the square, sung out wide against the sun, and by everybody on the last metres. Somebody plays ten
 * evenings in a row, so every part has a riff as well: eight bars for another instrument, which take turns with the tune. And from some
 * evening on the same tune goes another way home: every part has a second set of chords, with a bass of its own (see `OTHER`).
 */
import { chart, line } from './score.ts';
import type { Note, Score } from './score.ts';

export type PartName = 'rideout' | 'rideout-park' | 'rideout-square' | 'rideout-sunset' | 'rideout-finale';

const BPM = 125;

/** Eight bars, twice. */
const twice = (text: string): string => `${text}\n${text}`;
const again = (ns: Note[]): Note[] => [...ns, ...ns.map((n) => ({ ...n, at: n.at + 128 }))];

/** Harlem, late afternoon: G major with a blue note in its hat. */
const harlem: Score = {
  bpm: BPM, swing: [2, 0.53], major: 7,
  chords: chart(twice(`
    Gmaj9 f#3 a3 b3 d4
    C9 e3 g3 bb3 d4
    Gmaj9 f#3 a3 b3 d4
    C9 e3 g3 bb3 d4
    Am9 g3 b3 c4 e4
    D13 f#3 b3 c4 e4
    Bm7 f#3 a3 b3 d4 ; E7#9 d3 g#3 d4 g4
    Am9 g3 b3 c4 e4 ; D13 f#3 b3 c4 e4`)),
  bass: again(line(`
    g1:2 r:1 g1:1*.5 g2:1*1.08 r:1 g1:1*.8 r:1 d2:1*.6 r:1 e2:1*.85 r:1 g2:1*1.08 r:1 a#1:1*.7 b1:1*.8 | c2:2 r:1 c2:1*.5 c3:1*1.08 r:1 c2:1*.8 r:1 g2:1*.6 r:1 bb2:1*.85 r:1 c3:1*1.08 r:1 a1:1*.7 g#1:1*.8 |
    g1:2 r:1 g1:1*.5 g2:1*1.08 r:1 g1:1*.8 g2:1*.6 d2:1*.6 r:1 e2:1*.85 r:1 g2:1*1.08 d2:1*.7 a#1:1*.7 b1:1*.8 | c2:2 r:1 c2:1*.5 c3:1*1.08 r:1 c2:1*.8 r:1 bb2:1*.9 r:1 g2:1*.8 r:1 e2:1*.85 r:1 g1:1*.7 g#1:1*.8 |
    a1:2 r:1 a1:1*.5 a2:1*1.08 r:1 a1:1*.8 r:1 e2:1*.6 r:1 g2:1*.85 r:1 a2:1*1.08 r:1 c2:1*.7 c#2:1*.8 | d2:2 r:1 d2:1*.5 d3:1*1.08 r:1 d2:1*.8 r:1 a1:1*.6 r:1 c2:1*.85 d2:1*.8 d3:1*1.08 r:1 a1:1*.7 a#1:1*.8 |
    b1:2 r:1 b1:1*.5 b2:1*1.08 r:1 a2:1*.8 f#2:1*.7 e2:2 r:1 e2:1*.5 e3:1*1.08 d3:1*.8 b1:1*.7 g#1:1*.8 | a1:2 r:1 a1:1*.5 a2:1*1.08 r:1 e2:1*.8 g2:1*.7 d2:2 r:1 d2:1*.5 d3:1*1.08 c3:1*.9 a2:1*.8 f#2:1*.8`)),
  lead: line(`
    d5:3*.95 e5:3*.95 g5:2 b5:3*1.1 a5:5 | r:2 g5:2*.9 e5:2*.85 g5:1*.8 a5:1*.85 g5:4*.95 r:4 | d5:3*.95 e5:3*.95 g5:2 b5:3*1.1 d6:5*1.05 | r:2 c6:2*.95 bb5:2*.95 g5:1*.8 a5:1*.85 bb5:3*.95 g5:3*.9 r:2 |
    e5:3*.95 g5:3*.95 a5:2 c6:3*1.1 b5:5 | r:2 a5:2*.9 f#5:2*.85 a5:1*.8 b5:1*.85 a5:4*.95 r:4 | b5:3 a5:3*.9 f#5:2*.85 g#5:3*.95 b5:3 d6:2*1.05 | c6:3*1.05 b5:3*.95 a5:2*.9 f#5:3*.9 a5:3*.9 r:2 |
    d6:2*1.05 b5:1*.85 a5:3*.9 g5:2*.9 a5:3*.95 b5:5 | r:4 g5:2*.85 bb5:2*.9 a5:2*.85 g5:2*.85 e5:4*.9 | d6:2*1.05 b5:1*.85 a5:3*.9 g5:2*.9 b5:3*.95 d6:5*1.05 | r:4 e6:2 d6:2*.95 c6:2*.9 bb5:2*.9 g5:4*.9 |
    c6:3*1.05 b5:3*.95 a5:2*.9 e5:3*.85 g5:5*.95 | b5:3 a5:3*.95 f#5:2*.9 e5:3*.85 f#5:3*.9 r:2 | a5:2*.9 b5:2*.95 d6:4*1.05 b5:2*.95 g#5:2*.9 e5:4*.9 | d5:2*.85 e5:2*.9 g5:2*.95 b5:2*1.05 a5:4 r:4`),
  // The brass answers where the tune takes a breath.
  counter: line(`
    r:16 | r:12 bb4:1*.9 d5:3 | r:16 | r:14 d5:2*1.05 | r:16 | r:12 c5:1*.9 e5:3 | r:16 | r:14 e5:2*1.05 |
    r:16 | e5:1*.9 r:1 d5:2 r:12 | r:16 | d5:1*.9 r:1 bb4:2 r:12 | r:16 | r:14 c5:2 | r:16 | r:12 e5:1*.9 c5:1*.85 a4:1*.85 f#4:1*.9`),
  lick: line(`
    r:16 | r:12 g4:1*.8 bb4:1*.85 d5:1*.9 e5:1 | r:16 | r:16 | r:16 | r:12 a4:1*.8 c5:1*.85 e5:1*.9 f#5:1 | r:16 | r:16`, 0.62),
  // An organ that has been to church this morning.
  riff: line(`
    r:2 b4:1*.9 d5:1*.95 r:2 e5:2 d5:2*.9 r:1 b4:1*.85 a4:2*.85 r:2 | r:2 bb4:1*.9 c5:1*.95 r:2 e5:2 d5:2*.9 r:1 c5:1*.85 bb4:2*.85 r:2 |
    r:2 b4:1*.9 d5:1*.95 r:2 g5:2*1.05 e5:2*.95 r:1 d5:1*.85 b4:2*.85 r:2 | bb5:3*1.05 g5:3*.95 e5:2*.9 d5:2*.9 c5:2*.85 bb4:2*.85 r:2 |
    r:2 c5:1*.9 e5:1*.95 r:2 g5:2 e5:2*.9 r:1 c5:1*.85 b4:2*.85 r:2 | r:2 c5:1*.9 d5:1*.95 r:2 f#5:2 e5:2*.9 r:1 d5:1*.85 c5:2*.85 r:2 |
    r:2 d5:1*.9 f#5:1*.95 r:2 a5:2*1.05 g#5:2 r:1 e5:1*.85 d5:2*.85 b4:2*.85 | c5:2*.9 b4:2*.9 a4:2*.85 e5:2*.95 f#5:3*1.05 a5:3*1.05 r:2`),
};

/** Along the park: the same five notes come down from G through F to E flat, a new light behind every hill. */
const park: Score = {
  bpm: BPM, swing: [2, 0.52], major: 7,
  chords: chart(twice(`
    Gmaj9 f#3 a3 b3 d4
    Gm9 f3 a3 bb3 d4 ; C13 e3 a3 bb3 d4
    Fmaj9 e3 g3 a3 c4
    Fm9 eb3 g3 ab3 c4 ; Bb13 d3 g3 ab3 c4
    Ebmaj9 d3 f3 g3 bb3
    D9sus e3 g3 a3 c4
    Bm7 f#3 a3 b3 d4 ; E7b9 f3 g#3 b3 d4
    Am9 g3 b3 c4 e4 ; D13 f#3 b3 c4 e4`)),
  bass: again(line(`
    g1:6 d2:2*.75 g2:3*.9 r:1 f#2:2*.7 d2:2*.75 | g1:6 d2:2*.75 c2:5*.95 r:1 e2:2*.75 | f1:6 c2:2*.75 f2:3*.9 r:1 e2:2*.7 c2:2*.75 | f1:6 c2:2*.75 bb1:5*.95 r:1 d2:2*.75 |
    eb2:6 bb1:2*.75 eb2:3*.9 r:1 g2:2*.75 eb2:2*.7 | d2:6 a1:2*.75 d2:3*.9 r:1 c2:2*.75 a1:2*.75 | b1:6 f#2:2*.75 e2:5*.95 r:1 b1:2*.75 | a1:6 e2:2*.75 d2:5*.95 r:1 f#1:2*.8`)),
  lead: line(`
    d5:4*.9 e5:2*.85 g5:2*.9 b5:6*1.05 a5:2*.9 | bb5:6 a5:2*.85 g5:2*.85 a5:2*.9 r:4 | c5:4*.9 d5:2*.85 f5:2*.9 a5:6*1.05 g5:2*.9 | ab5:6 g5:2*.85 f5:2*.85 g5:2*.9 r:4 |
    bb4:4*.9 c5:2*.85 eb5:2*.9 g5:6*1.05 f5:2*.9 | e5:4*.95 g5:4*.95 a5:6 r:2 | d6:4*1.05 b5:4*.95 g#5:4*.95 b5:4*.95 | c6:4*1.05 b5:2*.9 a5:2*.9 f#5:6*.95 r:2 |
    r:2 b5:2*.9 a5:2*.85 b5:2*.9 d6:6*1.05 b5:2*.9 | bb5:4 a5:2*.85 g5:2*.85 e5:4*.9 g5:4*.9 | r:2 a5:2*.9 g5:2*.85 a5:2*.9 c6:6*1.05 a5:2*.9 | ab5:4 g5:2*.85 f5:2*.85 d5:4*.9 r:4 |
    g5:6 bb5:2*.9 d6:6*1.05 bb5:2*.9 | c6:4 a5:4*.9 g5:2*.85 a5:2*.85 e5:4*.85 | f#5:4*.9 a5:4*.95 g#5:2*.9 b5:2*.95 d6:4*1.05 | c6:3 b5:3*.95 a5:2*.9 b5:6*.95 r:2`),
  counter: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:14 c6:1*.7 e6:1*.75 | r:16 | r:14 a5:1*.7 c6:1*.7 |
    d6:1*.6 r:15 | r:16 | c6:1*.6 r:15 | r:16 | r:16 | r:16 | r:16 | r:14 d6:1*.7 e6:1*.7`),
  // Bars of wood and metal, down the stairs in threes.
  riff: line(`
    b5:3*.9 a5:3*.85 d5:2*.8 r:2 f#5:2*.85 a5:4*.9 | bb5:3*.95 a5:3*.85 g5:2*.8 e5:4*.85 a5:2*.85 r:2 | a5:3*.9 g5:3*.85 c5:2*.8 r:2 e5:2*.85 g5:4*.9 | ab5:3*.95 g5:3*.85 f5:2*.8 d5:4*.85 g5:2*.85 r:2 |
    g5:3*.9 f5:3*.85 bb4:2*.8 r:2 d5:2*.85 f5:4*.9 | e5:3*.9 g5:3*.9 a5:2*.9 c6:4 a5:2*.85 g5:2*.85 | b5:3 a5:3*.9 f#5:2*.85 g#5:3*.9 b5:3*.95 d6:2 | c6:3 b5:3*.9 g5:2*.85 f#5:3*.9 e5:3*.85 r:2`),
};

/** The square at dusk: E minor, four chords down the stairs and a brass section that talks back. */
const square: Score = {
  bpm: BPM, swing: [2, 0.5], major: 7,
  chords: chart(twice(`
    Em9 g3 b3 d4 f#4
    D9 f#3 a3 c4 e4
    Cmaj9 e3 g3 b3 d4
    B7#9 d#3 a3 d4 f#4
    Em9 g3 b3 d4 f#4
    G13 f3 a3 b3 e4
    Cmaj9 e3 g3 b3 d4
    F#m7b5 e3 a3 c4 f#4 ; B7b9 d#3 a3 c4 f#4`)),
  bass: again(line(`
    e1:2 r:1 e1:1*.5 e2:1*1.08 r:1 e1:1*.8 g1:1*.7 r:1 b1:1*.8 d2:1*.85 r:1 e2:1*1.08 d2:1*.8 b1:1*.7 c#2:1*.8 | d2:2 r:1 d2:1*.5 d3:1*1.08 r:1 d2:1*.8 a1:1*.7 r:1 c2:1*.8 d2:1*.85 r:1 d3:1*1.08 c3:1*.8 a2:1*.7 c#2:1*.8 |
    c2:2 r:1 c2:1*.5 c3:1*1.08 r:1 c2:1*.8 g1:1*.7 r:1 b1:1*.8 c2:1*.85 r:1 c3:1*1.08 b2:1*.8 g2:1*.7 c2:1*.8 | b1:2 r:1 b1:1*.5 b2:1*1.08 r:1 b1:1*.8 d#2:1*.7 r:1 f#2:1*.8 a2:1*.85 r:1 b2:1*1.08 a2:1*.8 f#2:1*.7 d#2:1*.8 |
    e1:2 r:1 e1:1*.5 e2:1*1.08 r:1 e1:1*.8 e2:1*.8 r:1 d2:1*.8 b1:1*.85 r:1 a1:1*.8 a#1:1*.8 b1:1*.85 f#1:1*.8 | g1:2 r:1 g1:1*.5 g2:1*1.08 r:1 g1:1*.8 d2:1*.7 r:1 f2:1*.8 g2:1*.85 r:1 g2:1*1.08 f2:1*.8 d2:1*.7 b1:1*.8 |
    c2:2 r:1 c2:1*.5 c3:1*1.08 r:1 c2:1*.8 e2:1*.7 r:1 g2:1*.8 b2:1*.85 r:1 c3:1*1.08 g2:1*.8 e2:1*.75 g2:1*.8 | f#2:2 r:1 f#2:1*.5 c3:1*1.08 r:1 a2:1*.8 f#2:1*.7 b1:2 r:1 b1:1*.5 b2:1*1.08 a2:1*.8 f#2:1*.7 d#2:1*.8`)),
  lead: line(`
    e5:2 r:1 g5:2*.95 r:1 a5:1*.9 b5:4*1.05 r:5 | r:2 a5:2*.95 f#5:1*.85 a5:3*.95 e5:4*.9 r:4 | g5:2 r:1 b5:2*.95 r:1 c6:1*.9 d6:4*1.05 r:5 | r:2 d6:2*.95 b5:1*.85 a5:3*.95 f#5:4*.9 r:4 |
    b5:2 r:1 g5:2*.95 r:1 a5:1*.9 b5:4*1.05 r:1 d6:2 e6:2*1.05 | d6:3*1.05 b5:3*.95 a5:2*.9 g5:2*.85 a5:2*.85 b5:4*.95 | b5:3 g5:3*.9 e5:2*.85 g5:2*.9 b5:2*.95 d6:4*1.05 | c6:3*1.05 a5:3*.95 f#5:2*.9 d#5:2*.9 f#5:2*.9 a5:2*.95 r:2 |
    g5:4*.95 f#5:2*.9 e5:2*.9 b5:6*1.05 r:2 | a5:4*.95 f#5:2*.9 e5:2*.9 c6:6*1.05 r:2 | b5:4*.95 g5:2*.9 e5:2*.9 d6:6*1.05 r:2 | d6:2*1.05 b5:2*.95 a5:2*.9 f#5:2*.9 d#5:4*.9 f#5:4*.95 |
    d5:3*.95 e5:3*.95 g5:2 b5:3*1.1 a5:5 | d6:3*1.05 b5:3*.95 g5:2*.9 a5:3*.9 b5:5*.95 | e6:3*1.05 d6:3*.95 b5:2*.9 g5:4*.9 b5:4*.95 | a5:3*.95 c6:3 e6:2*1.05 d#6:4*1.05 r:4`),
  counter: line(`
    r:12 b4:1*.9 r:1 e5:2 | r:12 a4:1*.9 r:1 c5:2 | r:12 g4:1*.9 r:1 b4:2 | r:12 d#5:1*.9 r:1 a4:2 | r:16 | r:16 | r:16 | r:14 b4:2*1.05 |
    r:14 e5:2 | r:14 c5:2 | r:14 b4:2 | r:16 | r:16 | r:16 | r:16 | r:12 d#5:1*.9 f#5:1*.9 a5:2*1.05`),
  // The letters over the theatre, one after the other, and then all at once.
  riff: line(`
    e5:1 r:2 e5:1*.9 r:2 g5:2*.95 f#5:2*.9 d5:2*.85 b4:2*.85 r:2 | d5:1 r:2 d5:1*.9 r:2 f#5:2*.95 e5:2*.9 c5:2*.85 a4:2*.85 r:2 | e5:1 r:2 e5:1*.9 r:2 g5:2*.95 b5:2 g5:2*.9 e5:2*.85 r:2 | d#5:1 r:2 d#5:1*.9 r:2 f#5:2*.95 a5:2 f#5:2*.9 d#5:2*.85 r:2 |
    b5:1 r:2 b5:1*.9 r:2 b5:2*.95 a5:2*.9 g5:2*.9 f#5:2*.85 r:2 | b5:1 r:2 b5:1*.9 r:2 d6:2 b5:2*.9 a5:2*.9 f5:2*.85 r:2 | g5:1 r:2 g5:1*.9 r:2 b5:2*.95 d6:2*1.05 b5:2*.9 g5:2*.85 r:2 | a5:3 c6:3*1.05 e6:2*1.05 d#6:3*1.05 b5:3*.95 r:2`),
};

/** West, into the sun: A major, wide as the river, and the tune of the first block sung by everybody. */
const sunset: Score = {
  bpm: BPM, swing: [2, 0.5], major: 9,
  chords: chart(twice(`
    Dmaj9 f#3 a3 c#4 e4
    C#m7 e3 g#3 b3 c#4
    Bm9 f#3 a3 c#4 d4
    Amaj9 e3 g#3 b3 c#4
    Dmaj9 f#3 a3 c#4 e4
    E9sus f#3 a3 b3 d4
    F#m9 e3 g#3 a3 c#4
    Gmaj9 f#3 a3 b3 d4 ; E13 g#3 b3 c#4 f#4`)),
  bass: again(line(`
    d2:3 d2:3*.85 a2:2*.85 d3:3*.9 a2:3*.8 f#2:2*.8 | c#2:3 c#2:3*.85 g#2:2*.85 c#3:3*.9 g#2:3*.8 e2:2*.8 | b1:3 b1:3*.85 f#2:2*.85 b2:3*.9 f#2:3*.8 d2:2*.8 | a1:3 a1:3*.85 e2:2*.85 a2:3*.9 e2:3*.8 c#2:2*.8 |
    d2:3 d2:3*.85 a2:2*.85 d3:3*.9 a2:3*.8 d2:2*.8 | e2:3 e2:3*.85 b2:2*.85 e3:3*.9 b2:3*.8 e2:2*.8 | f#2:3 f#2:3*.85 c#3:2*.85 f#2:3*.9 c#2:3*.8 a1:2*.8 | g1:3 g1:3*.85 d2:2*.85 e2:3*.95 b1:3*.8 c#2:2*.8`)),
  lead: line(`
    e5:3*.95 f#5:3*.95 a5:2 c#6:3*1.1 b5:5 | r:2 g#5:2*.9 e5:2*.85 g#5:1*.8 b5:1*.85 g#5:4*.95 r:4 | e5:3*.95 f#5:3*.95 a5:2 c#6:3*1.1 d6:5*1.05 | r:2 c#6:2*.95 b5:2*.9 a5:2*.9 b5:3*.95 e5:5*.9 |
    f#5:3*.95 a5:3*.95 c#6:2 e6:3*1.1 c#6:5 | r:2 d6:2*.95 b5:2*.9 d6:1*.85 e6:1*.9 b5:4*.95 r:4 | c#6:4*1.05 b5:2*.9 a5:2*.9 g#5:3*.9 a5:3*.95 c#6:2 | b5:4 d6:4*1.05 c#6:3*1.05 b5:3*.95 g#5:2*.9 |
    e5:4*.95 f#5:4*.95 a5:8*1.05 | c#6:6*1.1 b5:2*.95 g#5:8*.95 | f#5:4*.95 a5:4*.95 b5:8 | c#6:6*1.1 b5:2*.95 a5:4*.95 e5:4*.9 |
    f#5:4*.95 a5:4*.95 c#6:8*1.05 | e6:6*1.1 d6:2*.95 b5:8 | c#6:6*1.05 a5:2*.9 g#5:4*.95 a5:4*.95 | b5:4 a5:4*.95 g#5:4*.95 r:4`),
  counter: line(`
    r:16 | r:12 b4:1*.9 e5:3 | r:16 | r:16 | r:16 | r:12 b4:1*.9 d5:3 | r:16 | r:16 |
    r:16 | r:12 e5:1*.9 g#5:3 | r:16 | r:16 | r:16 | r:12 d5:1*.9 e5:3 | r:16 | r:12 f#5:1*.9 e5:1*.9 c#5:2`),
  // Light on the water: steel pans that never quite come to rest.
  riff: line(`
    a5:2*.9 r:1 f#5:1*.8 a5:2*.9 c#6:2 r:1 a5:1*.85 e5:2*.85 f#5:2*.85 r:2 | g#5:2*.9 r:1 e5:1*.8 g#5:2*.9 b5:2 r:1 g#5:1*.85 e5:2*.85 c#5:2*.85 r:2 | f#5:2*.9 r:1 d5:1*.8 f#5:2*.9 a5:2 r:1 f#5:1*.85 c#5:2*.85 d5:2*.85 r:2 | e5:3*.9 g#5:3*.95 b5:2 a5:4*.95 r:4 |
    a5:2*.9 r:1 f#5:1*.8 a5:2*.9 c#6:2 r:1 e6:1 c#6:2*.95 a5:2*.85 r:2 | b5:2*.95 r:1 a5:1*.85 b5:2*.9 d6:2 r:1 b5:1*.9 f#5:2*.85 a5:2*.85 r:2 | c#6:3 a5:3*.9 g#5:2*.9 a5:3*.95 c#6:3 e6:2*1.05 | d6:3*1.05 b5:3*.95 a5:2*.9 g#5:3*.95 b5:3 r:2`),
};

/** The last three hundred metres. Still A major, but now it goes home at the beginning of every other line, and the bass climbs. */
const finale: Score = {
  bpm: BPM, swing: [2, 0.5], major: 9,
  chords: chart(twice(`
    Amaj9 e3 g#3 b3 c#4
    E13 g#3 b3 c#4 f#4
    F#m9 e3 g#3 a3 c#4
    Dmaj9 f#3 a3 c#4 e4
    Amaj9 e3 a3 b3 c#4
    Dmaj9 f#3 a3 c#4 e4
    Bm9 f#3 a3 c#4 d4 ; E9sus f#3 a3 b3 d4
    E9sus f#3 a3 b3 d4 ; E13 g#3 b3 c#4 f#4`)),
  bass: again(line(`
    a1:2 a1:2*.8 a2:2*.95 a1:2*.8 a1:2*.95 a2:2*.85 e2:2*.8 g#2:2*.85 | g#1:2 g#1:2*.8 g#2:2*.95 g#1:2*.8 e2:2*.95 e2:2*.8 b1:2*.8 e2:2*.85 | f#1:2 f#1:2*.8 f#2:2*.95 f#1:2*.8 f#1:2*.95 f#2:2*.85 c#2:2*.8 e2:2*.85 | d2:2 d2:2*.8 d3:2*.95 d2:2*.8 d2:2*.95 d3:2*.85 a2:2*.8 d2:2*.85 |
    c#2:2 c#2:2*.8 c#3:2*.95 c#2:2*.8 c#2:2*.95 a2:2*.85 e2:2*.8 c#2:2*.85 | d2:2 d2:2*.8 d3:2*.95 d2:2*.8 d2:2*.95 d3:2*.85 a2:2*.8 f#2:2*.85 | b1:2 b1:2*.8 b2:2*.95 b1:2*.8 e2:2*1.05 e2:2*.8 e3:2*.95 e2:2*.8 | e2:2 e2:2*.85 e3:2*.95 e2:2*.85 e2:2 e3:2*.95 b2:2*.9 g#2:2*.95`)),
  lead: again(line(`
    e5:3 f#5:3 a5:2 c#6:5*1.1 r:3 | b5:6*1.1 g#5:2*.95 b5:4 e6:4*1.1 | c#6:3*1.05 a5:3 f#5:2*.95 a5:5*1.05 r:3 | f#5:2*.95 a5:2 d6:6*1.1 c#6:2 a5:4 |
    e5:3 f#5:3 a5:2 c#6:5*1.1 r:3 | d6:6*1.1 c#6:2 a5:4 f#5:4*.95 | b5:3*1.05 d6:3*1.1 f#6:2*1.1 e6:5*1.1 r:3 | d6:3*1.05 b5:3 a5:2 g#5:4 b5:4*1.05`)),
  counter: again(line(`
    r:13 e5:1*.9 e5:2 | r:16 | r:13 c#5:1*.9 e5:2 | r:16 | r:13 e5:1*.9 a5:2 | r:16 | r:13 g#5:1*.9 b5:2 | r:16`)),
};

/** Everything stays in its place, only what is under it turns another way. */
const turned = (s: Score, chords: string, bass: string): Score => ({ ...s, chords: chart(twice(chords)), bass: again(line(bass)) });

/**
 * The other way round. Every note of the tunes, the riffs and the brass is at home in these chords as well, so whoever plays them need not
 * know. In Harlem the bass waits on E and then climbs to church by semitones; in the park it comes down the stairs, one at a time, from C to F;
 * on the square everything hangs over the road without ever landing; and by the river the sun is behind the houses until the last two bars.
 */
export const OTHER: Partial<Record<PartName, Score>> = {
  rideout: turned(harlem, `
    Em9 g3 b3 d4 f#4
    Em7b5 g3 bb3 d4 e4
    Cmaj9 g3 b3 d4 e4
    C9 g3 bb3 d4 e4 ; F9sus g3 bb3 c4 eb4
    Fmaj9 g3 a3 c4 e4
    F#m7b5 a3 c4 e4 f#4
    Gmaj9 a3 b3 d4 f#4 ; E7#9 g#3 b3 d4 g4
    Am9 g3 b3 c4 e4 ; D13 f#3 b3 c4 e4`, `
    e1:3 r:1 e2:2*.8 b1:2*.85 d2:3*.95 r:1 b1:1*.7 d2:1*.75 e2:2*.9 | e1:3 r:1 e2:2*.8 bb1:2*.85 d2:3*.95 r:1 bb1:1*.7 c2:1*.75 d2:2*.9 |
    c2:3 r:1 c3:2*.8 g1:2*.85 b1:3*.95 r:1 g1:1*.7 a1:1*.75 b1:2*.9 | c2:3 r:1 bb1:2*.8 g1:2*.85 f1:3 r:1 c2:1*.75 eb2:1*.8 f2:2*.9 |
    f1:3 r:1 f2:2*.8 c2:2*.85 e2:3*.95 r:1 c2:1*.7 d2:1*.75 f2:2*.9 | f#1:3 r:1 f#2:2*.8 c2:2*.85 e2:3*.95 r:1 a1:1*.7 c2:1*.75 f#1:2*.9 |
    g1:3 r:1 g2:2*.8 d2:2*.85 g#1:3 r:1 b1:1*.75 d2:1*.8 e2:2*.9 | a1:3 r:1 a2:2*.8 e2:2*.85 d2:3 r:1 c2:1*.8 a1:1*.75 f#1:2*.9`),
  'rideout-park': turned(park, `
    Cmaj9 e3 g3 b3 d4 ; Bm7 d3 f#3 a3 b3
    Bbmaj9 d3 f3 a3 c4
    Dm9 f3 a3 c4 e4
    Abmaj9 eb3 g3 bb3 c4
    Cm9 eb3 g3 bb3 d4 ; F9sus eb3 g3 bb3 c4
    Fmaj9 e3 g3 a3 c4 ; D9sus e3 g3 a3 c4
    Gmaj9 f#3 a3 b3 d4 ; E7b9 f3 g#3 b3 d4
    Am9 g3 b3 c4 e4 ; D9sus g3 a3 c4 e4`, `
    c2:5 g2:1*.6 c2:2*.8 b1:5*.95 f#2:1*.6 b1:2*.8 | bb1:5 f2:1*.6 bb1:2*.8 a2:3*.85 f2:3*.8 bb1:2*.8 | a1:5 d2:1*.6 a1:2*.8 a2:3*.85 f2:3*.8 d2:2*.8 | ab1:5 eb2:1*.6 ab1:2*.8 g2:3*.85 eb2:3*.8 c2:2*.8 |
    g1:5 c2:1*.6 g1:2*.8 f1:5*.95 c2:1*.6 f1:2*.8 | f1:5 c2:1*.6 f1:2*.8 d2:5*.95 a1:1*.6 d2:2*.8 | g1:5 d2:1*.6 g1:2*.8 e2:5*.95 b1:1*.6 g#1:2*.85 | a1:5 e2:1*.6 a1:2*.8 d2:5*.95 a1:1*.6 d2:2*.8`),
  'rideout-square': turned(square, `
    Cmaj9 e3 g3 b3 d4
    D9 f#3 a3 c4 e4
    Em9 g3 b3 d4 f#4
    B7#9 d#3 a3 d4 f#4
    Cmaj9 g3 b3 d4 e4
    G13 f3 a3 b3 e4
    Am9 g3 b3 c4 e4 ; Cmaj9 g3 b3 d4 e4
    F#m7b5 e3 a3 c4 f#4 ; B7b9 d#3 a3 c4 f#4`, `
    c2:2 c3:2*.9 c2:1*.7 c2:1*.75 c3:2*.9 g1:2*.9 g2:2*.9 a1:1*.7 b1:1*.75 c3:2*.9 | d2:2 d3:2*.9 d2:1*.7 d2:1*.75 d3:2*.9 a1:2*.9 a2:2*.9 c2:1*.7 c#2:1*.75 d3:2*.9 |
    e2:2 e3:2*.9 e2:1*.7 e2:1*.75 e3:2*.9 b1:2*.9 b2:2*.9 d2:1*.7 e2:1*.75 e3:2*.9 | b1:2 b2:2*.9 b1:1*.7 b1:1*.75 b2:2*.9 f#1:2*.9 f#2:2*.9 a1:1*.7 a#1:1*.75 b2:2*.9 |
    c2:2 c3:2*.9 c2:1*.7 c2:1*.75 c3:2*.9 g1:2*.9 g2:2*.9 e1:1*.7 g1:1*.75 c3:2*.9 | b1:2 b2:2*.9 b1:1*.7 b1:1*.75 b2:2*.9 g1:2*.9 g2:2*.9 b1:1*.7 d2:1*.75 g2:2*.9 |
    a1:2 a2:2*.9 a1:1*.7 a1:1*.75 a2:2*.9 c2:2 c3:2*.9 c2:1*.7 c2:1*.75 c3:2*.9 | f#1:2 f#2:2*.9 f#1:1*.7 f#1:1*.75 f#2:2*.9 b1:2 b2:2*.9 a1:1*.7 f#1:1*.75 d#2:2*.9`),
  'rideout-sunset': turned(sunset, `
    F#m9 g#3 a3 c#4 e4
    E69 g#3 b3 c#4 f#4
    Dmaj9 f#3 a3 c#4 e4
    Amaj9 g#3 b3 c#4 e4
    Bm9 f#3 a3 c#4 d4
    Cmaj9 g3 b3 d4 e4
    Dmaj9 f#3 a3 c#4 e4
    E9sus f#3 a3 b3 d4 ; E13 g#3 b3 c#4 f#4`, `
    f#1:6 f#2:2*.8 c#2:4*.9 e2:4*.85 | e2:6 b1:2*.8 e2:4*.9 g#1:4*.85 | d2:6 a1:2*.8 d2:4*.9 f#2:4*.85 | c#2:6 a1:2*.8 a2:4*.9 e2:4*.85 |
    b1:6 b2:2*.8 f#2:4*.9 a2:4*.85 | c2:6 c3:2*.8 g2:4*.9 b2:4*.85 | d2:6 d3:2*.8 a2:4*.9 c#3:4*.85 | e2:3 e2:3*.85 b2:2*.85 e2:3*.95 e3:3*.9 g#1:2*.85`),
};

export const PARTS: Record<PartName, Score> = { rideout: harlem, 'rideout-park': park, 'rideout-square': square, 'rideout-sunset': sunset, 'rideout-finale': finale };
