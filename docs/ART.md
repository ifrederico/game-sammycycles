# Sammy Cycles — art guide

Everything on screen is drawn by TypeScript onto a tiny pixel canvas (`src/art/Bitmap.ts`) and packed into one
texture (`src/art/Atlas.ts`). There are no image files: the artwork is source code, so it can be tested, recoloured
and previewed from the command line.

## The look

San Francisco (and a little of New York) remembered by a 16-bit console. Vintage transit posters for colour, street photography for composition,
late-'80s Japanese arcade games for the drawing. Minimal, warm, legible. When in doubt take something away.

- **Scale:** 12 pixels = 1 metre for the road and the houses. A taxi is 62×24 px, a door 13×26 px. Living things are drawn
  larger than life, because a character needs a face: Sammy on the bike is about 48 px long and 46 px tall with a 15 px
  head, a standing adult 31–33 px with a 12–14 px head, a child 22–25 px, a dog 15–20 px. (The physics know nothing of
  this. They ride a smaller bike; the drawing is planted on the same spot of the road.)
- **Light** comes from the upper left, always. Left and top faces are lighter, right and lower faces darker.
- **Colour** comes from the sixteen base colours in `src/art/Palette.ts` and their five-step ramps in `R`
  (`[dark, low, mid, high, light]`). Shadows lean towards navy, highlights towards cream. Never pure black, pure
  white or neutral grey. Three to six colours per object.
- **Edges** are hard. No anti-aliasing, no blur, no alpha. Avoid jaggies: slopes and curves should step evenly
  (2-2-2, 3-3-2…), and no lone stray pixels.
- **Shading** in flat, deliberate clusters. Dithering is rare and always ordered (`Bitmap.dither`), for big soft areas
  such as a tree crown, not for small objects.
- **Outlines:** things on the gameplay plane or in front of it (vehicles, people, animals, pickups) get a
  one-pixel dark outline, `0x141a30` (`bmp.outline(0x141a30)`). Architecture and scenery behind the road get none: their edges
  are a darker step of their own colour, so Sammy always reads first.
- **Texture** on walls is sparse: a few bricks here and there, never a full brick grid. Quiet walls, lively details.
- **Every brand is fictional.** Allowed names: KOFFEE KAT, LUCKY DUMPLING, NOODLE MOON, SLICE CITY, PIGEON AIR, SUBWAVE,
  STAR SODA, HONK! THE MUSICAL, CATS & CABS, HOT PIE, BAGEL BROS, plus generic words (DELI, BODEGA, PIZZA, TEA, BOOKS, RECORDS,
  LAUNDROMAT, FLOWERS, HARDWARE, BARBER, FISH, FRUIT, OPEN 24 HRS, HOTEL). No real companies, logos, people or products.
  Lettering uses `paintText(bmp, x, y, 'TEXT', colour, TINY | BIG)` from `src/art/Font.ts` (5 px and 7 px faces; measure with
  `textWidth`). Lettering must fit inside its sign with at least one pixel of margin.

## Materials live in the alpha channel

Alpha is not opacity. A pixel is either empty (0) or made of something (`MAT` in `Bitmap.ts`):

| alpha | meaning |
| --- | --- |
| 255 | ordinary surface, tinted by the time of day |
| 200 | always glows in its own colour (lamp bulbs, headlights, screens) |
| 128–159 | neon, group 0–31: dimmer by day, bright and flickering at night (`MAT.neon + group`) |
| 64–111 | window glass, id 0–47 (`MAT.window + id`): drawn in its painted colour by day; at night each id is switched on or off as a whole |

All pixels of one window pane set share one id, so a window lights up as a unit. Paint window glass in its *daytime*
colours (slate/sky blues, a lighter reflection in the upper left). Frames, sills and bars are ordinary pixels.

## Sammy

Sammy is put together afresh on every frame, so that hands stay on the bars and feet on the pedals whatever the hill does.

- **Pose** (`src/player/Animation.ts`): springs for hips, back, head, bag and hair, fed with what the bike does: pedalling,
  crouching, pushing off, floating, landing, wobbling, falling, cheering, standing with one foot on the road.
- **The pump:** the button folds him down behind the saddle, letting go stretches him over the lip. In a hollow his legs are longest
  where the road is deepest, so his head cuts the corner that the wheels go round. When the tyres touch down his weight goes on
  falling: legs first, deepest after a tenth of a second, then arms and back, and up again.
