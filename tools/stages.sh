#!/bin/zsh
# Screenshots of every neighbourhood, ridden by the bot: tools/stages.sh <prefix> [seconds] [extra shot args]
cd "$(dirname "$0")/.."
pre=${1:-tools/out/s}
sec=${2:-9}
shift 2 2>/dev/null
for batch in "0 1 2 3 4" "5 6 7 8 9"; do
  (node tools/shot.ts $pre "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  for (const s of '$batch'.split(' ').map(Number)) {
    g.stack.length = 0; g.input.menus = false; g.state.to('ride');
    g.begin({ mode: 'endless', seed: 4242 + s, stage: s, stay: false, intro: false, auto: false, best: 0 });
    const pilot = new Autopilot();
    const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; g.input.ride.lean = d.lean; g.input.ride.boost = false; };
    g.advance($sec, 60, drive); await shot(s + 'a');
    g.advance(6.3, 60, drive); await shot(s + 'b');
  }" "$@" 2>&1 | grep -v "vite\|node_modules\|icon") &
done
wait
