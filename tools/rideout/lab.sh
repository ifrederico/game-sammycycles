#!/bin/zsh
# lab.sh <out prefix> "<js>"   one page with the stage of lab.ts. PORT, W (264), H (473), DPR (2). `L.see(scene)` draws, `snap(name)` saves.
nice node tools/shot.ts $1 "const M = await import('/tools/rideout/lab.ts'); const L = M.lab(g); const snap = async (n) => { await window.__save(n); }; $2" \
  --w=${W:-390} --h=${H:-700} --dpr=${DPR:-2} --touch=${TOUCH:-1} --url=http://localhost:${PORT:-5173}/ 2>&1 | grep -v "vite\|saved\|icon\|Banner"