- **The launch:** where a hill throws him up hard he grows over the lip: hips high, chest open, arms and legs long, the bicycle pushed
  away beneath him. For these two tenths of a second (`long`) his bones may be six percent longer than they are. Then he hangs, his
  legs fly back, and they reach for the road before it comes. A small hop he swallows with soft knees.
- **Too fast for a bicycle:** `Session.danger` folds him over the bars by and by, from about 120 km/h on: hips back, back flat, chin down, feet level and
  still, uphill as well. His hair stands straight back and beats, his shirt has come out, the bag rattles. From about 170 the front wheel shivers, and now and
  then a foot is shaken off its pedal and finds it again. He beams. A landing goes down through frame, legs, back and chin, the deeper the harder it was.
- **Pedalling** (`src/player/Pedals.ts`) is his own, not the crank of the physics: four to eight pushes, then he lets it roll with
  level pedals, the near foot in front. Downhill, in a hollow, over a lip and in the air he never pedals. The heel sinks through the
  push and the toes point down as the foot comes round behind.
- **A climb** (`src/player/Climb.ts`) below about 30 km/h is work, all of it from 24 km/h down and the more the steeper it is: out of the saddle, back over
  the bars, slow strokes that hang for a moment on the long leg, and the bicycle leans away from each of them (`roll` in the pose; the wheels stay on
  their line). Whoever holds the button uphill (`bike.burden`) grinds his weight into the hill: low, teeth together, tyres flat. At the top he breathes
  out, and after every other hard climb at most he lets his legs hang or shakes a hand. No drops, no signs.
  `node tools/climb.ts tools/out/climb.png no 20` draws a climb without a browser, `hold` instead of `no` with the button down.
- **Otherwise nothing on him gets longer.** Before a leg or an arm would have to stretch, hips and back come after it (`attach` in `SammyArt.ts`).
- **Drawing** (`src/player/SammyArt.ts`): back, limbs and bicycle are drawn from joints. The head (`SammyHead.ts`: five helmets,
  ten faces), the bag and the shoes are hand-placed pixels. `PixelSprite.ts` turns them without making them look turned.
- **Reading order:** cream helmet with a red stripe, chestnut hair, face, red jacket, mustard bag, blue jeans, white shoes,
  mint bike. Clothes, bag, grips and the red light are the same from the side and from behind (`SammyBack.ts`): change both or none. One dark outline goes round the whole figure at the end.
- **On one wheel** (`src/player/Balance.ts`) he stays upright while the bike turns underneath him. On the back wheel he hangs on
  long arms like a water-skier, on the front one he stands on the bars with his legs stretched out behind him. When it goes well he
  waves, first with one hand and then with both. Before he goes over he sets his teeth, his eyes grow, one arm rows, sweat flies and the bike shivers.
- **A hard landing** (`src/player/Jolt.ts`) that his legs cannot take presses him down on the bicycle, and then both of them hop once more, a hand's
  breadth to three, with dust when the wheels are back. From a hardness of 0.6, or half of that while he sees stars, it nearly throws him: the
  bicycle kicks out behind, a foot leaves its pedal, an arm flies up, and he pulls himself back. All of it is over in 0.6 s and only drawn
  (`hop` in the pose): the ride knows nothing of it, and pressing something ends it within 0.07 s. Whoever holds the button is only pressed down:
  then the wheels stay on the road.
- **On the road** both tyres touch it (`src/player/Stand.ts`): the physics know one point and one slope, the picture sets each wheel down on
  the bend under it, in whole rows like the road. The shadow (`src/world/Shadow.ts`) is dark under each tyre and follows the bend between them.
  In the air it is one short piece along the slope below him, never touching a wheel, smaller and paler the higher he is.
- **Falling** (`src/player/Spill.ts`) he lets go of everything: on his bottom with his feet up, or rolled into a ball. Faster than 100 km/h he
  sails first, as long as he is, and slides out on his trousers; then he laughs and scratches the back of his helmet.
  Then he sits, blinks, shakes his head and climbs back on without a cut. The head never turns with him in between its hand-placed
  steps, both eyes stay open, and the helmet stays on. Whatever he wears, his lowest pixel is measured and set down on the road.
  In a hole he is gone before he can lie anywhere; between the stones of a street two eyes blink in the dark until he comes up again (`peep` in `SammyArt.ts`).
  `node tools/fall.ts tools/out/over.png over 20 -25` draws a whole fall, picture by picture, without a browser.
