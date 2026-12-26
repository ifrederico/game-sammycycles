#!/bin/zsh
# A film strip around Sammy: tools/strip.sh <out> <stage> <seed> <start s> [frames] [step s] [mode]
cd "$(dirname "$0")/.."
out=${1:-tools/out/strip}; stage=${2:-0}; seed=${3:-4242}; at=${4:-6}; n=${5:-24}; step=${6:-0.1}
rm -f $out-f*.png(N)
node tools/shot.ts $out-f "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.stack.length = 0; g.input.menus = false; g.state.to('ride');
  g.begin({ mode: 'endless', seed: $seed, stage: $stage, stay: false, intro: $stage === 0, auto: false, best: 0 });
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; g.input.ride.lean = d.lean; g.input.ride.boost = false; };
  g.advance($at, 60, drive);
  for (let i = 0; i < $n; i++) { await shot(String(i).padStart(2, '0')); g.advance($step, 60, drive); }
" --w=960 --h=540 2>&1 | grep -v "vite\|saved\|icon"
ffmpeg -v error -y -framerate 10 -pattern_type glob -i "$out-f*.png" -vf "${7:-crop=480:360:80:120,tile=6x4:padding=4}" -frames:v 1 $out.png
rm -f $out-f*.png
