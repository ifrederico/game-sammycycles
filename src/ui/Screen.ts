import type { ModeId, RideSetup } from '../game/GameModes.ts';
import type { Session } from '../game/Session.ts';
import type { EncoreDesk } from '../replay/EncoreUi.ts';
import type { RideOut } from '../rideout/RideOut.ts';
import type { Press } from '../systems/Input.ts';
import type { Progression } from '../systems/Progression.ts';
import type { LookIds, Storage } from '../systems/Storage.ts';
import type { Ui } from './Ui.ts';

export type ScreenId = 'title' | 'settings' | 'locker' | 'album' | 'pause' | 'over' | 'river';

/** What is being looked at in the locker: what he wears, how the city is shown and what falls from its sky. */
export interface Trying extends LookIds {
  mode: string;
  weather: string;
}

/** What menus may ask the game to do. */
export interface Shell {
  readonly ui: Ui;
  readonly store: Storage;
  readonly progress: Progression;
  readonly session: Session;
  readonly encore: EncoreDesk;
  /** Where he is in the window, in interface pixels. */
  readonly anchor: { readonly x: number; readonly y: number };
  /** The finger on the glass is still tapping as it did in the ride, and has read nothing. */
  readonly pumping: boolean;
  /** From where to where he reaches in a ride-out, with what he holds. */
  readonly span: { readonly top: number; readonly bottom: number };
  /** The ride-out that is on, or whose results are up. */
  readonly tour: RideOut | null;
  /** Off to the red light. */
  rideOut(): void;
  /** The result of a ride-out leaves this share of the picture free, above it or to its left. */
  moor(free: number): void;
  play(mode: ModeId, more?: Partial<RideSetup>): void;
  again(): void;
  resume(): void;
  quit(): void;
  go(screen: ScreenId): void;
  back(): void;
  /** Settings changed: volumes, effects. */
  settingsChanged(): void;
  /** Sammy and his city dress in what is saved, or try on something else. */
  lookChanged(trying?: Trying): void;
  /** Reduced effects, because somebody chose them or because the device asks for them. */
  calm(): boolean;
  /** Forgets records, postcards and the locker. */
  erase(): void;
  toggleMute(): void;
  toggleFullscreen(): void;
  sound(name: string): void;
  announce(text: string): void;
}

export interface Screen {
  /** How far down the window its plate reaches, in interface pixels. */
  readonly reach?: number;
  /** Called when the screen is shown. */
  open?(): void;
  /** Called instead when it was there all the time, and what lay on top of it has been closed. */
  again?(): void;
  draw(ui: Ui, dt: number): void;
  press(p: Press): void;
  /** Returns true when the touch was used. */
  tap(id: string | null, fx: number): boolean;
  drag?(id: string | null, fx: number): void;
  /** A finger comes down. True when it takes hold of something. */
  grab?(id: string | null, fx: number): boolean;
  /** Pushes a list, in interface pixels. */
  scrollBy?(dy: number): void;
  flick?(dir: -1 | 1): void;
}
