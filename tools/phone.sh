#!/bin/zsh
# Riding on a phone: tools/phone.sh <prefix> <w> <h>
cd "$(dirname "$0")/.."
node tools/shot.ts $1 "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless', { seed: 11 }); g.input.touch = true; g.advance(0.16);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; };
  g.advance(4.2, 60, drive); await shot('ride1');
  g.advance(1.2, 60, drive); await shot('ride2');
  g.advance(14, 60, drive); await shot('ride3');
" --w=$2 --h=$3 --dpr=3 --touch=1 2>&1 | grep -v "vite\|saved\|icon"
