#!/bin/zsh
# The first seconds of a new game as a contact sheet: tools/hero.sh <out> <from s> <step s> [seed]
cd "$(dirname "$0")/.."
out=${1:-tools/out/hero}; from=${2:-3.6}; step=${3:-0.16}; seed=${4:-11}
rm -f $out-f*.png(N)
node tools/shot.ts $out-f "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless', { seed: $seed }); g.advance(0.16);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; };
  g.advance($from, 60, drive);
  for (let i = 0; i < 16; i++) { await shot(String(i).padStart(2, '0')); g.advance($step, 60, drive); }
" --w=960 --h=540 2>&1 | grep -v "vite\|saved\|icon"
ffmpeg -v error -y -framerate 10 -pattern_type glob -i "$out-f*.png" -vf "scale=720:405:flags=area,tile=4x4:padding=4" -frames:v 1 $out.png
rm -f $out-f*.png(N)
