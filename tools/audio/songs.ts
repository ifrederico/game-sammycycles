/**
 * The seven Sammy Cycles songs. Every one quotes the same five-note Sammy motif, scale degrees 5 6 1 3 2
 * (in C: G A C E D), so the soundtrack reads as one record.
 */
import { OTHER, PARTS } from './rideout-score.ts';
import type { PartName } from './rideout-score.ts';
import { chart, line, stepsOf } from './score.ts';
import type { Score } from './score.ts';
import { SR, loopGrid } from './synth.ts';

export type SongName = 'williamsburg' | 'bridge' | 'downtown' | 'park' | 'uptown' | 'neon' | 'midnight' | PartName;

/** Dawn over Grand Street. C major, swung sixteenths. */
const williamsburg: Score = {
  bpm: 92, swing: [2, 0.585], major: 0,
  chords: chart(`
    Cmaj9 e3 g3 b3 d4
    Am9 e3 g3 b3 c4
    Dm9 f3 a3 c4 e4
    G13 f3 a3 b3 e4
    Em7 e3 g3 b3 d4
    A7b9 g3 bb3 c#4 e4
    Dm9 f3 a3 c4 e4 ; G13 f3 a3 b3 e4
    Cmaj9/8 e3 g3 b3 d4 ; Gm9/4 f3 a3 bb3 d4 ; C13/4 e3 a3 bb3 d4
    Fmaj9 e3 g3 a3 c4
    Fm6 f3 ab3 c4 d4
    Em7 e3 g3 b3 d4
    A7b9 g3 bb3 c#4 e4
    Dm9 f3 a3 c4 e4
    G9sus f3 a3 c4 d4 ; G13b9 f3 ab3 b3 e4
    Cmaj9 e3 g3 b3 d4 ; Am9 e3 g3 b3 c4
    Dm9 f3 a3 c4 e4 ; G13 f3 a3 b3 e4`),
  bass: line(`
    c2:5 r:1 c2:1*.5 g2:2 r:1 e2:3 g2:3 | a1:5 r:1 a1:1*.5 e2:2 r:1 g2:3 a2:3 | d2:5 r:1 d2:1*.5 a2:2 r:1 c3:3 a2:3 | g1:5 r:1 g1:1*.5 d2:2 r:1 f2:3 d2:3 |
    e2:5 r:1 e2:1*.5 b2:2 r:1 d3:3 b2:3 | a1:5 r:1 a1:1*.5 e2:2 r:1 g2:3 c#2:3 | d2:5 r:1 a2:2 g1:5 r:1 b1:2 | c2:5 r:1 e2:2 g2:4 c2:2 e2:2 |
    f2:5 r:1 f2:1*.5 c3:2 r:1 a2:3 c3:3 | f2:5 r:1 f2:1*.5 c3:2 r:1 ab2:3 f2:3 | e2:5 r:1 e2:1*.5 b2:2 r:1 g2:3 b2:3 | a1:5 r:1 a1:1*.5 e2:2 r:1 g2:3 e2:3 |
    d2:5 r:1 d2:1*.5 a2:2 r:1 f2:3 a2:3 | g1:5 r:1 d2:2 g1:4 b1:2 d2:2 | c2:5 r:1 g2:2 a1:5 r:1 e2:2 | d2:5 r:1 a2:2 g1:4 a1:2 b1:2`),
  lead: line(`
    r:2 g4:2*.8 a4:2*.85 c5:2 e5:3*1.1 d5:5 | r:4 c5:2 d5:2*.9 e5:3 c5:3*.9 a4:2*.8 | r:2 a4:2*.8 c5:2*.85 d5:2 f5:3*1.1 e5:5 | r:4 e5:2 d5:2*.9 b4:6 r:2 |
    r:2 g4:2*.8 b4:2*.85 d5:2 g5:3*1.1 e5:5 | r:4 c#5:2 e5:2*.9 g5:3 e5:3*.9 c#5:2*.85 | f5:4 e5:2*.85 d5:2*.85 e5:3 d5:3*.9 b4:2*.85 | c5:6 r:2 d5:2*.85 bb4:2*.85 a4:2*.8 g4:2*.8 |
    a4:3 c5:3*.9 e5:2*.95 g5:6*1.05 e5:2*.85 | ab4:3 c5:3*.9 d5:2*.95 f5:6 d5:2*.85 | g4:3 b4:3*.9 d5:2*.95 e5:6 d5:2*.85 | c#5:3 e5:3*.9 g5:2 bb5:4*1.05 a5:4 |
    a5:4 f5:4*.9 e5:2*.85 f5:2*.85 a5:4 | g5:4 e5:2*.85 d5:2*.85 e5:3 d5:3*.9 b4:2*.85 | g4:2*.85 a4:2*.85 c5:2 e5:2 e5:2*1.05 d5:6 | r:4 c5:2*.85 a4:2*.8 b4:4 r:4`),
  counter: line(`
    r:16 | g5:2 r:14 | r:16 | a5:2*.8 g5:2*.8 r:12 |
    r:16 | bb5:2*.8 g5:2*.8 r:12 | r:16 | r:8 r:8 |
    r:8 a5:2*.6 c6:2*.7 r:4 | r:8 ab5:2*.6 c6:2*.7 r:4 | r:8 g5:2*.6 b5:2*.7 r:4 | r:16 |
    r:16 | r:16 | r:10 a5:2*.6 b5:2*.65 c6:2*.7 | d6:4*.7 r:4 r:8`),
  inner: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    a3:8 c4:8 | ab3:8 d4:8 | d4:8 b3:8 | c#4:8 bb3:8 | a3:8 c4:8 | c4:8 b3:4 ab3:4 | g3:8 c4:8 | f4:8 b3:8`, 0.7),
  lick: line(`
    r:16 | g4:2 e4:2 r:12 | r:16 | a4:2 g4:2 r:12 | r:16 | bb4:2 g4:2 r:12 | r:16 | r:16 |
    r:12 g5:1 e5:1 c5:2 | r:12 ab5:1 f5:1 d5:2 | r:12 g5:1 e5:1 b4:2 | r:16 | r:16 | r:16 | r:16 | r:12 g4:1 a4:1 b4:2`, 0.46),
};

