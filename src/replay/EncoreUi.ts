import { BIG, textWidth } from '../art/Font.ts';
import { C } from '../art/Palette.ts';
import type { Session } from '../game/Session.ts';
import { INK, grouped, type Ui } from '../ui/Ui.ts';
import { clamp01 } from '../utils/Math.ts';
import { STAGES } from '../world/Stages.ts';

/** What the results screen may ask of the replay. */
export interface EncoreDesk {
  /** The best moment is playing. */
  readonly ready: boolean;
  watching: boolean;
  /** Stores the picture at the top of the jump. */
  picture(): void;
}

const CHIPS = [['watch', 'WATCH', 'WATCH'], ['picture', 'SAVE PICTURE', 'SAVE']] as const;

/** Two small buttons under the replay. `row` is the one the arrow keys stand on, counted from 0. */
export const encoreChips = (ui: Ui, row: number, age: number): void => {
  const { l, r, b } = ui.inset;
  // A small window leaves little room beside the results.
  const short = !ui.portrait && ui.w - Math.min(236, ui.w * 0.62) - l - r < 210;
  const widths = CHIPS.map(([, long, brief]) => textWidth(BIG, short ? brief : long) + 14);
  const all = widths[0]! + widths[1]! + 5;
  // The corner of the page around the game stays empty.
  let x = ui.portrait ? Math.round(Math.min((ui.w + l - r - all) / 2, ui.w - r - ui.corner - all - 3)) : l + 10;
  const y = Math.round(ui.h - b - 25 + 34 * (1 - clamp01(age / 0.25)));
  CHIPS.forEach(([id, long, brief], i) => {
    const w = widths[i]!;
    const on = ui.hot(id, x - 2, y - 5, w + 4, 27) || row === i;
    ui.rect(x - 1, y - 1, w + 2, 19, INK, 0.8);
    ui.rect(x, y, w, 17, !on ? 0x26335c : ui.mono ? 0xffffff : 0x536785, 0.94);
    ui.rect(x, y, w, 1, 0xffffff, 0.35);
    ui.type(short ? brief : long, x + w / 2, y + 5, on && ui.mono ? INK : C.paper, 1);
    x += w + 5;
  });
};

/** All there is on the screen while the moment is watched. */
export const encoreHint = (ui: Ui, age: number): void => {
  if (age < 2.6) ui.small(ui.touch ? 'TOUCH TO GO BACK' : 'ANY KEY TO GO BACK', ui.w / 2, ui.h - ui.inset.b - 18, C.cream, 1, 1, clamp01((2.6 - age) * 3));
};

/** The caption on a saved picture: where, how far, when. */
export const caption = (ui: Ui, s: Session, stage: number, date: Date): void => {
  const day = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
  const y = ui.h - 27;
  ui.say(STAGES[stage]!.name, 12, y, C.paper);
  ui.small(`${grouped(s.distance)} M · ${day}`, 12, y + 12, C.cream);
  ui.small('SAMMY CYCLES', ui.w - 12, y + 12, C.cream, 2);
};

/** Hands a picture to the share sheet, or to the downloads where there is none. Nothing is sent anywhere by the game. */
export const handOver = (canvas: HTMLCanvasElement, name: string, done: (ok: boolean) => void): void => {
  canvas.toBlob((blob) => {
    if (!blob) return done(false);
    const save = (): void => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      done(true);
    };
    const files = [new File([blob], name, { type: 'image/png' })];
    if (!navigator.canShare?.({ files })) return save();
    navigator.share({ files }).then(() => done(true), (e: unknown) => {
      // Closing the sheet is an answer, too. Anything else means that it cannot be had here.
      if (!(e instanceof DOMException && e.name === 'AbortError')) save();
    });
  }, 'image/png');
};
