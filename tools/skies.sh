#!/bin/zsh
# Weather over a few neighbourhoods: tools/skies.sh <prefix>
cd "$(dirname "$0")/.."
i=0
for pair in 0:fog 4:snow 5:snow 6:wind 7:snow 8:rain; do
stage=${pair%%:*}; kind=${pair##*:}
node tools/shot.ts $1$stage-$kind "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless', { seed: 11, stage: $stage }); g.advance(0.16);
  g.weather.reset(11, '$kind', $stage);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; };
  g.advance(12, 60, drive); await shot('');
" --w=1440 --h=810 2>&1 | grep -v "vite\|saved\|icon" &
done
wait