/** Williamsburg Bridge: G major seen from the fourth degree, so it always feels held up in the air. */
const bridge: Score = {
  bpm: 104, swing: [2, 0.5], major: 7,
  chords: chart(`
    Cmaj9 g3 b3 d4 e4
    D69 f#3 a3 b3 e4
    Em9 g3 b3 d4 f#4
    Bm7 f#3 a3 b3 d4
    Cmaj9 g3 b3 d4 e4
    D69 f#3 a3 b3 e4
    Gmaj9 f#3 a3 b3 d4
    E7sus e3 a3 b3 d4 ; E7 e3 g#3 b3 d4
    Am9 e3 g3 b3 c4
    D9sus e3 g3 a3 c4 ; D9 e3 f#3 a3 c4
    Gmaj9 d3 f#3 a3 b3
    Em9 d3 f#3 g3 b3
    Cmaj9 e3 g3 b3 d4
    Cm6 eb3 g3 a3 d4
    Gmaj9 f#3 a3 b3 d4
    D9sus e3 g3 a3 c4 ; D13 f#3 b3 c4 e4`),
  bass: line(`
    c2:2 c3:2*.7 c2:2 c3:2*.7 c2:2 c3:2*.7 c2:1 c2:1*.6 e2:2 | d2:2 d3:2*.7 d2:2 d3:2*.7 d2:2 d3:2*.7 a2:2 d2:2 | e2:2 e3:2*.7 e2:2 e3:2*.7 e2:2 e3:2*.7 e2:1 e2:1*.6 d2:2 | b1:2 b2:2*.7 b1:2 b2:2*.7 b1:2 b2:2*.7 d2:2 b1:2 |
    c2:2 c3:2*.7 c2:2 c3:2*.7 c2:2 c3:2*.7 g2:2 c2:2 | d2:2 d3:2*.7 d2:2 d3:2*.7 d2:2 d3:2*.7 a2:2 d2:2 | b1:2 b2:2*.7 b1:2 b2:2*.7 d2:2 d3:2*.7 g2:2 d2:2 | e2:2 e3:2*.7 e2:2 e3:2*.7 e2:2 e3:2*.7 b2:2 g#2:2 |
    a1:2 a2:2*.7 a1:2 a2:2*.7 a1:2 a2:2*.7 a1:1 a1:1*.6 c2:2 | d2:2 d3:2*.7 d2:2 d3:2*.7 d2:2 d3:2*.7 a2:2 f#2:2 | g2:2 g3:2*.6 g2:2 g3:2*.6 g2:2 g3:2*.6 d2:2 f#2:2 | e2:2 e3:2*.7 e2:2 e3:2*.7 e2:2 e3:2*.7 b2:2 d2:2 |
    c2:2 c3:2*.7 c2:2 c3:2*.7 c2:2 c3:2*.7 g2:2 c2:2 | c2:2 c3:2*.7 c2:2 c3:2*.7 c2:2 eb3:2*.7 g2:2 c2:2 | d2:2 d3:2*.7 d2:2 d3:2*.7 g2:2 d3:2*.7 b2:2 g2:2 | d2:2 d3:2*.7 d2:2 d3:2*.7 d2:2 a2:2 f#2:2 d2:2`),
  lead: line(`
    r:4 d4:2*.8 e4:2*.85 g4:4*.95 b4:4*1.05 | a4:12 r:4 | r:4 d4:2*.8 e4:2*.85 g4:4*.95 d5:4*1.05 | b4:10 a4:2*.85 f#4:4*.85 |
    g4:6 e4:2*.8 g4:4*.9 b4:4 | a4:4*.9 b4:4*.95 d5:4 f#5:4*1.05 | g5:6*1.1 f#5:2*.9 d5:8 | e5:8 d5:4*.9 b4:4*.85 |
    c5:4 b4:2*.85 c5:2*.9 e5:8*1.05 | d5:6 c5:2*.85 a4:4*.9 e5:4 | b4:4*.9 a4:2*.8 b4:2*.85 d5:8 | g4:4*.85 f#4:2*.8 g4:2*.85 b4:8 |
    r:2 d5:2*.85 e5:2*.9 g5:2 b5:4*1.1 a5:4 | g5:6*1.05 eb5:2*.9 d5:4*.95 c5:4*.9 | b4:8*.95 d5:4*.95 g5:4*1.05 | e5:6 d5:2*.85 c5:4*.9 b4:4*.85`),
  counter: line(`
    r:16 | r:12 f#5:2*.7 a5:2*.75 | r:16 | r:12 d5:2*.7 f#5:2*.75 | r:16 | r:16 | r:12 b5:2*.7 a5:2*.65 | r:12 g#5:2*.65 b5:2*.7 |
    r:10 g5:2*.6 b5:2*.7 a5:2*.65 | r:16 | r:10 f#5:2*.6 a5:2*.7 b5:2*.7 | r:10 g5:2*.6 b5:2*.7 d6:2*.7 | r:16 | r:16 | r:16 | r:16`),
  inner: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    e4:8 c4:8 | c4:8 f#4:8 | d4:8 b3:8 | b3:8 g4:8 | e4:12 d4:4 | eb4:12 d4:4 | d4:8 b3:8 | c4:8 f#4:8`, 0.7),
};

