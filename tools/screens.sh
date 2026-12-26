#!/bin/zsh
# Every menu once: tools/screens.sh <prefix> [shot args]
cd "$(dirname "$0")/.."
pre=${1:-tools/out/u}
shift 1 2>/dev/null
(node tools/shot.ts $pre "
  g.loop.manual = true;
  g.store.data.best.endless.distance = 3842;
  g.advance(2.5); await shot('title');
  g.press('right'); g.advance(0.4); await shot('title2');
  g.go('settings'); g.advance(0.5); await shot('settings'); g.back();
  g.go('locker'); g.advance(0.5); await shot('locker'); g.back();
  g.go('album'); g.advance(0.5); await shot('album'); g.back();
" "$@" 2>&1 | grep -v "vite\|node_modules\|icon") &
(node tools/shot.ts $pre "
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  g.play('endless'); g.advance(0.6);
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; g.input.ride.lean = d.lean; g.input.ride.boost = false; };
  g.advance(20, 60, drive); g.pause(); g.advance(0.5); await shot('pause');
  g.resume(); g.advance(1, 60, drive);
  for (let i = 0; i < 4 && g.state.now !== 'over'; i++) { g.session.bike.crash?.('impact'); g.advance(3.2, 60, drive); if (i === 0) await shot('down'); }
  g.advance(1.2); await shot('over');
  return { state: g.state.now, phase: g.session.phase, helmets: g.session.helmets };
" "$@" 2>&1 | grep -v "vite\|node_modules\|icon") &
wait
