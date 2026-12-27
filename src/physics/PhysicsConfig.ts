/**
 * Every number that shapes how the bike rides lives here.
 *
 * Units are metres, seconds and radians unless the name says otherwise. The values are live: the
 * development tuning panel (press T while running `npm run dev`) edits this object in place, and the
 * simulation in `tools/sim.ts` reads the same object, so a change can be felt and measured.
 */
export interface PhysicsParams {
  gravity: number;
  diveGravity: number;
  rollGravity: number;
  diveSlopeGain: number;
  pushGain: number;
  pushSeconds: number;
  climbGrace: number;
  climbPress: number;
  coastGain: number;
  climbStrain: number;
  climbJolt: number;
  startSpeed: number;
  rollSpeed: number;
  minSpeed: number;
  climbSpeed: number;
  cruiseSpeed: number;
  highSpeed: number;
  dangerFrom: number;
  dangerFull: number;
  pedalAccel: number;
  climbAccel: number;
  spurtSpeed: number;
  spurtAccel: number;
  boostAccel: number;
  boostDrain: number;
  boostStart: number;
  rollingResistance: number;
  wind: number;
  perfectAngleDeg: number;
  perfectDiveDeg: number;
  perfectBonusMin: number;
  perfectBonusMax: number;
  perfectMinAirtime: number;
  perfectMinHeight: number;
  perfectMinSlopeDeg: number;
  goodAngleDeg: number;
  goodDiveDeg: number;
  landingKeep: number;
  softImpact: number;
  shakeImpact: number;
  crashImpact: number;
  hopSeconds: number;
  crashTiltDeg: number;
  roughTiltDeg: number;
  swingTiltDeg: number;
  hopMin: number;
  hopMax: number;
  hopLoadTime: number;
  hopMaxSlopeDeg: number;
  spinUp: number;
  spinCalm: number;
  spinTuck: number;
  turnAhead: number;
  alignStiffness: number;
  alignDamping: number;
  groundAlign: number;
  wheelieAngleDeg: number;
  noseAngleDeg: number;
  tipSlope: number;
  tipStiffness: number;
  tipDamping: number;
  tipFall: number;
  tipGrace: number;
  tipDrift: number;
  wheelDrag: number;
  wheelieOverDeg: number;
  noseOverDeg: number;
  wobbleSeconds: number;
  calmSeconds: number;
  warnSeconds: number;
  calmPerfect: number;
  terminalFall: number;
  bounceMax: number;
  crouchGrace: number;
  lipGrace: number;
}

export const PHYSICS_HZ = 120;
export const PHYSICS_DT = 1 / PHYSICS_HZ;

/** Rigid dimensions of the bike, in metres. The world is drawn at 12 pixels per metre. */
export const BIKE = {
  /** Half the distance between the two wheel contact points. */
  halfBase: 0.875,
  wheelRadius: 0.52,
  /** Height of the rider + bike centre of mass above the contact line. */
  comHeight: 1.15,
  /** Top of the helmet above the contact line. */
  headHeight: 2.75,
  /** The axles as they are drawn: a wheelie turns around the wheel one can see. */
  axleX: 1.208,
  axleY: 0.733,
  /** Room under a subway ceiling: Sammy is drawn taller than he crashes. */
  tunnelHeight: 3.7,
} as const;