/** Lower East Side, Chinatown, SoHo: A dorian strut. */
const downtown: Score = {
  bpm: 98, swing: [2, 0.56], major: 0,
  chords: chart(`
    Am9 g3 b3 c4 e4
    D13 f#3 b3 c4 e4
    Am9 g3 b3 c4 e4
    D13 f#3 b3 c4 e4
    Fmaj9 g3 a3 c4 e4
    Em7 g3 b3 d4 e4
    Dm9 f3 a3 c4 e4 ; G13 f3 a3 b3 e4
    Cmaj9 e3 g3 b3 d4 ; E7#9 d3 g#3 d4 g4
    Fmaj9 g3 a3 c4 e4
    G13 f3 a3 b3 e4
    Em7 g3 b3 d4 e4
    A7b9 g3 bb3 c#4 e4
    Dm9 f3 a3 c4 e4
    Bbmaj9 f3 a3 c4 d4
    Am9 e3 g3 b3 c4
    Bm7b5 f3 a3 b3 d4 ; E7#9 d3 g#3 d4 g4`),
  bass: line(`
    a1:3 r:1 a1:1*.5 r:1 a2:1 g2:1*.8 r:2 e2:2*.9 g2:2 e2:1*.8 g2:1*.8 | d2:3 r:1 d2:1*.5 r:1 d3:1 c3:1*.8 r:2 a2:2*.9 f#2:2 g2:1*.7 g#2:1*.8 | a1:3 r:1 a1:1*.5 r:1 a2:1 g2:1*.8 r:2 e2:2*.9 g2:2 a2:1*.8 c3:1*.8 | d3:2 r:1 d2:1*.6 r:2 a2:1 c3:1*.8 r:2 d2:2*.9 a1:1*.8 c2:1*.8 e2:2 |
    f2:3 r:1 f2:1*.5 r:1 f3:1*.8 e3:1*.7 r:2 c3:2*.9 a2:2 f2:2 | e2:3 r:1 e2:1*.5 r:1 e3:1*.8 d3:1*.7 r:2 b2:2*.9 g2:2 e2:2 | d2:3 r:1 a2:1 c3:1*.8 d2:2*.9 g1:3 r:1 d2:1 f2:1*.8 b1:2 | c2:3 r:1 g2:1 b2:1*.8 c3:2*.9 e2:3 r:1 e3:1*.8 d3:1*.8 b2:1*.8 g#2:1*.8 |
    f2:3 r:1 f2:1*.5 r:1 a2:1 c3:1*.8 r:2 f2:2*.9 a2:2 f2:1*.8 f#2:1*.8 | g2:3 r:1 g2:1*.5 r:1 b2:1 d3:1*.8 r:2 g2:2*.9 f2:2 f2:2*.8 | e2:3 r:1 e2:1*.5 r:1 g2:1 b2:1*.8 r:2 e2:2*.9 g2:2 g#2:2*.8 | a2:3 r:1 a1:1*.6 r:1 c#2:1 e2:1*.8 r:2 g2:2*.9 e2:2 c#2:2*.8 |
    d2:3 r:1 d2:1*.5 r:1 f2:1 a2:1*.8 r:2 d3:2*.9 c3:2 a2:2*.8 | bb1:3 r:1 bb1:1*.5 r:1 d2:1 f2:1*.8 r:2 bb2:2*.9 a2:2 f2:2*.8 | a1:3 r:1 a1:1*.5 r:1 e2:1 g2:1*.8 r:2 a2:2*.9 e2:2 c2:2*.8 | b1:3 r:1 f2:1 a2:1*.8 b2:2*.9 e2:3 r:1 e2:1*.8 g#2:1*.8 b2:1*.8 g#2:1*.8`),
  lead: line(`
    g4:1*.8 a4:3 c5:2 r:2 e5:2*1.1 d5:2 c5:2*.9 a4:2*.85 | b4:3 r:1 b4:2*.9 a4:2*.85 f#4:4 r:4 | g4:1*.8 a4:3 c5:2 r:2 e5:2 g5:2*1.1 e5:2*.9 c5:2*.85 | d5:3 r:1 c5:2*.9 b4:2*.85 a4:5 r:3 |
    a4:2 c5:2*.9 e5:4 a5:0.5*.8 g5:3.5*1.1 e5:4*.9 | d5:2 b4:2*.85 g4:4 r:2 b4:2*.85 d5:2*.9 e5:2*.95 | f5:3*1.05 e5:1*.8 d5:2*.9 a4:2*.85 b4:3 d5:1*.8 e5:4 | g5:3*1.05 e5:1*.8 c5:4 b4:2*.85 g#4:2*.85 b4:2*.9 d5:2*.95 |
    r:4 c5:2*.85 a4:2*.8 c5:3 d5:0.5*.8 e5:3.5*1.05 r:1 | r:4 d5:2*.85 b4:2*.8 d5:3 e5:0.5*.8 f5:3.5*1.05 r:1 | r:4 e5:2*.85 d5:2*.8 g5:3*1.05 e5:4 r:1 | r:4 e5:2*.85 c#5:2*.8 g5:3 bb5:4*1.05 r:1 |
    g#5:0.5*.8 a5:3.5*1.05 f5:2*.9 e5:2*.85 d5:4 a4:4*.85 | c5:4 d5:2*.85 f5:2*.9 a5:4*1.05 f5:4*.9 | g4:2*.85 a4:2*.9 c5:2*.95 e5:2*1.05 d5:4 c5:4*.9 | d5:4 b4:2*.85 a4:2*.8 g#4:4*.95 r:4`),
  counter: line(`
    r:6 e5:1*.7 g5:1*.75 r:8 | r:12 f#5:1*.7 a5:1*.7 b5:1*.75 c6:1*.8 | r:6 e5:1*.7 g5:1*.75 r:8 | r:13 e5:1*.7 f#5:1*.7 a5:1*.75 |
    r:16 | r:8 g5:1*.7 e5:1*.7 r:6 | r:16 | r:16 |
    a5:1*.8 c6:1*.8 e6:2*.85 r:12 | b5:1*.8 d6:1*.8 e6:2*.85 r:12 | g5:1*.8 b5:1*.8 d6:2*.85 r:12 | g5:1*.8 bb5:1*.8 c#6:2*.85 r:12 |
    r:16 | r:16 | r:16 | r:12 e5:1*.7 g#5:1*.7 b5:1*.75 d6:1*.8`),
};

