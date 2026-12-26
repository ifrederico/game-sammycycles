import { TINY, textWidth } from '../art/Font.ts';
import { inUnits, type Goal } from '../systems/Progression.ts';

/** What to do for a goal, in small print of at most `room` pixels. Flips and rides on one wheel also say with what: hardly anybody finds the arrow keys alone. */
export const howTo = (g: Goal, touch: boolean, room = Infinity, mph = false): string => {
  if (!g.lean) return inUnits(g.how, mph);
  const short = g.how.replace(' IN TOTAL', '');
  const lines: string[] = [];
  if (touch) {
    const brief = `${g.how.replace(/^(HOLD A|RIDE THE) /, '')}: ${g.lean === 'back' ? 'LEFT WHEEL BUTTON' : g.lean === 'front' ? 'RIGHT WHEEL BUTTON' : 'WHEEL BUTTONS'}`;
    lines.push(brief, brief.replace(' IN TOTAL', '').replace('WHEEL BUTTON', 'BUTTON'));
  } else {
    const keys = g.lean === 'back' ? '← ON THE ROAD' : g.lean === 'front' ? '→ ON THE ROAD' : '← OR → IN THE AIR';
    lines.push(`${g.how}: ${keys}`, `${short}: ${keys}`);
  }
  // As much as there is room for.
  return [...lines, g.how].find((line) => textWidth(TINY, line) <= room) ?? short;
};

const WHEELS = 'ON THE ROAD: ← WHEELIE · → FRONT WHEEL';
const HOUSE = 'R START OVER · M SOUND · F FULL SCREEN';

/** The keys, for the pause screen. */
export const KEYS = {
  hills: ['SPACE DIVE · SHIFT BOOST', WHEELS, 'ONE WHEEL FILLS THE BOOST', 'IN THE AIR: ← → FLIPS', HOUSE],
  rideout: ['← → STEER · SPACE SWING', '↓ WHEELIE · ↑ BOOST', 'A WHEELIE FILLS THE BOOST', HOUSE],
} as const;