export const PHYSICS_DEFAULTS: Readonly<PhysicsParams> = {
  gravity: 27.5,
  diveGravity: 5.5,
  rollGravity: 9.8,
  diveSlopeGain: 3.7,
  pushGain: 0.06,
  pushSeconds: 0.05,
  climbGrace: 0.17,
  climbPress: 0.11,
  coastGain: 0.6,
  climbStrain: 7,
  climbJolt: 0.32,
  startSpeed: 7,
  rollSpeed: 14,
  minSpeed: 5.5,
  climbSpeed: 5.5,
  cruiseSpeed: 9,
  highSpeed: 20,
  dangerFrom: 38,
  dangerFull: 54,
  pedalAccel: 5,
  climbAccel: 20,
  spurtSpeed: 20,
  spurtAccel: 24,
  boostAccel: 10,
  boostDrain: 0.55,
  boostStart: 0.06,
  rollingResistance: 0.035,
  wind: 0.0031,
  perfectAngleDeg: 12,
  perfectDiveDeg: 15,
  perfectBonusMin: 0.03,
  perfectBonusMax: 0.06,
  perfectMinAirtime: 0.3,
  // Over the top of a hill anybody rolls smoothly down the other side. That is no jump.
  perfectMinHeight: 0.9,
  perfectMinSlopeDeg: 4,
  goodAngleDeg: 30,
  goodDiveDeg: 8,
  landingKeep: 0.75,
  softImpact: 8,
  shakeImpact: 9.7,
  crashImpact: 23.8,
  hopSeconds: 0.9,
  crashTiltDeg: 78,
  roughTiltDeg: 43,
  swingTiltDeg: 80,
  hopMin: 4.6,
  hopMax: 9.4,
  hopLoadTime: 0.2,
  hopMaxSlopeDeg: 9,
  spinUp: 10,
  spinCalm: 8.4,
  spinTuck: 10.6,
  turnAhead: 0.25,
  alignStiffness: 46,
  alignDamping: 9.5,
  groundAlign: 26,
  wheelieAngleDeg: 42,
  noseAngleDeg: 31,
  tipSlope: 0.4,
  tipStiffness: 95,
  tipDamping: 13,
  tipFall: 24,
  tipGrace: 0.7,
  tipDrift: 18,
  wheelDrag: 1.5,
  wheelieOverDeg: 76,
  noseOverDeg: 64,
  wobbleSeconds: 1,
  calmSeconds: 28,
  warnSeconds: 0.6,
  calmPerfect: 0.5,
  terminalFall: 36,
  bounceMax: 13,
  crouchGrace: 0.1,
  lipGrace: 0.12,
};

/** The live values. Mutated only by the tuning panel and tests. */
export const PHYSICS: PhysicsParams = { ...PHYSICS_DEFAULTS };

export const resetPhysics = (): void => {
  Object.assign(PHYSICS, PHYSICS_DEFAULTS);
};

export interface ParamInfo {
  group: string;
  label: string;
  min: number;
  max: number;
  step: number;
  help: string;
}

