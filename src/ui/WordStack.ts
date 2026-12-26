import { BIG, textWidth } from '../art/Font.ts';
import type { Ui } from './Ui.ts';

/** Where what is said hangs, from the upper edge: right under the multiplier and its pips. On a phone held upright neither Sammy nor the road ever come up here. */
export const skyY = (ui: Ui): number => ui.inset.t + (ui.portrait ? 61 : 44);

/** The middle of something `width` wide up there. In a wide picture Sammy does come up so high, so it keeps clear of the column he flies in. */
export const skyX = (ui: Ui, width: number): number => (ui.portrait ? ui.w / 2 : Math.max(ui.w / 2, Math.min(ui.w - width / 2 - 6, ui.w * 0.3 + 44 + width / 2)));

/**
 * What is said about what Sammy just did: one thing at a time, and always in the same place, high up in the sky right under the multiplier.
 * There it is read from the corner of the eye. It does not travel with him, so nobody has to look for it, and neither he nor the road in
 * front of him is ever behind it.
 */
export class WordStack {
  private text = '';
  private rgb = 0;
  private big = false;
  /** Seconds it has been up, and how many it gets. */
  private t = 99;
  private life = 0;
  /** More important news replaces less important news. */
  private weight = 0;

  /** Something is being said. */
  get up(): boolean {
    return this.t < this.life;
  }

  reset(): void {
    this.t = 99;
  }

  shout(text: string, rgb: number, big: boolean, life: number, weight: number): void {
    if (this.up && weight < this.weight) return;
    Object.assign(this, { text, rgb, big, life, weight, t: 0 });
  }

  draw(ui: Ui, dt: number): void {
    this.t += dt;
    const { text, t } = this;
    if (!this.up || (this.life - t < 0.16 && Math.floor(t * 40) % 2)) return;
    const wide = textWidth(BIG, text);
    // Large letters take two thirds of the width at most. On a phone held sideways the road is not far below them.
    const scale = this.big && !(ui.touch && !ui.portrait) && wide * 3 <= ui.w ? 2 : 1;
    const x = Math.round(skyX(ui, wide * scale));
    const y = skyY(ui);
    const rgb = t < 0.07 ? 0xffffff : this.rgb;
    if (scale === 2 && !ui.still) ui.wave(text, x, y, rgb, 1.4, 2, 11);
    else ui.say(text, x, y, rgb, 1, scale);
  }
}
