import { GAME } from '../src/game/GameConfig.ts';
import { curveDifficulty } from '../src/game/Difficulty.ts';
import { BicyclePhysics, type RideInput, type RideListener } from '../src/physics/BicyclePhysics.ts';
import { PHYSICS_DT } from '../src/physics/PhysicsConfig.ts';
import { Curve, Span, type RideWorld } from '../src/physics/TerrainPhysics.ts';
import { Autopilot } from '../src/player/Autopilot.ts';
import { RoadBuilder } from '../src/world/RoadBuilder.ts';
import { TerrainGenerator, type CourseOptions } from '../src/world/TerrainGenerator.ts';
import { Track } from '../src/world/Track.ts';

export const NONE: RideInput = { dive: false, lean: 0, boost: false };
export const DIVE: RideInput = { dive: true, lean: 0, boost: false };

export const build = (lay: (r: RoadBuilder) => void): RideWorld => {
  const ground = new Curve();
  const road = new RoadBuilder(ground, () => new Span());
  road.start(-50, 0).flat(50);
  lay(road);
  return { ground, platforms: [], loops: [] };
};

export const flatWorld = (length = 2000): RideWorld => build((r) => r.flat(length));

export const course = (seed: number, extra: Partial<CourseOptions> = {}): { track: Track; gen: TerrainGenerator } => {
  const track = new Track();
  const gen = new TerrainGenerator(track, { seed, startStage: 0, intro: true, difficulty: curveDifficulty, ...extra });
  gen.update(0, true);
  return { track, gen };
};

export interface RideReport {
  bike: BicyclePhysics;
  falls: number;
  perfect: number;
  time: number;
  lowest: number;
  gen: TerrainGenerator;
  track: Track;
}

/** Rides `metres` of a generated course, picking Sammy up after every fall. */
export const rideCourse = (seed: number, metres: number, thumb: 'never' | 'good', extra: Partial<CourseOptions> = {}, listener: RideListener = {}): RideReport => {
  const { track, gen } = course(seed, extra);
  const bike = new BicyclePhysics();
  const pilot = new Autopilot();
  const report: RideReport = { bike, falls: 0, perfect: 0, time: 0, lowest: Infinity, gen, track };
  bike.listener = {
    ...listener,
    onCrash: (b, c) => {
      report.falls++;
      listener.onCrash?.(b, c);
    },
    onLand: (b, l) => {
      if (l.quality === 'perfect') report.perfect++;
      listener.onLand?.(b, l);
    },
  };
  bike.spawn(track, 0);
  for (let i = 0; bike.cx < metres && i < metres * 60; i++) {
    bike.step(thumb === 'good' ? pilot.decide(bike, track, PHYSICS_DT) : NONE, track);
    report.time += PHYSICS_DT;
    if (bike.mode === 'crash' && bike.crashTime > GAME.crashSeconds) {
      bike.spawn(track, track.safeSpot(bike.cx + 1), GAME.remountSpeed);
      bike.safeTime = GAME.safeSeconds;
    }
    if (i % 2 === 0) gen.update(bike.cx);
    if (i % 240 === 0) track.dropBefore(bike.cx - GAME.keepBehind);
  }
  return report;
};