/** Central Park at golden hour: F major, bossa, all secondary dominants and one long exhale. */
const park: Score = {
  bpm: 88, swing: [2, 0.515], major: 5,
  chords: chart(`
    Fmaj9 e3 g3 a3 c4
    Em7b5 e3 g3 bb3 d4 ; A7b9 e3 g3 bb3 c#4
    Dm9 e3 f3 a3 c4
    Cm9 eb3 g3 bb3 d4 ; F13 eb3 g3 a3 d4
    Bbmaj9 d3 f3 a3 c4
    Bbm6 db3 f3 g3 bb3 ; Eb13 db3 f3 g3 c4
    Am7 e3 g3 a3 c4 ; D7b9 eb3 f#3 a3 c4
    Gm9 d3 f3 a3 bb3 ; C13 d3 e3 a3 bb3
    Bbmaj9 d3 f3 a3 c4
    C9sus d3 f3 g3 bb3 ; C9 d3 e3 g3 bb3
    Am7 e3 g3 a3 c4
    Dm9 e3 f3 a3 c4
    Gm9 d3 f3 a3 bb3
    Bbm9 db3 f3 ab3 c4 ; Eb13 db3 f3 g3 c4
    Fmaj9 e3 g3 a3 c4 ; D7b9 eb3 f#3 a3 c4
    Gm9 d3 f3 a3 bb3 ; C13b9 db3 e3 a3 bb3`),
  bass: line(`
    f2:5 r:1 c2:2*.8 c2:5*.9 r:1 f2:2*.8 | e2:5 r:1 bb2:2*.8 a1:5*.95 r:1 c#2:2*.8 | d2:5 r:1 a2:2*.8 a2:5*.9 r:1 d2:2*.8 | c2:5 r:1 g2:2*.8 f2:5*.95 r:1 a2:2*.8 |
    bb1:5 r:1 f2:2*.8 f2:5*.9 r:1 bb1:2*.8 | bb1:5 r:1 db2:2*.8 eb2:5*.95 r:1 g2:2*.8 | a2:5 r:1 e2:2*.8 d2:5*.95 r:1 f#2:2*.8 | g2:5 r:1 d2:2*.8 c2:5*.95 r:1 e2:2*.8 |
    bb1:5 r:1 f2:2*.8 bb2:5*.9 r:1 a2:2*.8 | c2:5 r:1 g2:2*.8 c2:5*.95 r:1 bb1:2*.8 | a1:5 r:1 e2:2*.8 a2:5*.9 r:1 e2:2*.8 | d2:5 r:1 a2:2*.8 d2:5*.9 r:1 f2:2*.8 |
    g2:5 r:1 d2:2*.8 g1:5*.9 r:1 a1:2*.8 | bb1:5 r:1 f2:2*.8 eb2:5*.95 r:1 g2:2*.8 | f2:5 r:1 c2:2*.8 d2:5*.95 r:1 f#2:2*.8 | g2:5 r:1 d2:2*.8 c2:5*.95 r:1 e2:2*.8`),
  lead: line(`
    r:4 c5:2*.8 d5:2*.85 f5:2*.95 g5:0.5*.7 a5:5.5*1.05 | g5:8 e5:2*.85 g5:2*.9 bb5:2 a5:2*.9 | f5:6 e5:2*.85 d5:4*.9 a4:4*.85 | r:2 g4:2*.75 bb4:2*.8 d5:2*.85 eb5:4 d5:4*.9 |
    c5:6*.95 d5:2*.85 f5:4*.95 g5:0.5*.7 a5:3.5*1.05 | g5:6 f5:2*.85 db5:4*.95 c5:4*.85 | c5:4*.9 e5:4*.95 f#5:4 eb5:4*.9 | d5:4*.95 bb4:2*.8 a4:2*.8 a4:5*.9 g4:3*.75 |
    f5:3 d5:3*.85 bb4:2*.8 d5:4*.9 f5:4*.95 | f5:0.5*.7 g5:5.5*1.05 f5:2*.85 e5:4*.95 d5:4*.85 | e5:3 c5:3*.85 a4:2*.8 c5:4*.9 e5:4*.95 | f5:6*1.05 e5:2*.85 d5:6*.9 r:2 |
    d5:3 bb4:3*.85 a4:2*.8 bb4:4*.9 d5:4*.95 | eb5:0.5*.7 f5:5.5*1.05 eb5:2*.85 db5:4*.95 c5:4*.85 | c5:2*.8 d5:2*.85 f5:2*.95 a5:2*1.05 a5:4 f#5:4*.9 | a5:0.5*.7 g5:7.5 e5:4*.9 db5:4*.8`),
  counter: line(`
    r:16 | r:16 | r:12 a5:2*.6 c6:2*.65 | r:16 | r:16 | r:16 | r:16 | r:12 e6:2*.6 d6:2*.55 |
    r:16 | r:16 | r:16 | r:14 f5:1*.55 a5:1*.6 | r:16 | r:16 | r:16 | r:12 bb5:1*.5 a5:1*.5 g5:1*.5 e5:1*.5`),
  inner: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    d4:8 c4:8 | f4:8 e4:8 | c4:8 e4:8 | f4:8 a4:4 f4:4 | d4:8 bb3:8 | db4:8 db4:4 c4:4 | c4:8 c4:4 eb4:4 | d4:8 db4:4 bb3:4`, 0.7),
  lick: line(`
    c5:1 a4:1*.9 g4:2 r:12 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    r:16 | r:16 | r:16 | r:14 f4:1 a4:1 | r:16 | r:16 | r:16 | r:12 bb4:1 a4:1*.9 g4:1*.85 e4:1*.8`, 0.5),
};

/** Harlem at sunset: D minor soul-jazz with a walking bass. */
const uptown: Score = {
  bpm: 100, swing: [4, 0.63], major: 5,
  chords: chart(`
    Dm9 f3 a3 c4 e4
    Em7b5 g3 bb3 d4 e4 ; A7b9 g3 bb3 c#4 e4
    Dm9 f3 a3 c4 e4
    Am7 g3 a3 c4 e4 ; D7b9 f#3 a3 c4 eb4
    Gm9 f3 a3 bb3 d4
    C13 e3 a3 bb3 d4
    Fmaj9 e3 g3 a3 c4 ; Bb13 d3 g3 ab3 c4
    Em7b5 e3 g3 bb3 d4 ; A7b9 e3 g3 bb3 c#4
    Gm9 f3 a3 bb3 d4
    C13 e3 a3 bb3 d4
    Am7 e3 g3 a3 c4
    D7b9 eb3 f#3 a3 c4
    Gm9 d3 f3 a3 bb3
    Bbm6 db3 f3 g3 bb3 ; Eb9 db3 f3 g3 bb3
    Fmaj9 e3 g3 a3 c4 ; D7b9 eb3 f#3 a3 c4
    Em7b5 e3 g3 bb3 d4 ; A7b9 e3 g3 bb3 c#4`),
  bass: line(`
    d2:4 f2:4*.85 a2:4*.95 f2:2*.8 d2:2*.55 | e2:4 bb2:4*.85 a2:4*.95 c#2:4*.85 | d2:4 e2:4*.85 f2:4*.95 g2:4*.85 | a2:4 e2:4*.85 d2:4*.95 f#2:2*.85 a2:2*.55 |
    g2:4 bb2:4*.85 d3:4*.95 b2:4*.85 | c3:4 bb2:4*.85 g2:4*.95 e2:2*.85 g2:2*.55 | f2:4 a2:4*.85 bb2:4*.95 f2:4*.85 | e2:4 g2:4*.85 a2:4*.95 a1:2*.85 c#2:2*.6 |
    g2:4 bb2:4*.85 d3:4*.95 bb2:4*.85 | c3:4 g2:4*.85 e2:4*.95 g2:2*.85 e2:2*.55 | a2:4 c3:4*.85 e3:4*.9 c3:4*.85 | d2:4 c3:4*.85 a2:4*.95 f#2:4*.85 |
    g2:4 d2:4*.85 g2:4*.95 a2:4*.85 | bb2:4 f2:4*.85 eb2:4*.95 g2:4*.85 | f2:4 a2:4*.85 d2:4*.95 f#2:4*.85 | e2:4 bb2:4*.85 a2:4*.95 c#2:2*.85 e2:2*.55`),
  lead: line(`
    r:2 c5:2*.8 d5:2*.85 f5:2*.95 g#5:0.5*.7 a5:3.5*1.1 g5:4*.9 | g5:6 e5:2*.85 c#5:4*.95 e5:2*.8 g5:2*.85 | f5:6 d5:2*.85 a4:5*.9 r:3 | r:2 c5:2*.8 e5:2*.9 g5:2*.95 f#5:4 eb5:4*.9 |
    c#5:0.5*.7 d5:5.5 bb4:2*.8 d5:4*.9 f5:4 | eb5:0.5*.7 e5:5.5 d5:2*.85 c5:4*.9 a4:4*.8 | a4:2*.8 c5:2*.85 e5:4 d5:4*.95 ab4:4*.85 | g4:4*.85 bb4:4*.9 a4:5*.9 r:3 |
    r:4 c#5:0.5*.6 d5:2.5*.9 f5:1*.8 d5:4 bb4:4*.85 | r:4 eb5:0.5*.6 e5:2.5*.9 g5:1*.8 e5:4 c5:4*.85 | r:4 e5:3*.95 g5:1*.85 g#5:0.5*.7 a5:3.5*1.1 g5:4*.95 | f#5:6 eb5:2*.85 c5:4*.9 a4:4*.8 |
    bb4:4*.85 d5:4*.9 f5:4*.95 a5:4*1.05 | g5:6 f5:2*.85 db5:4*.95 bb4:4*.85 | c5:2*.8 d5:2*.85 f5:2*.95 a5:2*1.05 f#5:4 eb5:4*.9 | g5:4*.95 e5:4*.9 c#5:5*.95 r:3`),
  counter: line(`
    r:16 | r:16 | r:12 a5:2*.7 c6:2*.75 | r:16 | r:16 | r:16 | r:16 | r:12 g5:2*.7 e5:2*.65 |
    bb5:2*.75 d6:2*.8 r:12 | bb5:2*.75 d6:2*.8 r:12 | c6:2*.75 e6:2*.8 r:12 | r:16 | r:16 | r:16 | r:16 | r:12 a5:2*.65 bb5:2*.6`),
  inner: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    bb3:8 d4:8 | e4:8 bb3:8 | c4:8 e4:8 | eb4:8 c4:8 | d4:8 bb3:8 | bb3:8 g3:8 | a3:8 c4:8 | bb3:8 c#4:8`, 0.7),
  lick: line(`
    r:16 | r:16 | r:12 a4:2 c5:2 | r:16 | r:16 | r:16 | r:16 | r:12 g4:2 e4:2 |
    bb4:2 d5:2 r:12 | bb4:2 d5:2 r:12 | c5:2 e5:2 r:12 | r:16 | r:16 | r:16 | r:16 | r:12 a4:2 bb4:2`, 0.5),
};

