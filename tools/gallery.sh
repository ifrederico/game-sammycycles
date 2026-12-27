#!/bin/zsh
# Takes the pictures in docs/screenshots. Needs the dev server (npm run dev) and ffmpeg: tools/gallery.sh [out folder]
cd "$(dirname "$0")/.."
out=${1:-docs/screenshots}
tmp=$(mktemp -d)
mkdir -p $out
setup="
  const { Autopilot } = await import('/src/player/Autopilot.ts');
  g.loop.manual = true;
  const pilot = new Autopilot();
  const drive = () => { const d = pilot.decide(g.session.bike, g.session.track, 1/60); g.input.ride.dive = d.dive; if (g.session.helmets < 3) g.session.helmets = 3; };
  const ride = (seconds) => g.advance(seconds, 60, drive);
  const begin = (stage, seed, more = {}) => { g.stack.length = 0; g.input.menus = false; g.state.to('ride'); g.begin({ mode: 'endless', seed, stage, stay: false, intro: false, auto: false, best: 0, ...more }); };
  // Only the first picture shows the signs for beginners.
  const old = () => { g.store.data.rides = 9; g.store.data.briefed = ['rideout']; Object.assign(g.store.data.told, { ride: true, boost: true, back: true, forward: true }); };
  const until = (test, seconds = 60) => { for (let i = 0; i < seconds * 60; i++) { ride(1 / 60); if (test()) return true; } return false; };
"
quiet() { grep -v "vite\|saved\|icon\|Banner" }
shot() { node tools/shot.ts $tmp/$1 "$setup $2" ${@:3} 2>&1 | quiet }

# The first jump, over the cabs.
shot jump "
  g.play('endless', { seed: 11 }); g.advance(0.16);
  until(() => { const b = g.session.bike; const t = g.session.track.features.find((f) => f.kind === 'taxi'); return t && b.mode === 'air' && b.cx > t.x0 + 1.5; });
  await shot('-');
" --w=1280 --h=720 &
shot title "old(); g.store.data.best.endless.distance = 3842; g.store.data.evening = { open: 4, best: 2 }; g.advance(3.4); await shot('-');" --w=1280 --h=720 &
for batch in "0 1 2 3 4" "5 6 7 8 9"; do
  shot hood "
    old(); for (const s of '$batch'.split(' ').map(Number)) { begin(s, 4242 + s); ride({ 5: 13, 9: 17 }[s] ?? 11.5); await shot(String(s)); }
  " --w=640 --h=360 &
done
wait
shot low "
  old(); begin(6, 77); pilot.prefer = 'low';
  until(() => { const x = g.session.bike.cx; const f = g.session.track.features.find((f) => f.kind === 'subway'); return f && g.session.bike.under && x > f.x0 + 17; }, 90);
  await shot('-');
" --w=1280 --h=720 &
shot gate "old(); begin(1, 5); ride(6); until(() => g.session.bike.mode === 'air' && g.session.bike.airTime > 0.5, 40); await shot('-');" --w=1280 --h=720 &
shot night "old(); begin(7, 22); until(() => g.session.bike.cx > 240 && g.session.bike.mode === 'air' && g.session.bike.airTime > 0.35, 60); await shot('-');" --w=1280 --h=720 &
shot bridge "old(); begin(8, 5); ride(6); until(() => g.session.bike.mode === 'air' && g.session.bike.airTime > 0.5, 40); await shot('-');" --w=1280 --h=720 &
wait
shot over "
  old(); g.store.data.best.endless.distance = 900;
  g.play('endless', { seed: 11 }); g.advance(0.16); ride(48);
  g.input.ride.dive = false; g.session.helmets = 1; g.session.bike.crash('impact'); g.advance(3.4); await shot('-');
" --w=1280 --h=720 &
shot phone "
  old(); g.play('endless', { seed: 11, stage: 5 }); g.input.touch = true; g.advance(0.16);
  ride(8); until(() => g.session.bike.mode === 'air' && g.session.bike.airTime > 0.4, 40); await shot('-');