- **The hair** shows the speed. Three locks reach his collar while he stands, stream back when he rides and float while he falls.
- **The eyes** never touch the rim of the helmet, the edge of the face or each other. Something dark on an edge reads as a patch.
- **A jump** has three parts: he leans back out of the launch, floats over the saddle with his legs behind him if it is a long
  one, and has his feet back on the pedals and his weight over the back wheel before he lands.
- When the picture loses its colour after a fall, Sammy keeps his (`own` in `src/shaders/composite.frag.glsl`).

## People and animals

At this size a character is a silhouette, a face and one idea. What makes somebody readable, in this order:

1. **A shape nobody else has.** The girl with the balloon, the cook under his pizza boxes and the baker on his bicycle can be told
   apart as black cut-outs.
2. **A face that looks somewhere.** Heads are drawn in three-quarter view, turned to the right. The near eye is 2×3 px with one
   light pixel, the far eye 1–2 px, then blush, a small mouth and the nose as one step of the outline.
3. **Three clean tones** per material, light from the upper left, no texture. Trousers stay two tones so that legs do not
   flicker while they walk.
4. **Colours that leave Sammy alone.** Nobody but Sammy wears bright red over blue on a mint bike.

Passers-by share one skeleton, `person(look, frame)` in `src/art/Figure.ts`: a `Look` says what somebody wears, how long their
legs are and what they carry; the skeleton walks, waits and cheers for them. `src/art/people/` and `src/art/animals/` hold the
looks. Walking is tied to distance (`stride` pixels per cycle), so feet never slide. When Sammy lands something splendid close
by, they throw up their arms.

Every passer-by owns three outfits (`src/art/people/Outfits.ts`): other hair, skin, hat, coat and colours on the same walk, so
that a, b and c are three people and not one person in three tints. Nobody turns up twice on one screen.

**A crowd is only readable if nobody stands in front of anybody else.** `src/world/StreetProps.ts` divides the pavement into
places of seven metres. Each holds one thing: somebody with a beat of their own, a stall, or something parked. Only joggers and
cyclists pass through. Pigeons and steam keep away from people, too. `tests/street.test.ts` watches over this.

Nothing drives past in front of anybody. Where Sammy falls, people stay: their hands go up to their heads, whoever is standing where he ends up jumps aside,
and when he is back on his bicycle most of them cheer (`startle` in `StreetProps.ts`). Nobody is ever drawn half transparent, nobody is hit. Where the Finder comes
to help, the place is empty before it is in the picture (`away`).

**What is long bends with the road.** A tram has three short parts with bellows between them, and each part stands on its own slope (`View.tram`, `src/art/bay/town/Rails.ts`);
the bellows open over a hilltop and close in a hollow. A cable car is short and rigid, so it only stands and runs where the road under it is straight enough
(`View.cableCar`, `rests` in `Vehicle.ts`). Everything on wheels rests on its two axles (`stance`), and its shadow lies on the slope. `tests/around.test.ts` rides past them all.

After dark, people and animals keep more of their own colours than the houses do (`LAMPLIT` in `src/world/StreetProps.ts`), and a
thin line of light runs along the tops of their heads and shoulders (`QuadBatch.figure()`). Otherwise Chinatown would be full
of shadows.

Animals wait in a place every 56 metres at most, and half of these are empty (`STEP`, `CHANCE` in `src/world/Critters.ts`): and between two flocks of the same kind lie two places at least.

**Light falls on somebody, it is not a line around somebody.** In New York the sun stands low behind the riders (`sunlit` and `touched` in `src/shaders/common.glsl`).
The dark outline stays dark and holds the figure together. Inside it, the heads, shoulders, arms and whatever is held up get a few broken pieces of light in a lighter and
warmer tone of their own colour: red turns to orange, blue to rose, nothing turns white. It gets less with the distance from the sun (`Stage.rim`), ends at the hips (`HIPS`), and
somebody who is only a few pixels wide gets none. Whoever is within reach of Sammy's arm looks like everybody else.

## The road is clear

