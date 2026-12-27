import type { Atlas } from '../../Atlas.ts';
import type { Tones, Wood } from '../park/Brush.ts';
import { WOODS } from '../park/Brush.ts';
import { grow, type Plan } from '../park/Trees.ts';

/** What the city plants along its streets besides the round plane tree: small, crooked, and none like the next. */
const PLUM: Tones = [0x3a2440, 0x5a3150, 0x7d4460, 0xa86074, 0xdc9a98];
const BERRY: Tones = [0x23423e, 0x35614c, 0x4c8055, 0x74a566, 0xb4cf8a];
const RED_BARK: Wood = [0x5a2c34, 0x9c5246, 0xc87a5c];

/** The plum with purple leaves, which flowers before all the others. */
const plum: Plan = {
  w: 50, h: 66, seed: 83, shade: 36, leaf: 3,
  limbs: [[[25, 66], [23, 50], [26, 38], 4, 3, 2], [[25, 46], [18, 38], [11, 27], 3, 1], [[26, 44], [33, 36], [40, 24], 3, 1], [[26, 40], [27, 28], [24, 12], 2, 1]],
  clouds: [[24, 9, 12, 7], [36, 16, 11, 7], [13, 18, 11, 7], [26, 22, 14, 7], [41, 26, 8, 5], [9, 29, 8, 5], [21, 32, 11, 5], [33, 33, 9, 4]],
};

/** The strawberry tree: red limbs that show between loose, dark crowns. */
const berry: Plan = {
  w: 46, h: 84, seed: 89, shade: 44, leaf: 3.1,
  limbs: [[[20, 84], [24, 66], [20, 46], 4, 3, 2], [[22, 62], [30, 50], [36, 36], 3, 1], [[20, 50], [13, 38], [11, 26], 3, 1], [[21, 50], [24, 32], [26, 12], 2, 1]],
  clouds: [[27, 9, 11, 7], [14, 17, 10, 7], [34, 22, 10, 7], [21, 27, 11, 6], [9, 32, 8, 5], [37, 36, 8, 5], [24, 38, 9, 4]],
};

export const drawTrees = (atlas: Atlas): void => {
  const flowers = grow(plum, WOODS.plane, PLUM);
  // A few of last week's blossoms are left.
  for (const [x, y] of [[17, 6], [29, 5], [33, 13], [8, 16], [20, 19], [42, 23], [13, 27], [30, 24], [24, 30]] as const) if (flowers.mat(x, y)) flowers.rect(x, y, 2, 1, 0xf6c8c4);
  const fruit = grow(berry, RED_BARK, BERRY);
  for (const [x, y] of [[22, 11], [33, 9], [11, 20], [18, 16], [31, 25], [39, 22], [17, 30], [26, 28], [6, 33], [35, 38]] as const) if (fruit.mat(x, y)) fruit.rect(x, y, 2, 2, 0xe0604a).px(x, y, 0xf6a070);
  for (const [name, tree, foot] of [['tree-plum', flowers, 25], ['tree-berry', fruit, 20]] as const) {
    // Each stands in a square of earth with a low kerb around it.
    tree.rect(foot - 9, tree.h - 3, 19, 3, 0x5a4440).hline(foot - 9, tree.h - 3, 19, 0x7a5a4c).hline(foot - 9, tree.h - 1, 19, 0x3c2e38);
    atlas.add(name, tree, foot, tree.h);
  }
};
