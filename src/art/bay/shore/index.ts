import { Bitmap } from '../../Bitmap.ts';
import type { Atlas } from '../../Atlas.ts';
import { BLUFF, bluff, dune, SANDSTONE, seaWall } from './beach.ts';
import { anchorage, anchorTower, HEAP, heap, PIER, quayWall, ropeRail, SHED, shed, trestle } from './harbour.ts';
import { ABUTMENT, abutment, GATE_CLIFF, gateCliff, KNOLL, knoll, parapet, post, pylon, ROCK } from './gate.ts';

/** Where the city meets the water: what stands on the borders to the two bridges. See `src/world/Shore.ts`. */
export const drawShores = (atlas: Atlas): void => {
  // What lies under the street is earth, and nobody sees the rock in it: 16 pixels are enough to hide the joint.
  const hidden = GATE_CLIFF.at - 16;
  atlas.add('shore-gate-cliff', new Bitmap(GATE_CLIFF.w - hidden, GATE_CLIFF.h).blit(gateCliff(), -hidden, 0), 16, 0);
  atlas.add('shore-gate-knoll', knoll(), KNOLL.at, KNOLL.row);
  atlas.add('shore-gate-pylon', pylon());
  atlas.add('shore-gate-abutment', abutment({ rock: ROCK, land: 1 }), ABUTMENT.at, 0);
  atlas.add('shore-gate-wall', parapet(), 0);
  atlas.add('shore-gate-post', post());
  atlas.add('shore-beach-land', bluff(), BLUFF.at, 0);
  atlas.add('shore-beach-pier', abutment({ rock: SANDSTONE, land: -1 }), ABUTMENT.at, 0);
  atlas.add('shore-beach-dune', dune(), 0);
  atlas.add('shore-beach-wall', seaWall(), 0);
  atlas.add('shore-quay-land', heap(1), HEAP.at, 0);
  atlas.add('shore-quay-pier', anchorage(), PIER.at, 0);
  atlas.add('shore-quay-shed', shed(), SHED.w >> 1, SHED.row);
  atlas.add('shore-quay-wall', quayWall(), 0);
  atlas.add('shore-bay-tower', anchorTower());
  atlas.add('shore-wharf-land', heap(-1), HEAP.w - 1 - HEAP.at, 0);
  atlas.add('shore-wharf-pier', trestle(), PIER.at, 0);
  atlas.add('shore-wharf-rail', ropeRail(), 0);
};