Nothing lies in the road, and nothing may look as if it did. Crates, bins and hydrants on the pavement stand back against the wall
and are paler than everything else (`ALIKE` in `src/world/StreetProps.ts`). Manhole covers are worn down to the colour of the road.

A hole says one thing: over it. Green strokes on the kerb get longer towards the edge, white posts with green reflectors and tape
lead up to it, and the last one carries a green board with an arrow (`src/art/RoadArt.ts`, put up by `src/world/RoadEdges.ts`).
The hole itself is a street that has fallen in (`wall`, `pit` and `rubble` in `terrain.frag.glsl`): broken asphalt, sand that has run out under it, earth, two torn pipes, a
dark side towards the light and a lit one across from it, stones on the floor. Ragged only below the kerb: at the road it is as wide as the ride says, to the pixel.

## The ten places

Each neighborhood of San Francisco owns two files. `src/art/bay/<Place>.ts` holds its drawings, a `Pack` (`src/art/bay/Pack.ts`): whole houses
with their coats of paint, shop fronts, gaps between the houses, things on the pavement, one picture for the arrival card.
`src/world/bay/<Place>.ts` says what stands where (`Place.ts`): the hour and its light, the weather, who is about, and the scenery it
draws itself, layer by layer, with the few tools of `View.ts`. What several places share is in `Outlook.ts` (skylines, hillsides) and
`Town.ts` (cable cars, streetcars, lamps, parrots, palms).

- **One idea per place, seen in half a second.** Bay windows stepping up a hill; an orange tower in the fog; low stucco houses and the sea.
- **No two neighbors alike.** Pastel on Russian Hill, five colors on every gable in the Haight, murals in the Mission. The hour changes
  with the place, so that a ride through the city is also a day.
- **Hills come from the road.** Houses step up and down with it, each on its own level, and never lean.
- **Once is enough.** A sight (`View.sights`) stands at one place of the ride and is gone after it.
- **A sight has its ground to itself.** In the hook `plots` it claims a stretch of the street (`View.claim`): no lamp, tree, stall or string of
  lanterns gets in front of it, and with `bare` no house either. Open places everybody should see (the street that falls to the bay, the
  painted ladies) stand at a fixed distance (`BlockTheme.at`) and keep the pavement in front of them empty by themselves.
- **No shop twice in sight.** `House.shops` says which shop is on the ground floor in which coat of paint.
- **What somebody remembers comes back late.** The street gives a house the coat that was seen longest ago, and an open plot with a story (a leaning cypress, a camper, sea lions) is in
  `BlockTheme.seldom`: it does not return before 26 other plots have gone by. A wall may come again, but whatever has a face or tells a story is noticed the second time.
- **Where everybody looks at houses, the houses take turns.** The Haight, the Mission and Chinatown have about forty shapes each (`haight/Neighbors.ts` and `Corners.ts`,
  `mission/Casas.ts`, `chinatown/Neighbors.ts`) and `BlockTheme.turns`: a shape waits until most of the others have been there (`TURNS` in `Buildings.ts`), and neither a sign nor an
  open plot comes back within 500 metres, 15 seconds of a quick ride (`SIGN_REST`). So a shape comes by about five times in 1500 metres and never twice in one picture (`tests/around.test.ts`). A new house there needs a
  new outline, not a new color, and one idea to remember it by. If it has a word on it, the word goes into `House.shops`, and a second coat with a second word lets it come around more often.
  Russian Hill (54 shapes: `russianhill/wooden.ts`, `stone.ts`, `gardens.ts`, `quarter.ts`), the Wharf (34: `wharf/Works.ts`) and Ocean Beach (25: `oceanbeach/Avenues.ts`) do the same.
  By the sea, where a third of the street or more stands open (`BlockTheme.open`), the open plots come back sooner: houses in their place would close the view. What is no word but known again, a cat in a window, is in `House.shops` as well.
- **Sand does not stand in steps.** On a hill the plots of the beach lie one below the other, and the sand of each runs down behind the next one (`slide` in `Buildings.ts`).
- **Side walls have boards** that run towards the same vanishing point as the wall, and a dark edge under the roof. A blank side looks like cardboard.
- **Nothing hides a shop window.** Lamps and street trees go to the corner between two houses (`StreetProps.beside`), and nobody waits
  behind a sign.
