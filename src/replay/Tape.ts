import type { Session } from '../game/Session.ts';
import type { RideSetup } from '../game/GameModes.ts';
import type { RideInput } from '../physics/BicyclePhysics.ts';
import { Highlights } from './Highlights.ts';

/**
 * A whole ride in a few hundred letters. The simulation runs in fixed steps on a course grown from a seed,
 * so the setup and what the thumb did in every step are all there is to know.
 */
export interface Tape {
  setup: RideSetup;
  /** Physics steps until the ride was decided, or was filed. */
  steps: number;
  /** What the thumb did, as run lengths: a letter for the state, then the number of steps in base 36. */
  runs: string;
}

const LEANS = [0, -1, 1];
const A = 65;
/** Letters from here on carry a lean of their own, from a stick held halfway. */
const LOOSE = 4 * LEANS.length;

const letter = (dive: boolean, boost: boolean, lean: number): string => {
  const i = LEANS.indexOf(lean);
  const held = (dive ? 1 : 0) + (boost ? 2 : 0);
  return i < 0 ? `${String.fromCharCode(A + LOOSE + held)}${lean}_` : String.fromCharCode(A + i * 4 + held);
};

/** Writes down the ride a session is on. */
export class Recorder {
  readonly highlights = new Highlights();
  readonly setup: RideSetup;
  steps = 0;
  private runs = '';
  private dive = false;
  private boost = false;
  private lean = 0;
  private run = 0;

  constructor(setup: RideSetup) {
    this.setup = { ...setup };
  }

  take(s: Session, input: RideInput): void {
    // Once the ride is decided Sammy rides on by himself, the same way every time.
    if (s.phase !== 'riding' && s.phase !== 'down') return;
    this.highlights.watch(s, this.steps);
    this.steps++;
    if (input.dive === this.dive && input.boost === this.boost && input.lean === this.lean) {
      this.run++;
      return;
    }
    this.flush();
    this.dive = input.dive;
    this.boost = input.boost;
    this.lean = input.lean;
    this.run = 1;
  }

  private flush(): void {
    if (this.run) this.runs += letter(this.dive, this.boost, this.lean) + this.run.toString(36);
    this.run = 0;
  }

  /** The ride so far. Recording may go on afterwards. */
  tape(): Tape {
    const tail = this.run ? letter(this.dive, this.boost, this.lean) + this.run.toString(36) : '';
    return { setup: this.setup, steps: this.steps, runs: this.runs + tail };
  }
}

/** Reads a recording back, one step at a time, into the input of a session. */
export class Player {
  readonly tape: Tape;
  step = 0;
  private readonly runs: readonly { dive: boolean; boost: boolean; lean: number; n: number }[];
  private at = 0;
  private left = 0;

  constructor(tape: Tape) {
    this.tape = tape;
    this.runs = readRuns(tape.runs) ?? [];
    this.left = this.runs[0]?.n ?? 0;
  }

  get done(): boolean {
    return this.step >= this.tape.steps;
  }

  /** Rides one step of the recording. After its end the session rolls on without a thumb. */
  ride(s: Session): void {
    const { input } = s;
    while (this.left <= 0 && this.at < this.runs.length - 1) this.left = this.runs[++this.at]!.n;
    const run = this.left > 0 ? this.runs[this.at] : undefined;
    input.dive = run?.dive ?? false;
    input.boost = run?.boost ?? false;
    input.lean = run?.lean ?? 0;
    this.left--;
    this.step++;
    s.step();
  }
}

/** Null if it is not a recording. */
export const readRuns = (text: string): { dive: boolean; boost: boolean; lean: number; n: number }[] | null => {
  const out: { dive: boolean; boost: boolean; lean: number; n: number }[] = [];
  let end = 0;
  for (const m of text.matchAll(/([A-L]|[M-P](-?[0-9.]+(?:e-?[0-9]+)?)_)([0-9a-z]+)/g)) {
    if (m.index !== end) return null;
    end += m[0].length;
    const code = m[1]!.charCodeAt(0) - A;
    out.push({ dive: (code & 1) > 0, boost: (code & 2) > 0, lean: m[2] === undefined ? LEANS[code >> 2]! : Number(m[2]), n: parseInt(m[3]!, 36) });
  }
  return end === text.length ? out : null;
};
