#!/bin/zsh
# Title, first tip and first note on a tall phone: tools/tall.sh <prefix> [w] [h]
cd "$(dirname "$0")/.."
node tools/shot.ts $1 "
  g.loop.manual = true; g.input.touch = true;
  g.advance(1.5); await shot('t1'); g.advance(2.2); await shot('t2'); g.advance(2.2); await shot('t3');
  g.play('endless', { seed: 11 }); g.input.touch = true; g.advance(0.16);
  g.advance(2.4); await shot('r1'); g.advance(1.1); await shot('r2');
  g.hud.say('FIRST KILOMETER', 'icon-trophy'); g.advance(1); await shot('r3');
" --w=${2:-390} --h=${3:-690} --dpr=3 --touch=1 2>&1 | grep -v "vite\|saved\|icon"