- **Nothing pops up.** Everything comes in at the edge of the picture, or it fades in and out with its place. `tests/pops.test.ts` finds what
  appears, vanishes or jumps, and `node tools/pop-check.ts --tour` looks for it in the whole city.
- **What stands open on a slope stands on big stones** (`Footing.ts`), with ivy where something would grow.
- **Nothing stands between the lens and the road.** Only the lanterns of Chinatown hang into the picture, from above.
- **Everything that moves is slow or small.** The road is where the speed is.

## Where two places meet

No place begins on a straight line. `src/art/bay/border/Seam.ts` holds one drawing per border (`SEAMS`, by the number of the place on the left). It says for every pixel of the street, from the far pavement down to the foot of the wall, to which of the two places it belongs, and the last slabs and kerbstones are painted into it. The beds of the earth reach into each other by a second drawing that all borders share. `border.glsl` reads both, so a border costs no draw call. What stands there, behind the pavement, is a `Scene` in `src/world/Border.ts`, which also keeps houses, lamps and people off that stretch. A border without a drawing is still a straight cut. `tests/border.test.ts` finds every upright edge of more than ten pixels.

Between two streets the rails come out of a side street (`joined`, column `MOUTH`) or go on from the old ones. The cable under the road never just stops: `cabled` in `Border.ts` says where it runs, and `Underground.ts` hangs a wheel in a vault wherever that begins or ends. Trees and pillars change with the lap (`Edge.one`). Water does not thin out in dots: the sea stays until the woods of the park hide it and then goes down behind the lawns (`src/world/Tide.ts`).

## Under the street

The cut below the road is a cross-section of the city (`src/world/Underground.ts`, `src/art/UnderArt.ts`): cellars with somebody at
work or asleep in them, pipes, the cable that pulls the cable cars, the subway, and further down things nobody has dug up yet, such as the
ships of the gold rush. Every neighborhood has earth of its own. All of it stays two steps darker than the street, because Sammy is
up there.

**Most of it is earth, so that a room is a find.** `Underground.ts` deals what a neighborhood has over rounds of 104 plots (`ROUND`), 1300 metres: every room, every wreck and every
small thing once per round, in a new order each time, and never two rooms side by side. So nothing comes by more than twice in a minute (`tests/under.test.ts`). In between lie
stones, seams of pebbles and, under grass, roots (`earth`), each made from the number of its plot. A new room goes into `CELLARS`; the more there are, the closer they come together.
Those who live under grass are in `src/art/under/Burrows.ts` and `Dens.ts`.

## Moments

Once per visit some neighborhoods show something people tell at home (`src/world/Moments.ts`, `src/art/MomentArt.ts`): a parade dragon
in Chinatown, balloons over the park, fireworks over the Bay Bridge. They always hang behind the ride and never where there is a loop,
a roof or a cable in front of them.

## Fog

Fog is more than haze (`src/world/Mist.ts`). It lies low and its lid is thin: the top of the sky and the light keep the colours of the place, or four places would become one. By day it is cool and never beige; only a low sun may keep it warm. The haze of each layer swallows the skyline first and the street last. Banks drift
between the layers, at the height of their ground (`Mist.banks`). In the valleys the fog lies like water, a little below the average height of the hills around, so that Sammy
dives into it and comes out on the other side. Most of it lies behind the people and none of it in front of a hole. At night
the lights of the city hang in it.

The fog in the strait is a sea of its own (`src/art/bay/goldengate/fog.ts`): flat banks with long swells and torn ends, small and close together far away, large
near us, with thin veils between them. Never round puffs: they look like cotton wool with straight sides.

## The lamps of the Bay Bridge

They hang in rows below the main cable, on strings (`lights` in `src/world/bay/BayBridge.ts`), and every second string is warmer and dimmer: one reads the cable first, then the strings, then
what moves across them. A bright lamp is a stroke on its string. White squares, or single lamps on their way down, are snow.

## Water

