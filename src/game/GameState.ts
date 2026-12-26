export type Phase = 'title' | 'ride' | 'pause' | 'over';

/** Where the player is in the game. Menus stack on top of whatever this says. */
export class GameState {
  now: Phase = 'title';
  /** Seconds in the present state. */
  time = 0;

  to(next: Phase): void {
    this.now = next;
    this.time = 0;
  }
}
