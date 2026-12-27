import { describe, expect, it } from 'vitest';
import { PPM } from '../src/game/GameConfig.ts';
import { Session } from '../src/game/Session.ts';
import { createPose } from '../src/physics/BicyclePhysics.ts';
import { BIKE } from '../src/physics/PhysicsConfig.ts';
import { SammyAnimator } from '../src/player/Animation.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { SammyArt } from '../src/player/SammyArt.ts';
import { stand } from '../src/player/Stand.ts';
import type { Renderer } from '../src/rendering/Renderer.ts';
import { drawShadow } from '../src/world/Shadow.ts';

interface Piece { x: number; y: number; w: number; h: number }

/** The shadow alone, in pixels of the world with y upwards. */
const shadowOf = (s: Session, pose: ReturnType<typeof createPose>): Piece[] => {
  const pieces: Piece[] = [];
  const batch = { ink: () => batch, pen: () => batch, rect: (x: number, y: number, w: number, h: number) => (pieces.push({ x, y: -y, w, h }), batch) };
  drawShadow({ batch, layers: { street: { X: (x: number) => x, Y: (y: number) => -y } } } as unknown as Renderer, s, pose, 0);
  return pieces;
};

/** Half a minute on the hills, one picture after the other. */
const ride = (stage: number, see: (s: Session, sammy: SammyAnimator, pose: ReturnType<typeof createPose>) => void): void => {
  const s = new Session();
  const pilot = new Autopilot();
  const sammy = new SammyAnimator();
  const pose = createPose();
  s.start({ mode: 'endless', seed: 5, stage, stay: true, intro: false, auto: false, best: 0 });
  for (let i = 0; i < 1800; i++) {
    for (let k = 0; k < 2; k++) {
      s.input.dive = pilot.decide(s.bike, s.track, 1 / 120).dive;
      s.helmets = 3;
      s.step();
    }
    s.bike.pose(1, pose);
    stand(pose, s);
    sammy.update(s.bike, pose, 1 / 60, s.surfaceY(pose.cx, pose.cy), s.danger);
    see(s, sammy, pose);
  }
};

describe('the wheels and the road', () => {
  it('touch, both of them, on every slope and every bend', () => {
    const art = new SammyArt();
    for (let stage = 0; stage < 10; stage++) {
      let seen = 0;
      let above = 0;
      // Pictures in a row with a tyre two rows in the road.
      let [deep, last] = [0, -2];
      // Pressed down over the sharpest crests at 130 km/h, a wheel may hang in the air for a single picture.
      let hangs = 0;
      ride(stage, ({ bike, track }, sammy, pose) => {
        if (bike.mode !== 'ground' || bike.groundTime < 0.12 || bike.platform || bike.tip !== 0 || sammy.pose.hop > 0) return;
        if (track.platforms.some((p) => p.x0 < bike.cx + 3 && p.x1 > bike.cx - 3) || track.ground.isGap(bike.cx - 2) || track.ground.isGap(bike.cx + 2)) return;
        art.draw(sammy.pose);
        seen++;
        for (const way of [-1, 1]) {
          const hub = Math.round(art.cx + (way * BIKE.axleX * Math.cos(sammy.pose.angle) + (BIKE.comHeight - BIKE.axleY) * Math.sin(sammy.pose.angle)) * PPM);
          let light = Infinity;
          for (let x = hub - 5; x <= hub + 5; x++) {
            let y = 127;
            while (y > 0 && art.bmp.get(x, y) < 0) y--;
            // In whole rows, as both are drawn.
            light = Math.min(light, Math.floor(pose.cy * PPM + art.cy + 0.3) - (y + 1) - Math.round(track.ground.y(pose.cx + (x + 0.5 - art.cx) / PPM) * PPM));
          }
          if (light > 1 && bike.diving && bike.speed > 35 && hangs++ === 0) continue;
          // The road, the wheel and his place are rounded one by one. Once in a while all three go the same way, and the next picture has forgotten it.
          expect([-2, -1, 0, 1], `${stage}: ${bike.cx.toFixed(1)} m`).toContain(light);
          if (light === -2) {
            expect(seen - last, `${stage}: ${bike.cx.toFixed(1)} m`).not.toBe(1);
            last = seen;
            deep++;
          }
          if (light > 0) above++;
        }
      });
      // Rounding may open one row for a single picture, not more.
      expect(above / seen).toBeLessThan(0.02);
      expect(deep / seen).toBeLessThan(0.002);
      expect(seen).toBeGreaterThan(200);
    }
  });

  it('have the shadow along the slope under them, and off the road a smaller one the higher he is', () => {
    const wide: [number, number][] = [];
    ride(0, (s, _, pose) => {
      const { bike } = s;
      const pieces = shadowOf(s, pose);
      if (bike.platform || !pieces.length || s.track.platforms.some((p) => Math.abs(p.x0 - bike.cx) < 20)) return;
      for (const p of pieces) expect(Math.abs(p.y - 1 - s.track.ground.y((p.x + p.w / 2) / PPM) * PPM)).toBeLessThan(6);
      const w = pieces.reduce((sum, p) => sum + p.w, 0);
      if (bike.mode === 'ground') expect(w).toBeGreaterThan(30);
      else if (bike.mode === 'air') wide.push([s.heightAboveRoad(), w]);
    });
    wide.sort((a, b) => a[0] - b[0]);
    expect(wide.length).toBeGreaterThan(100);
    expect(wide[0]![1]).toBeGreaterThan(wide[wide.length - 1]![1] + 8);
  });
});