/** Times Square: C major city pop on the royal road, with a borrowed bVI-bVII lift near the end. */
const neon: Score = {
  bpm: 116, swing: [2, 0.5], major: 0,
  chords: chart(`
    Fmaj9 e3 g3 a3 c4
    G13 f3 a3 b3 e4
    Em7 e3 g3 b3 d4
    Am9 g3 b3 c4 e4
    Dm9 f3 a3 c4 e4
    G13 f3 a3 b3 e4
    Cmaj9 e3 g3 b3 d4
    Gm9 f3 a3 bb3 d4 ; C9 e3 g3 bb3 d4
    Fmaj9 e3 g3 a3 c4
    Fm9 eb3 g3 ab3 c4 ; Bb13 d3 g3 ab3 c4
    Em7 e3 g3 b3 d4
    A7b9 e3 g3 bb3 c#4
    Dm9 e3 f3 a3 c4
    G9sus f3 a3 c4 d4 ; G13 f3 a3 b3 e4
    Abmaj9 g3 bb3 c4 eb4 ; Bb6 g3 bb3 d4 f4
    Cmaj9 g3 b3 d4 e4 ; C9 g3 bb3 d4 e4`),
  bass: line(`
    f1:2 r:1 f1:1*.6 f2:1 r:1 f1:2 r:1 c2:1*.8 f2:2 e2:2 c2:2*.9 | g1:2 r:1 g1:1*.6 g2:1 r:1 g1:2 r:1 d2:1*.8 g2:2 f2:2 d2:2*.9 | e2:2 r:1 e2:1*.6 e3:1*.8 r:1 e2:2 r:1 b1:1*.8 e2:2 g2:2 b2:2*.9 | a1:2 r:1 a1:1*.6 a2:1 r:1 a1:2 r:1 e2:1*.8 a2:2 g2:2 e2:2*.9 |
    d2:2 r:1 d2:1*.6 d3:1*.8 r:1 d2:2 r:1 a1:1*.8 d2:2 f2:2 a2:2*.9 | g1:2 r:1 g1:1*.6 g2:1 r:1 g1:2 r:1 d2:1*.8 g2:2 a2:2 b2:2*.9 | c2:2 r:1 c2:1*.6 c3:1*.8 r:1 c2:2 r:1 g1:1*.8 c2:2 e2:2 g2:2*.9 | g1:2 r:1 g2:1*.8 d2:2 g1:2 c2:2 r:1 c3:1*.8 bb2:2 g2:2 |
    f1:2 r:1 f1:1*.6 f2:1 r:1 f1:2 r:1 c2:1*.8 f2:2 e2:2 c2:2*.9 | f1:2 r:1 f1:1*.6 f2:1 r:1 ab1:2*.9 bb1:2 r:1 bb1:1*.6 bb2:2 f2:2*.9 | e2:2 r:1 e2:1*.6 e3:1*.8 r:1 e2:2 r:1 b1:1*.8 e2:2 g2:2 b2:2*.9 | a1:2 r:1 a1:1*.6 a2:1 r:1 a1:2 r:1 e2:1*.8 g2:2 e2:2 c#2:2*.9 |
    d2:2 r:1 d2:1*.6 d3:1*.8 r:1 d2:2 r:1 a1:1*.8 d2:2 f2:2 a2:2*.9 | g1:2 r:1 g1:1*.6 g2:1 r:1 d2:2 g1:2 r:1 g2:1*.8 a2:2 b2:2*.9 | ab1:2 r:1 ab1:1*.6 ab2:1 r:1 eb2:2 bb1:2 r:1 bb1:1*.6 bb2:1 r:1 f2:2*.9 | c2:2 r:1 c2:1*.6 c3:1*.8 r:1 g2:2 c2:2 r:1 c2:1*.6 bb1:2 g1:2*.9`),
  lead: line(`
    g4:2*.85 a4:2*.9 c5:2*.95 e5:4*1.1 d5:2*.9 c5:4*.9 | b4:3*.9 d5:3*.95 g5:4*1.1 f5:2*.85 e5:4*.95 | d5:2*.85 e5:2*.9 g5:2*.95 b5:4*1.1 a5:2*.9 g5:4*.9 | e5:3*.9 g5:3*.95 c6:4*1.1 b5:2*.85 a5:4*.95 |
    f5:2*.95 f5:1*.8 e5:1*.75 d5:2*.85 f5:2*.9 a5:4*1.05 r:2 g5:2*.85 | g5:3 f5:3*.9 e5:2*.85 d5:4*.95 b4:4*.85 | c5:2*.85 d5:2*.9 e5:2*.95 g5:4*1.1 e5:2*.85 d5:4*.9 | d5:3*.95 bb4:3*.9 a4:2*.8 bb4:3*.9 c5:3*.9 d5:2*.95 |
    c6:6*1.1 a5:2*.85 g5:4*.95 e5:4*.85 | c6:6*1.1 ab5:2*.85 g5:4*.95 f5:4*.85 | b5:6*1.1 g5:2*.85 e5:4*.95 d5:4*.85 | c#5:2*.85 e5:2*.9 g5:2*.95 bb5:2 a5:6*1.05 r:2 |
    r:2 a5:2 a5:2*.85 g5:2*.85 f5:4*.95 e5:4*.9 | d5:3*.9 f5:3*.95 g5:2 a5:3*1.05 b5:3*1.05 r:2 | c6:4*1.1 bb5:2*.9 ab5:2*.85 bb5:4 d6:4*1.1 | g4:2*.85 a4:2*.9 c5:2*.95 e5:4*1.1 d5:6`),
  counter: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16`),
  lick: line(`
    r:16 | r:16 | r:16 | r:12 c5:1*.8 e5:1*.85 g5:1*.9 b5:1 | r:16 | r:16 | r:16 | r:12 g4:1*.8 bb4:1*.85 d5:1*.9 e5:1 |
    r:16 | r:16 | r:16 | r:12 c#5:1*.8 e5:1*.85 g5:1*.9 bb5:1 | r:16 | r:16 | r:16 | r:12 g4:1*.8 bb4:1*.85 d5:1*.9 e5:1`, 0.6),
};

