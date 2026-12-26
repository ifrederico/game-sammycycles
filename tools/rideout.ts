/**
 * Rides many ride-outs without a browser and says how they went.
 *   node tools/rideout.ts [rides per thumb] [--evenings=1,3,6] [--skills=perfect,good] [--log=<seed>]
 */
import { SKILLS, rideOut, type Log } from '../tests/rideout-rides.ts';

const rides = Number(process.argv[2] ?? 12) || 12;
const option = (name: string): string | undefined => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const evenings = (option('evenings') ?? '1').split(',').map(Number);
const skills = (option('skills') ?? Object.keys(SKILLS).join()).split(',');
const mean = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0) / Math.max(1, list.length);

const log = option('log');
if (log) {
  rideOut(SKILLS[skills[0]!] ?? null, Number(log), evenings[0]!, () => {}, (h, { t, sammy, place }) => {
    if (h.kind === 'swing' || h.kind === 'door' || h.kind === 'horn') return;
    console.log(`${t.toFixed(1).padStart(6)} s ${sammy.z.toFixed(0).padStart(5)} m  ${String(place).padStart(2)}.  ${sammy.v.toFixed(1)} m/s  ${JSON.stringify(h)}`);
  });
}

for (const n of evenings) {
  for (const name of log ? [] : skills) {
    const all = Array.from({ length: rides }, (_, i) => rideOut(SKILLS[name]!, n * 1000 + i + 1, n));
    const of = (f: (r: Log) => number): number => mean(all.map(f));
    const all12 = Array.from({ length: 12 }, (_, p) => all.filter((r) => r.ride.place === p + 1).length);
    const minutes = of((r) => r.ride.tally.seconds) / 60;
    console.log(`evening ${n} ${name.padEnd(8)} makes it ${Math.round(100 * of((r) => (r.ride.made ? 1 : 0)))}% (first ${all[0]!.ride.evening.needs}) | place ${of((r) => r.ride.place).toFixed(1)} [${all12.join(' ')}] | ${(minutes * 60).toFixed(1)} s`);
    console.log(`         place every 300 m ${[0, 1, 2, 3, 4, 5, 6].map((i) => of((r) => r.places[i] ?? r.ride.place).toFixed(1)).join(' ')} | nearest on the line ${of((r) => r.close).toFixed(1)} m`);
    console.log(`         riders within 15 m ${of((r) => r.company).toFixed(1)}, longest alone ${of((r) => r.alone).toFixed(1)} s (most ${Math.max(...all.map((r) => r.alone)).toFixed(1)}) | in the picture ${of((r) => r.seen).toFixed(1)}, longest with nobody ${of((r) => r.unseen).toFixed(1)} s (most ${Math.max(...all.map((r) => r.unseen)).toFixed(1)}), nobody while he leads ${Math.round(100 * of((r) => r.leads))}% | at 5 s ${of((r) => Math.floor(r.start)).toFixed(1)} within 12 m, first swing at ${of((r) => r.first).toFixed(1)} s | overtakes ${of((r) => r.ride.tally.passed / minutes).toFixed(1)} a minute, is overtaken ${of((r) => r.lost / minutes).toFixed(1)}`);
    console.log(`         an event every ${of((r) => mean(r.gaps)).toFixed(1)} s, longest wait ${of((r) => Math.max(...r.gaps)).toFixed(1)} s, waits over 5 s ${of((r) => r.gaps.filter((g) => g > 5).length).toFixed(1)} | something to react to every ${of((r) => mean(r.asks)).toFixed(1)} s, longest wait ${of((r) => Math.max(...r.asks)).toFixed(1)} s`);
    console.log(`         blows taken ${of((r) => r.blows.length).toFixed(1)} given ${of((r) => r.ride.tally.hits).toFixed(1)}, knocked off ${of((r) => r.ride.tally.knocked).toFixed(1)}, steals ${of((r) => r.ride.tally.steals).toFixed(1)}, different weapons ${of((r) => r.held.size).toFixed(1)} | falls: car ${of((r) => r.falls.car).toFixed(1)} hand ${of((r) => r.falls.hand).toFixed(1)} over ${of((r) => r.falls.over).toFixed(1)} | blocks ${of((r) => r.ride.tally.blocks).toFixed(1)}, on one wheel ${of((r) => r.ride.tally.wheel).toFixed(0)} m, longest jump ${of((r) => r.ride.tally.longestJump).toFixed(0)} m`);
  }
}