`water.frag.glsl` paints the bay, the ocean and the lakes. Every row has a pace and a size of its own, by its distance: that is what makes it lie flat. The waves of two
lengths drift against each other; crests catch the light, hollows lose it. The glitter keeps to the path under the sun or the moon, close together at the
horizon and in single strokes near us. At night the lights of the city stand in it as long broken strokes. Towers stand in it on a foot with foam around it, and with
their broken picture under them (`src/world/bay/Piers.ts`, `src/art/bay/Piers.ts`), which the fog covers like everything else down there.
By day only broken edges show that water moves: what it mirrors is torn more, and a thin thing like the deck of a bridge is hardly more than a tint in it. Where the painted sky
has a strait of its own (`STRAIT` in `World.ts`), the mirror begins at the foot of the far shore, and the breeze ends in cat's paws instead of a line.
In the lake of the park the stone bridge closes to a ring (`mirror` in `Park.ts`). A wave of the ocean changes on its way in: white tips, a lip that runs along it from both sides
until one green shoulder is left, a white roll, and lace behind it (`PEEL` in `oceanbeach/Shore.ts`).

## Trees

Every tree along the road but the stiff redwood moves (`src/world/Sway.ts`; its name has to match `TREE` in `StreetProps.ts`, or `LEAFY` in `Buildings.ts` if it stands on a plot between the houses): with the breeze, with the slipstream of whoever passes, each
with a stiffness and a beat of its own. A list of trees in a `Dressing` is planted in turns, so that nobody stands beside its twin; two are too few for a whole street.

## Adding sprites

```ts
import type { Atlas } from './Atlas.ts';
import { Bitmap, MAT } from './Bitmap.ts';
import { C, R } from './Palette.ts';

export const drawStreet = (atlas: Atlas): void => {
  const bmp = new Bitmap(16, 20);
  bmp.rect(…); // see Bitmap.ts: px, rect, hline, vline, line, oval, ring, poly, dither, art, blit, outline, shade
  atlas.add('hydrant', bmp);            // anchor = middle of the bottom edge
  atlas.add('sign', bmp2, 3, 40);       // or explicit anchor pixel (x, y from the top left)
};
```

- y grows **downwards** in bitmaps. The anchor is the pixel that is planted at the object's world position.
- Small things read best as text-art through `bmp.art(x, y, rows, key)`; repeated or large things are drawn with code.
- A picture in a menu is drawn with `Ui.photo`. In the picture modes without colours it keeps its greys, while letters turn plain black or white.
- `Ui.photo` shows as much of a picture as fits, around its anchor. The hills on the title (`src/art/PosterArt.ts`) are 212 × 124 pixels, painted so that a strip of 57 across the middle says it all. A narrow phone
  shows 79 × 78 of them, so Sammy and whatever tells the city stand in there. It is put together last, from the people of the street (`Atlas.cut`).
- New York on the title (`src/ui/AvenueArt.ts`) is an empty street of the same size, and five riders who are drawings of their own. `parts` in `src/game/GameModes.ts` says who comes along into which window, and where he
  rides: fewer in a narrow one, but nobody is ever cut. They are painted small, with lines of one pixel (`Fine`), not made smaller, and every face is set by hand.
- What Sammy holds in a ride-out hangs behind glass in the corner, drawn for that place (`src/ui/ArmArt.ts`). Pixels of the interface are never drawn at double size: beside the others they look like bricks.
- The faces of the crew on the card and on the board (`src/ui/FaceArt.ts`) are not drawn a second time: they are cut out of the riders' own drawings, turned round to us and grinning, on enamel in a color of
  their own. Change somebody's head and the portrait changes with it.
- Randomness must be deterministic: `new Rng(seed)` from `src/utils/Random.ts`. Never `Math.random`.
- Code style: strict TypeScript, no enums, `.ts` extensions in imports, `import type` for types, no unused variables.

Look at the result before calling it done:

```bash
npm run art                       # Sammy in every pose, the outfits, everybody in the street
node tools/sheet.ts src/art/StreetArt.ts drawStreet tools/out/street.png --scale=3
```

## Where the city meets the water

`src/world/Shore.ts` keeps the street free at the end of a neighborhood, tells the ground shader where the shore is (the last texel of the height texture) and draws land, gate and pier; the pictures are in `src/art/bay/shore`. All four ends of the two bridges are in one table (`COASTS`): the green cliff at the Golden Gate, the sandstone bluff at Ocean Beach, the granite anchorage at the Bay Bridge, the trestle of piles at the wharf. The beach does not fade in over the bay: it begins at a waterline that is fixed to the place (`Plane.cut` in `OceanBeach.ts`). Nothing there may end in a straight line down through the ground, except what somebody built. `node tools/seam-check.ts --url=…` measures it in pictures of the running game.