" --w=390 --h=844 --dpr=2 --touch=1 &
# On the back wheel, then on the front one: the first place where the road allows it.
for way in "-1 3 29" "1 4 12"; do
  shot wheel "
    old(); const [way, stage, seed] = '$way'.split(' ').map(Number); begin(stage, seed);
    const { Scout } = await import('/src/player/Scout.ts'); const scout = new Scout();
    const level = (b) => [2, 8, 14].every((d) => Math.abs(g.session.track.ground.slope(b.cx + d)) < 0.25);
    const up = () => { g.input.ride.dive = false; g.input.ride.lean = way; };
    until(() => { const b = g.session.bike; return b.mode === 'ground' && !b.platform && !b.diving && level(b) && scout.wheels(b, g.session.track, way, 0, 1.1) > 14; }, 150);
    for (let i = 0; i < 90 && g.session.bike.oneWheel < 15; i++) g.advance(1 / 60, 60, up);
    await shot(way < 0 ? 'back' : 'front');
  " --w=960 --h=540 &
done
shot look "
  old(); begin(0, 11); ride(9);
  for (const m of [1, 2, 3, 4]) { g.renderer.mode = m; g.world.neonNight = m === 2 ? 1 : 0; ride(0.05); await shot(String(m)); }
" --w=640 --h=360 &
# The ride out with a pilot on the bicycle: on one wheel with the crew in the first streets, and first at the river.
shot out "
  old();
  const { PERFECT, RidePilot } = await import('/src/rideout/Pilot.ts');
  for (const [name, street] of [['crew', 2], ['river', 8]]) {
    while (!g.outing.prepare(true)) await wait(0);
    g.store.data.evening = { open: 6, best: 0 };
    g.outing.street = street; g.rideOut(); g.advance(0.3); g.outing.pilot = new RidePilot(PERFECT, street);
    const { sammy, rivals } = g.tour;
    const up = () => (sammy.wheel > 0.5 ? rivals.filter((r) => r.wheel > 0.35 && r.z - sammy.z > -0.5 && r.z - sammy.z < 16).length : 0);
    const there = () => (name === 'crew' ? sammy.z > 150 && up() > 1 : g.tour.phase === 'home');
    for (let i = 0; i < 150 * 60 && !there(); i++) g.advance(1 / 60);
    if (name === 'river') g.advance(3.2);
    await shot(name);
    g.toTitle(); g.advance(1);
  }
" --w=640 --h=640 &
wait

one() { cp $tmp/$1-.png $out/$2.png }
one jump 01-first-jump
ffmpeg -v error -y $(for i in {0..9}; do echo "-i $tmp/hood$i.png"; done | tr '\n' ' ' | xargs -n1 echo) -filter_complex "xstack=inputs=10:layout=0_0|w0_0|0_h0|w0_h0|0_h0+h0|w0_h0+h0|0_h0+h0+h0|w0_h0+h0+h0|0_h0+h0+h0+h0|w0_h0+h0+h0+h0" $out/02-neighborhoods.png
one title 03-title; one low 04-subway; one gate 05-golden-gate; one night 06-chinatown; one bridge 07-bay-bridge; one over 08-results; one phone 09-phone
ffmpeg -v error -y -i $tmp/wheelback.png -i $tmp/wheelfront.png -filter_complex "hstack=inputs=2" $out/13-on-one-wheel.png
ffmpeg -v error -y -i $tmp/outcrew.png -i $tmp/outriver.png -filter_complex "hstack=inputs=2" $out/14-ride-out.png
ffmpeg -v error -y -i $tmp/look1.png -i $tmp/look2.png -i $tmp/look3.png -i $tmp/look4.png -filter_complex "xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0" $out/10-picture-modes.png
node tools/preview-art.ts cast looks && cp tools/out/cast.png $out/11-the-neighbors.png && cp tools/out/looks.png $out/12-outfits.png
rm -rf $tmp
ls -1 $out