/** Brooklyn Bridge at midnight: E minor, a lonely reed, and a G major promise of morning. */
const midnight: Score = {
  bpm: 84, swing: [2, 0.555], major: 7,
  chords: chart(`
    Em9 g3 b3 d4 f#4
    Cmaj9 g3 b3 d4 e4
    Am9 g3 b3 c4 e4
    F#m7b5 f#3 a3 c4 e4 ; B7b9 f#3 a3 c4 d#4
    Em9 g3 b3 d4 f#4
    A13 g3 b3 c#4 f#4
    Cmaj9 g3 b3 d4 e4
    F#m7b5 f#3 a3 c4 e4 ; B7b9 f#3 a3 c4 d#4
    Gmaj9 f#3 a3 b3 d4
    F#m7b5 f#3 a3 c4 e4 ; B7b9 f#3 a3 c4 d#4
    Em9 g3 b3 d4 f#4
    C#m7b5 g3 b3 c#4 e4
    Cmaj9 g3 b3 d4 e4
    Cm6 g3 a3 c4 eb4
    Bm7 f#3 a3 b3 d4 ; E7b9 f3 g#3 b3 d4
    Am9 g3 b3 c4 e4 ; B7b9 f#3 a3 c4 d#4`),
  bass: line(`
    e2:7 r:1 b2:2*.7 e2:4*.85 g2:2*.7 | c2:7 r:1 g2:2*.7 c2:4*.85 e2:2*.7 | a1:7 r:1 e2:2*.7 a2:4*.8 g2:2*.7 | f#2:6 r:1 c2:1*.6 b1:6 r:1 d#2:1*.6 |
    e2:7 r:1 b2:2*.7 e2:4*.85 g2:2*.7 | a1:7 r:1 e2:2*.7 a1:4*.85 b1:2*.7 | c2:7 r:1 g2:2*.7 c2:4*.85 e2:2*.7 | f#2:6 r:1 a2:1*.6 b1:6 r:1 f#2:1*.6 |
    g2:7 r:1 d2:2*.7 g2:4*.85 g2:2*.6 | f#2:6 r:1 c2:1*.6 b1:6 r:1 d#2:1*.6 | e2:7 r:1 b2:2*.7 d2:4*.85 d2:2*.6 | c#2:7 r:1 g2:2*.7 c#2:4*.85 e2:2*.7 |
    c2:7 r:1 g2:2*.7 c2:4*.85 e2:2*.7 | c2:7 r:1 g2:2*.7 eb2:4*.85 c2:2*.7 | b1:6 r:1 f#2:1*.6 e2:6 r:1 g#2:1*.6 | a2:6 r:1 e2:1*.6 b1:6 r:1 d#2:1*.6`),
  lead: line(`
    r:4 d4:2*.75 e4:2*.8 g4:3*.9 a4:0.5*.7 b4:4.5*1.05 | a4:10*.95 g4:2*.75 e4:4*.8 | r:4 e4:2*.75 g4:2*.8 b4:3*.95 c5:5*1.05 | a4:6*.95 f#4:2*.75 d#4:6*.85 r:2 |
    r:4 d4:2*.75 e4:2*.8 g4:3*.9 d5:5*1.05 | b4:0.5*.7 c#5:7.5 b4:4*.85 a4:2*.75 f#4:2*.75 | g4:8*.9 e4:4*.75 g4:4*.8 | f#4:7*.85 r:1 a4:4*.85 c5:4*.9 |
    b4:6*.95 d5:2*.85 e5:0.5*.7 f#5:7.5*1.05 | e5:6 c5:2*.8 b4:4*.85 d#5:4*.9 | e5:8*1.05 d5:4*.85 b4:4*.8 | g4:8*.85 b4:4*.85 e5:4*.95 |
    d5:6 b4:2*.8 g4:7*.85 r:1 | d5:0.5*.7 eb5:5.5*1.05 d5:2*.85 c5:4*.9 a4:4*.8 | b4:6*.95 a4:2*.8 g#4:4*.9 d5:4*.95 | c5:6 b4:2*.8 a4:4*.85 f#4:4*.75`),
  counter: line(`
    r:16 | r:12 b5:2*.6 d6:2*.6 | r:16 | r:14 c6:1*.5 a5:1*.5 | r:16 | r:16 | r:12 d6:2*.6 b5:2*.55 | r:16 |
    r:16 | r:16 | r:12 f#5:2*.55 g5:2*.55 | r:16 | r:12 b5:2*.6 d6:2*.6 | r:16 | r:16 | r:14 d#6:1*.5 b5:1*.5`),
  inner: line(`
    r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 | r:16 |
    d4:8 b3:8 | c4:8 a3:8 | b3:8 g4:8 | e4:8 b3:8 | b3:8 e4:8 | eb4:8 a3:8 | d4:8 b3:4 g#3:4 | c4:8 d#4:4 f#4:4`, 0.7),
  lick: line(`
    f#5:1 d5:1*.9 b4:2*.85 r:12 | r:16 | e5:1 c5:1*.9 b4:2*.85 r:12 | r:16 | f#5:1 d5:1*.9 b4:2*.85 r:12 | r:16 | r:12 d5:2 b4:2*.9 | r:16 |
    r:16 | r:16 | r:12 f#4:2 g4:2 | r:16 | r:12 b4:2 d5:2 | r:16 | r:16 | r:12 d#5:2 b4:2*.9`, 0.42),
};

export const SCORES: Record<SongName, Score> = { williamsburg, bridge, downtown, park, uptown, neon, midnight, ...PARTS };

export const loopSamples = (s: Score): number => loopGrid((stepsOf(s) * 60 * SR) / s.bpm / 4);

// Tempos bend by about one percent so every loop lands on the shared grid (see LOOP_GRID).
for (const s of [...Object.values(SCORES), ...Object.values(OTHER)]) s.bpm = (stepsOf(s) * 60 * SR) / 4 / loopSamples(s);
