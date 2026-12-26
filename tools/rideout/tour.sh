#!/bin/zsh
# tour.sh <out prefix> <metres> …   pictures of a ride by the pilot at those metres. SEED, and W, H, DPR as in lab.sh.
out=$1; shift
zsh ${0:a:h}/lab.sh $out- "const R = L.ride(${SEED:-1}); for (const z of [${(j:,:)@}]) { R.until(z); await snap(z); } ${JS:-}"
