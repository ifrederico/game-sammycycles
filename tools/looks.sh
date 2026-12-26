#!/bin/zsh
# The five picture modes over a few neighbourhoods: tools/looks.sh <prefix>
cd "$(dirname "$0")/.."
for stage in ${=${2:-0 5 7}}; do
node tools/shot.ts $1$stage- "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless', { seed: 11, stage: $stage }); g.advance(0.16);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; };
  g.advance(11, 60, drive);
  for (const m of [1, 2, 3, 4]) { g.renderer.mode = m; g.world.neonNight = m === 2 ? 1 : 0; g.advance(0.05, 60, drive); await shot(String(m)); }
" --w=1440 --h=810 2>&1 | grep -v "vite\|saved\|icon" &
done
wait