/** Documentation and slider ranges, shared by the tuning panel and the README table. */
export const PHYSICS_INFO: Record<keyof PhysicsParams, ParamInfo> = {
  gravity: { group: 'Gravity', label: 'Gravity', min: 10, max: 60, step: 0.5, help: 'm/s². In the air. Far more than the real one, or he would fly like a bird at this speed.' },
  diveGravity: { group: 'Gravity', label: 'Dive gravity ×', min: 1, max: 6, step: 0.05, help: 'Gravity multiplier in the air while the button is held. It sets him down at once, and holds the wheels on the road over every bump. The landing is no harder for it.' },
  rollGravity: { group: 'Gravity', label: 'Gravity on wheels', min: 4, max: 30, step: 0.1, help: 'm/s². What a metre up or down takes and gives, on wheels and in the air: the real one. The stronger one above only says how soon he is down again.' },
  diveSlopeGain: { group: 'Gravity', label: 'Dive slope gain ×', min: 1, max: 8, step: 0.05, help: 'How many times harder a held button pulls down a hill when the wheels are down. This is where speed comes from.' },
  pushGain: { group: 'Speed', label: 'Push off the bottom', min: 0, max: 0.15, step: 0.005, help: 'Share of his speed that he gains by letting go exactly at the bottom of a valley.' },
  pushSeconds: { group: 'Speed', label: 'Exact to', min: 0.01, max: 0.2, step: 0.005, help: 'Seconds before and after the bottom at which nothing would be left of that push. Below half of it there is none at all, and whoever is not exact loses nothing.' },
  climbGrace: { group: 'Gravity', label: 'Late release', min: 0, max: 1, step: 0.01, help: 'Seconds into a climb in which a button that is still held costs no speed. After twice as long it costs everything it can.' },
  coastGain: { group: 'Gravity', label: 'Rolling downhill', min: 0, max: 1, step: 0.05, help: 'Share of a slope that he gets without holding the button: he sits up and lets it roll. Speed is there for whoever dives.' },
  climbPress: { group: 'Gravity', label: 'Held uphill', min: 0, max: 0.4, step: 0.005, help: 'Share of his speed that every metre of a climb takes from somebody who goes on holding: he presses the tyres flat into the hill.' },
  climbStrain: { group: 'Gravity', label: 'Strain of a held climb', min: 2, max: 40, step: 0.5, help: 'Metres. When he has pressed himself so far up into the hills his legs give in. Between them he recovers.' },
  climbJolt: { group: 'Gravity', label: 'Jolt of a held climb', min: 0.05, max: 1, step: 0.01, help: 'Seconds into a climb after which a button that is still held goes into his legs with everything. It begins at the bottom of the valley, so the later he lets go, the more it shakes him.' },
  startSpeed: { group: 'Speed', label: 'Start speed', min: 0, max: 20, step: 0.5, help: 'm/s at the start of the first rides, which begin on the hand-made opening.' },
  rollSpeed: { group: 'Speed', label: 'Rolling start', min: 0, max: 25, step: 0.5, help: 'm/s at the start of every ride after them: he comes rolling in, and the first jump is there at once.' },
  minSpeed: { group: 'Speed', label: 'Minimum speed', min: 1, max: 10, step: 0.25, help: 'm/s. Sammy never rides slower than this.' },
  climbSpeed: { group: 'Speed', label: 'Climb speed', min: 2, max: 12, step: 0.25, help: 'm/s Sammy can hold on a climb by standing on the pedals.' },
  cruiseSpeed: { group: 'Speed', label: 'Cruise speed', min: 5, max: 20, step: 0.5, help: 'm/s. Pedalling alone gets this fast on the flat.' },
  highSpeed: { group: 'Speed', label: 'High speed', min: 10, max: 30, step: 0.5, help: 'm/s where the camera, wind and music treat Sammy as going fast.' },
  dangerFrom: { group: 'Speed', label: 'Danger from', min: 15, max: 60, step: 0.5, help: 'm/s, as one sees them, from which on picture, sound and Sammy begin to say that this is too fast for a bicycle.' },
  dangerFull: { group: 'Speed', label: 'Full danger', min: 20, max: 80, step: 0.5, help: 'm/s at which they say it as loudly as they can.' },
  pedalAccel: { group: 'Power', label: 'Pedal power', min: 0, max: 15, step: 0.25, help: 'm/s² from a standstill, fading to zero at cruise speed.' },
  climbAccel: { group: 'Power', label: 'Climb power', min: 0, max: 25, step: 0.5, help: 'm/s² of extra push below climb speed.' },
  spurtSpeed: { group: 'Power', label: 'Speed after a fall', min: 5, max: 25, step: 0.5, help: 'm/s. After a fall he stands on the pedals and gets this fast, uphill as well, until the road goes down again.' },
  spurtAccel: { group: 'Power', label: 'Pedal power after a fall', min: 0, max: 40, step: 1, help: 'm/s² from a standstill, fading to zero at that speed.' },
  boostAccel: { group: 'Power', label: 'Boost power', min: 0, max: 40, step: 0.5, help: 'm/s² while boosting.' },
  boostDrain: { group: 'Power', label: 'Boost drain', min: 0.1, max: 2, step: 0.05, help: 'Share of the meter used per second.' },
  boostStart: { group: 'Power', label: 'Boost start', min: 0, max: 0.5, step: 0.01, help: 'How full the meter has to be before a boost lights up.' },
  rollingResistance: { group: 'Drag', label: 'Rolling resistance', min: 0, max: 0.1, step: 0.001, help: 'Coefficient times gravity.' },
  wind: { group: 'Drag', label: 'Wind', min: 0, max: 0.02, step: 0.0001, help: 'Times the speed squared: the same uphill, downhill and in flight. Nothing else says how fast he can get.' },
  perfectAngleDeg: { group: 'Landing', label: 'Perfect angle °', min: 2, max: 30, step: 0.5, help: 'Largest gap between flight path and slope that still counts as perfect.' },
  perfectDiveDeg: { group: 'Landing', label: 'Perfect dive allowance °', min: 0, max: 30, step: 0.5, help: 'Added to the perfect angle while the button is held: bent knees soak up the difference.' },
  perfectBonusMin: { group: 'Landing', label: 'Perfect bonus (min)', min: 0, max: 0.2, step: 0.005, help: 'Speed gained at the edge of the tolerance.' },
  perfectBonusMax: { group: 'Landing', label: 'Perfect bonus (max)', min: 0, max: 0.2, step: 0.005, help: 'Speed gained by an exact match.' },
  perfectMinAirtime: { group: 'Landing', label: 'Perfect min airtime', min: 0, max: 1, step: 0.02, help: 'Seconds in the air before a landing can be perfect.' },
  perfectMinHeight: { group: 'Landing', label: 'Perfect min height', min: 0, max: 3, step: 0.05, help: 'Metres of air there have to be under the wheels before a landing can be perfect.' },
  perfectMinSlopeDeg: { group: 'Landing', label: 'Perfect min slope °', min: 0, max: 20, step: 0.5, help: 'How far downhill the ground must point.' },
  goodAngleDeg: { group: 'Landing', label: 'Good angle °', min: 5, max: 45, step: 0.5, help: 'Landings inside this keep most of their speed.' },
  goodDiveDeg: { group: 'Landing', label: 'Good dive allowance °', min: 0, max: 30, step: 0.5, help: 'Added to the good angle on a downhill while the button is held.' },
  landingKeep: { group: 'Landing', label: 'Kept in a landing', min: 0, max: 1, step: 0.01, help: 'Share of the speed into the road that rolls on, whenever a landing is not perfect. The legs take the rest.' },
  softImpact: { group: 'Landing', label: 'Soft impact', min: 0, max: 20, step: 0.5, help: 'm/s straight into the ground that costs nothing at all: a little hop on a climb.' },
  shakeImpact: { group: 'Crash', label: 'Shaking from', min: 5, max: 40, step: 0.5, help: 'm/s straight into the ground that his legs can take. What is more than that shakes him.' },
  crashImpact: { group: 'Crash', label: 'Thrown at', min: 10, max: 60, step: 0.5, help: 'm/s straight into the ground that throw him at once.' },
  hopSeconds: { group: 'Crash', label: 'Whole weight after', min: 0.1, max: 2, step: 0.05, help: 'Seconds in the air after which he comes down with his whole weight. Half of that shakes him a third as much, and a hop next to nothing.' },
  crashTiltDeg: { group: 'Crash', label: 'Crash tilt °', min: 30, max: 150, step: 1, help: 'Bike angle away from the ground that ends in a crash.' },
  roughTiltDeg: { group: 'Landing', label: 'Rough after a flip', min: 5, max: 90, step: 1, help: 'Degrees between bicycle and road from which on a flip comes down roughly: he stays on, but it counts for nothing, and the chain is gone.' },
  swingTiltDeg: { group: 'Landing', label: 'Swing of a flip °', min: 0, max: 150, step: 1, help: 'Whoever touches the road while he is still turning at the pace of a flip comes down as if he were so much more askew, and at half of it a quarter of that. More than the crash tilt: nobody who holds on until the road comes stays on.' },
  hopMin: { group: 'Hop', label: 'Hop (tap)', min: 0, max: 12, step: 0.1, help: 'm/s off the ground from a quick tap.' },
  hopMax: { group: 'Hop', label: 'Hop (loaded)', min: 0, max: 15, step: 0.1, help: 'm/s off the ground from a full crouch.' },
  hopLoadTime: { group: 'Hop', label: 'Hop load time', min: 0.05, max: 1, step: 0.01, help: 'Seconds of crouch for a full hop.' },
  hopMaxSlopeDeg: { group: 'Hop', label: 'Hop max slope °', min: 0, max: 40, step: 1, help: 'Letting go on anything steeper, up or down, rolls instead of hopping: a ramp throws him high enough.' },
  spinUp: { group: 'Air', label: 'Into a flip', min: 2, max: 40, step: 1, help: 'Per second. How soon he turns at his pace: at 10 most of it is there after a tenth of a second.' },
  spinCalm: { group: 'Air', label: 'Pace of a flip', min: 2, max: 16, step: 0.2, help: 'rad/s. So quickly he turns as long as a wheel button is down in the air, back and front.' },
  spinTuck: { group: 'Air', label: 'Pace pulled in', min: 2, max: 16, step: 0.2, help: 'rad/s. So quickly he turns once he is as good as round, still holds on and has pulled himself in: that is how two turns fit into one jump.' },
  turnAhead: { group: 'Air', label: 'Sees a jump', min: 0, max: 0.5, step: 0.01, help: 'Seconds. If he is going to be half a metre off the road by then, it is a jump, and a wheel button turns him at once. Anything less belongs to the road.' },
  alignStiffness: { group: 'Air', label: 'Self-levelling', min: 0, max: 150, step: 1, help: 'How strongly the bike follows its flight path.' },
  alignDamping: { group: 'Air', label: 'Self-levelling damping', min: 0, max: 30, step: 0.5, help: 'Stops the bike rocking.' },
  groundAlign: { group: 'Air', label: 'Ground settle', min: 5, max: 80, step: 1, help: 'How fast the bike lies down onto a slope.' },
  wheelieAngleDeg: { group: 'One wheel', label: 'Wheelie angle °', min: 10, max: 60, step: 1, help: 'How far the front wheel comes up while leaning back on level road.' },
  noseAngleDeg: { group: 'One wheel', label: 'Front-wheel angle °', min: 10, max: 60, step: 1, help: 'How far the back wheel comes up while leaning forward on level road.' },
  tipSlope: { group: 'One wheel', label: 'Slope share', min: 0, max: 1, step: 0.05, help: 'Share of the slope taken off the angle: on a climb a wheelie needs less, on a descent more.' },
  tipStiffness: { group: 'One wheel', label: 'Pull', min: 20, max: 250, step: 5, help: 'How hard Sammy pulls the bike up onto one wheel.' },
  tipDamping: { group: 'One wheel', label: 'Balance', min: 0, max: 40, step: 0.5, help: 'How soon it stops swaying up there.' },
  tipFall: { group: 'One wheel', label: 'Drop', min: 5, max: 80, step: 1, help: 'rad/s² with which the raised wheel falls back onto the road.' },
  tipGrace: { group: 'One wheel', label: 'Steady time', min: 0, max: 10, step: 0.1, help: 'Seconds he stays up there without a thought. After that the bike slowly goes on over, until he lets go for a moment and catches it.' },
  tipDrift: { group: 'One wheel', label: 'Going over', min: 0, max: 60, step: 1, help: 'Degrees per second it goes on over after that.' },
  wheelDrag: { group: 'One wheel', label: 'Price', min: 0, max: 10, step: 0.1, help: 'm/s² of speed it costs to ride on one wheel.' },
  wheelieOverDeg: { group: 'One wheel', label: 'Too far back °', min: 45, max: 90, step: 1, help: 'A wheelie steeper than this ends on his bottom.' },
  noseOverDeg: { group: 'One wheel', label: 'Too far forward °', min: 40, max: 90, step: 1, help: 'Steeper than this on the front wheel, and he goes over the handlebars.' },
  wobbleSeconds: { group: 'Crash', label: 'Wobble time', min: 0, max: 5, step: 0.1, help: 'Seconds that one sees him wobble after a poor landing.' },
  calmSeconds: { group: 'Crash', label: 'Calm again after', min: 0.5, max: 60, step: 0.5, help: 'Seconds until somebody who was all but thrown is himself again.' },
  warnSeconds: { group: 'Crash', label: 'Warned for', min: 0, max: 3, step: 0.05, help: 'Seconds he has to have seen stars before the next hard landing throws him.' },
  calmPerfect: { group: 'Crash', label: 'Perfect one calms', min: 0, max: 1, step: 0.05, help: 'How much of the shaking a perfect landing takes away, of the 1 that throws him. That is after a flight of four meters; a hop takes nothing away.' },
  terminalFall: { group: 'Gravity', label: 'Terminal fall', min: 15, max: 80, step: 1, help: 'm/s. Fastest Sammy can drop, so that one can follow him down.' },
  bounceMax: { group: 'Air', label: 'Bounce limit', min: 9.5, max: 25, step: 0.5, help: 'm/s. Strongest push off a taxi or an awning.' },
  crouchGrace: { group: 'Landing', label: 'Crouch grace', min: 0, max: 0.3, step: 0.01, help: 'Seconds after letting go in which a landing still counts as crouched.' },
  lipGrace: { group: 'Hop', label: 'Lip grace', min: 0, max: 0.3, step: 0.01, help: 'Seconds after leaving a lip in which letting go still hops.' },
};
