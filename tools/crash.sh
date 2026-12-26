#!/bin/zsh
# A fall, frame by frame: tools/crash.sh <out> <stage> <cause>
cd "$(dirname "$0")/.."
out=${1:-tools/out/crash}; stage=${2:-0}; cause=${3:-impact}; act=${4:-"g.session.bike.crash('$cause')"}; pre=${5:-7}; step=${6:-0.12}
rm -f $out-f*.png(N)
node tools/shot.ts $out-f "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless', { seed: 11, stage: $stage }); g.advance(0.16);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; };
  g.advance($pre, 60, drive);
  $act;
  for (let i = 0; i < 24; i++) { await shot(String(i).padStart(2, '0')); g.advance($step, 60, drive); }
" --w=960 --h=540 2>&1 | grep -v "vite\|saved\|icon"
ffmpeg -v error -y -framerate 10 -pattern_type glob -i "$out-f*.png" -vf "crop=440:330:110:150,tile=6x4:padding=4" -frames:v 1 $out.png
rm -f $out-f*.png(N)
