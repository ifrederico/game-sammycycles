/**
 * How fast time passes. In New York a blow that Sammy deals or takes stops it for a few hundredths of a second, which reads as a hit. Nothing
 * ever slows it down, and on the hills nothing ever stops it: he lands every few seconds, and a ride that is held up each time never gets going.
 */
export class Tempo {
  private stopFor = 0;

  /** A new ride. */
  reset(): void {
    this.stopFor = 0;
  }

  stop(seconds: number): void {
    this.stopFor = seconds;
  }

  /** Seconds of the ride that pass in a second, from the next picture on. `dt` is the time since the last one. */
  next(dt: number): number {
    if (this.stopFor > 0) this.stopFor -= dt;
    return this.stopFor > 0 ? 0.04 : 1;
  }
}
