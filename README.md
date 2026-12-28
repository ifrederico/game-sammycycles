# Sammy Cycles

*A pixel-art bicycle game with two rides: over the hills of San Francisco with one button, and out through New York with twelve bikes and
a baguette.*

![Sammy sails over a cab on Russian Hill in the first light of the morning](docs/screenshots/01-first-jump.png)

A bicycle game for the browser. **Hold to dive, let go to fly.** Sammy, small, in a red jacket and with a yellow bag, rides the
hills of San Francisco from Russian Hill in the early morning to Fisherman's Wharf at dawn, over bridges, rooftops and cars, and then
around again, faster. And in the evening twelve bikes ride out through New York, on one wheel and with baguettes in their hands.

Everything in it was made for it: the physics, the city, the pixel art, the sounds and the music. It needs no server, no
account and, once it has been opened, no network.

## Start

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. To try it on a phone in the same network, run `npm run dev -- --host` and open the
address it prints.

```bash
npm run build
npm run preview
```

`npm run build` checks the types and writes the finished game to `dist/`. That folder is all there is to publish: any
static web host will do, in any sub-folder. Installing the game and playing it offline need `https` (or `localhost`).

## How to ride

1. **Hold** on the way down. Sammy crouches and the hill pulls harder.
2. **Let go** at the bottom. The speed carries you up and over the top, into the air. Right at the lowest point the hill gives you a
   little push on top. Hold on into the climb, and his legs will feel it.
3. **Hold** again in the air to come down on the next slope. If your path matches the hill, it is a **perfect** landing: you
   keep all your speed and get a little on top.

Not every hill needs a press. **With enough speed, stay off the button and Sammy sails over the next hill**, often over two, now and then over three; the
picture opens up so that you can see where he is going. Hold to come down earlier. Every hill you fly over is worth points and keeps
the combo alive.

Good landings in a row multiply every point: 2 for ×1.5, 4 for ×2, 6 for ×3, 8 for ×4, 10 for ×5, and that is as far as good landings alone will go.
**The other half is for whoever dares: a flip that you land doubles the multiplier**, for itself and for the next five perfect landings. The number and your points
are pink for so long, and five pink pips under it count down until it is over. Another flip fills them up again. A perfect landing counts as one in the row, and every full turn of a flip as three: a
double flip is worth six of them, and eight times the points of a single one. **A boost that you light on the ramp**, just before the wheels leave the road, makes
the perfect landing after it count twice, in the row and in points. The rings on the road are blue then.
Landing hard against a hill shakes him and ends the row. If he had turned a flip, he keeps half of it. A fall always takes the whole row.
**A long row brings a lost helmet back**: the first one of a ride takes thirty, the next one ninety more, then two hundred and seventy more, for everybody alike. As long as one
is missing, ten pips under the number count towards it, except while the pink ones are there. A golden bell is worth ten in the row.
The results say what his last fall was. A ride that has more points than any before it is a new best as well, even if it did not go as far. Every neighborhood keeps a best of its own, too, the longest jump of Russian Hill or the longest row of the Golden Gate, and one line says so when you
have beaten one, or all but.

The game explains itself in one line, *HOLD TO DIVE. LET GO TO FLY.*, at the start of your very first ride, and then stays quiet. Each of
the other buttons gets a ring of light around it, on a hill where it does you good, once a ride at most and only until you have used it. On
a keyboard the keys are shown once instead.

**The helmet you lost waits for you.** Where your last ride ended, from 300 m on, a letter carrier stands on the pavement of the next one, holds
Sammy's helmet up high and throws it to him as he rides or flies past. If one is missing, it goes back into the row. If not, it is worth
1,000 points, times whatever the row is worth. There is nothing to press, once a ride, and it is the same for everybody.

**Nothing on the road can hurt Sammy.** Only a bad landing, going over on one wheel, or falling into a hole can. Bad
landings add up. When he sees stars, his helmet sits askew and his front wheel shakes, and the next hard one throws him off; a small one never does. A beautiful flight or two bring him round
again. From the fourth neighborhood on everything goes a little faster, never more than a third, and from the second lap on the slopes one comes down on get shorter and steeper. Green strokes on
the kerb and a row of white posts lead up to every hole, and the board on the last one says which way: up and over.

**One wheel.** Hold `←` on the road and the front wheel comes up; hold `→` and the back wheel does. The meters count up under
the bike and are paid out in points when the wheel is down again: five for a meter on level footing, eight on the front wheel, and
up to seventy-five times as much for a meter close to the edge. Whoever holds on longer gets far more than whoever only dabs. And **one wheel fills the boost**, meter by meter, the front one
half as fast again as the back one. It costs a little speed. After a second the bike starts to go over. Sammy rows with his arms, the
bike rattles faster and faster, the meters turn red, and on a phone so does the button under your thumb: let go for a moment and pull
again to catch it. Hold on for too long, and he lands on his bottom, or goes over the handlebars. In the air the same two keys turn
flips, and they are all yours: he turns for as long as you hold, and when you let go he opens up and comes down as he is. Let go when he is about
three quarters round. Hold on in a very long jump, and he pulls himself in for a second one. Hold on until the road comes, and he falls. A wheelie that is held
over the top of a big hill swings on into a flip, too, so let go in time.

![Left: on the back wheel. Right: on the front wheel. The bar at the top fills with every meter](docs/screenshots/13-on-one-wheel.png)

The whole game can be played with the one button. The rest is seasoning:

| | Keyboard | Touch or mouse | Gamepad |
| --- | --- | --- | --- |
| **Dive** | hold `Space`, `↓`, `S` or `Enter` | hold anywhere | `A`, `R2` or `↓` |
| **Back wheel**: wheelie on the road, backflip in the air | `←` or `A` | first button at the bottom left | stick, `←` or `L1` |
| **Front wheel**: on the road, frontflip in the air | `→` or `D` | second button at the bottom left | stick, `→` or `R1` |
| Boost (coffee and riding on one wheel fill the bar) | `Shift`, `↑`, `W` or `X` | button at the bottom right | `X` or `L2` |
| Pause | `Esc` or `P` | button at the top right | `Start` |
| Start over | `R` | touch anywhere after a ride | `Select` |
| Sound on or off | `M` | speaker on the title screen | |
| Full screen | `F` | *Settings → Full screen* | |

Menus work with arrows, mouse, touch (tap to pick, swipe to move a list) and gamepad.

## Two rides

| Ride | |
| --- | --- |
| **The Hills**, San Francisco | Three helmets, all of the city. A fall costs a helmet. A long row of good landings brings one back, thirty for the first one and more each time, and so does whoever has found the one you lost last time. |
| **The Ride Out**, New York | Twelve bikes from a red light in Harlem to the river, and one evening after the other. |

Both hang on the title as a picture. One tap, and off he goes.

### The hills

Ten neighborhoods, each with its own hour, hills, weather and music: Russian Hill, the Golden Gate Bridge, Ocean Beach, Golden Gate Park, Haight-Ashbury, Twin Peaks, the Mission, Chinatown, the Bay Bridge
and Fisherman's Wharf. There are routes above the street (scaffolds, rooftops) for those who let go, and below it (the subway) for those
who hold. The Mission and Chinatown always have a station.

### The ride out

They ride out every evening: twelve of them, down the avenues of Manhattan, seen from behind, with the sun at the end of the street. Sammy
pedals on his own. What the thumb does is this:

| | Touch | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Steer | slide | `←` `→` | left stick |
| Swing or shove | tap | `Space` | `A` |
| One wheel, which fills the boost | pull down and hold | `↓` | `B` |
| Boost | push up | `↑` | `X` |

A tap is short and still, with the thumb that steers or with the other one. A thumb that slides only steers and never hits anybody.

What lies on the road is there to be picked up: a baguette, a rolled newspaper, an umbrella, a fish, a swimming noodle. Whoever is quicker
than the others can take theirs: wait for the raised hand and answer it. Whoever does not loses speed and boost. Whoever swings at thin air loses speed, and may lose what he
holds as well. Whoever wobbles is about to go down. When Sammy falls the others ride on, and only the last three wait for him. Nobody gets hurt, they sit down on the road and look surprised, and now and then they slide into the next one and take him along.
When enough of them go up on one wheel together, the whole block does. Who comes to the river far enough in front may ride again on the next
evening, which is a little faster and wilder, with other streets and other people at the front. From the seventh on every evening belongs to
one of the crew: whoever comes in ahead of them goes on, and the first time gets their color to wear.

At the red light everything works already, on the spot: slide, tap, pull and push, and see who joins in.

After a ride over the hills its best jump plays again behind the results. **Watch** shows it without them, **Save picture** keeps it.

43 goals, on both rides, unlock paint, frames, wheels, jackets, helmets, bags, hair colors, kinds of weather and four more ways to see the city:
Pocket Edition (four greens), Night Ride (neon), CRT Edition and Monochrome. In the locker Sammy and his city try on everything, also
what has not been earned yet. None of it changes how the bike rides. Most trophies of the hills have further steps, up to seven: the small
squares beside the name say how many are done, and the line below says what comes next. A ride over the hills brings three trophies at most, and one step of each.
What you have earned beyond that is not lost: it comes with your next rides. A ride in which you press nothing brings none.

![The ten neighborhoods, from early morning on Russian Hill to dawn at Fisherman's Wharf](docs/screenshots/02-neighborhoods.png)

## Pictures

| | |
| --- | --- |
| ![The title screen: Sammy rides on his own while the menu waits](docs/screenshots/03-title.png) | ![Under the street, on the subway route](docs/screenshots/04-subway.png) |
| ![Over the Golden Gate Bridge at sunrise](docs/screenshots/05-golden-gate.png) | ![Chinatown at night](docs/screenshots/06-chinatown.png) |
| ![The lights of the Bay Bridge](docs/screenshots/07-bay-bridge.png) | ![The results after a ride](docs/screenshots/08-results.png) |
| ![The hills on a phone held upright](docs/screenshots/09-phone.png) | ![Four more ways to see the city: Pocket Edition, Night Ride, CRT Edition and Monochrome](docs/screenshots/10-picture-modes.png) |

The ride out:

![The ride out: on one wheel with the crew in the first streets, and first at the river](docs/screenshots/14-ride-out.png)

Sammy's outfits:

![Seven outfits, from day one to the crown](docs/screenshots/12-outfits.png)

And some of the people and animals to meet on the way:

![The neighbors: passers-by, joggers, cyclists, dogs, cats, a squirrel and a gull](docs/screenshots/11-the-neighbors.png)

## Settings worth knowing

There are six: *music*, *sound*, *speed in* km/h or mph, *reduced effects*, *full screen* (or *install*, where only that gives the game all of
the glass) and *erase progress*. *Reduced effects* means no blur, no shaking, no flashes, no buzz, fewer particles, nothing passing in
front of the picture, and a camera that stays where it is when he falls. Until somebody touches that switch it follows the device. Menus and results are
also spoken to screen readers. The game thins out particles and, if it must, lowers its resolution when a device cannot keep
up, and goes back when it can.

## The physics

This is the part that matters most, so it has its own document: **[docs/PHYSICS.md](docs/PHYSICS.md)** explains the model and
lists every value of [`src/physics/PhysicsConfig.ts`](src/physics/PhysicsConfig.ts). While `npm run dev` is running, press `T` to change them
during a ride. How long a fall takes, what fills the boost and what brings points is in `src/game/GameConfig.ts`.

## The ride out, from the inside

How twelve riders are kept together, what an evening is made of, what a baguette does, and how to change any of it:
**[docs/RIDEOUT.md](docs/RIDEOUT.md)**.

## The engine

Motion blur that follows the road, a light map for lamps and neon, wind that lifts the leaves behind Sammy, stars that play the next
note of the song, rides that can be ridden again: **[docs/ENGINE.md](docs/ENGINE.md)** tells how it is done and where.

## Checking that it works

```bash
npm test
npm run test:browser
```

`npm test` runs the unit tests, which takes a few minutes: the physics (frame rates, falling through the road, landings), the generated
courses (smoothness, every section rideable, memory), the rules (modes, scoring, saving), the drawings (nobody missing, nothing
cut off), the road (nothing on it makes anybody stumble, and every hole is marked), the pavement (nobody in front of
anybody else), riding on one wheel, the ride out (nobody rides alone, the street is never shut, who gets how far on which evening), motion
blur, wind and ropes, music (every note in its chord and on the beat) and recorded rides (the same to the last bit). `npm run test:browser` plays the real game in Chrome with real keys
and touches: riding, pausing, records, phone and tablet sizes, a long ride through all neighborhoods, and starting without a
network.

A few more tools that helped to build the game:

| Command | What it does |
| --- | --- |
| `npm run sim -- 12 6` | sends simulated riders of three skills over 12 courses of 6 km and reports speed, flights and falls |
| `node tools/hills.ts` | tries out every crest of all ten places: how fast Sammy has to be to fly over one hill or two, how often thumbs of different skill do it, and how soon he is fast again after a mistake |
| `node tools/endless.ts` | plays whole rides over the hills with thumbs of different skill and shows how far they get |
| `node tools/rideout.ts` | plays whole ride-outs, evening after evening, with thumbs of different skill |
| `npm run docs` | rewrites the table in docs/PHYSICS.md |
| `npm run art` | draws Sammy in every pose, the outfits and all the neighbors to `tools/out/` |
| `node tools/fall.ts tools/out/fall.png over 20 -25` | draws a fall off one wheel picture by picture: `back` or `over`, m/s, slope |
| `node tools/climb.ts tools/out/climb.png no 20 9 16` | draws a climb and the top of the hill: `no` button or `hold`, slope, m/s at the bottom, metres |
| `node tools/sheet.ts src/art/StreetArt.ts drawStreet tools/out/street.png` | lays out all sprites of one drawing module |
| `node tools/shot.ts out/a "g.play('endless'); await wait(3000); await shot('1')"` | opens the running dev server and takes pictures |
| `node tools/film.ts out.mp4 7:77:10 1:551:8:rain:5` | films the running game with sound: neighborhood 0–9, course, seconds, weather, seconds to ride before |
| `node tools/pop-check.ts --tour` | rides through the whole city without a browser and lists everything that appears, vanishes or jumps in the middle of the picture |
| `npm run audio` | renders all sounds again (needs [ffmpeg](https://ffmpeg.org)) |
| `node tools/audio/listen.ts http://localhost:5173/ out york:3:GOOD hills:0` | listens to whole rides as a player hears them, in half a minute each, and measures how loud they are and what can be heard over the music. `deeds:0` flies every deed of the hills over and over and says how big the answer to it is |
| `node tools/audio/curves.ts out.png out` | draws how loud all of these rides are from beginning to end |
| `npm run icons` | draws the app icons |
| `tools/gallery.sh` | takes the pictures on this page again (needs the dev server and ffmpeg) |

Adding `?debug` to the address of a production build makes the running game available as `window.__sammy`.

## Where things are

```text
index.html              the page: one canvas and a loading screen
src/main.ts             starts everything
src/game/               the game itself: loop, states, modes, rules of a ride (Session), what happens when (Effects)
src/physics/            the bike, the road as a curve, collisions, suspension, all tuning values
src/rideout/            the ride out: its rules, and in view/ its picture from behind
src/player/             Sammy: drawing, body language (Animation, and Balance on one wheel), what is explained once (Coach, and Scout
                        who rides ahead for it), and the autopilot used by the title screen and the tests
src/world/              the course (TerrainGenerator, RoadBuilder, Track), everything along it (Buildings, Park, StreetProps, Traffic,
                        Critters, Metro, Underground, Moments, Weather, Mist, Neighborhoods), the ten places in bay/, what
                        marks a hole in the road (RoadEdges), and what answers to Sammy (Nature: Wind, Loose, Ropes, Flex)
src/rendering/          layers, camera, light of each hour, light map, motion blur, particles, sprite batches
src/shaders/            sky, water, terrain, sprites, lamps, halo, rays, smear, final picture and picture modes (GLSL)
src/replay/             recorded rides, the best moment behind the results
src/systems/            input, sound (Audio, Music, StreetSound), scoring, goals and unlocks, saving, install and offline
src/ui/                 title (TitlePlan says where everything hangs, AvenueArt who rides through New York), HUD with its words
                        (WordStack) and its round buttons (Glass), menus, results, tuning desk
src/art/                every sprite, drawn by code, and the palette; Figure.ts is the skeleton all passers-by share, people/ and
                        animals/ hold what makes each of them somebody, bay/ one file for each place in San Francisco, rideout/ everybody
                        and everything in the ride out
tests/                  unit tests
tools/                  browser checks, simulations, art and audio renderers, the offline worker
public/                 sounds, icons, web app manifest
docs/                   physics, ride out, engine, art guide, screenshots
```

The picture is a stack of layers at different depths, drawn by Three.js with an orthographic camera into a target of about
480×270 pixels and enlarged without smoothing. Buildings are put together from parts. All 2,100 or so drawings and the letters share one
texture, and a frame takes 15 to 35 draw calls. The road is drawn by a shader from its curve, one height per column.
The ride out looks down the street instead of along it. It has a texture of its own with 800 drawings, most of them in four sizes, which is painted bit by bit while the
title is up, and its road is worked out row by row from one table that everybody on it uses too.
The art guide is in [docs/ART.md](docs/ART.md).

The twelve songs (seven for the hills, five for the parts of the ride out), the city sounds and all effects are synthesised by the scripts in
`tools/audio/`; there are no samples from elsewhere. Every song has three parts: a bed that always plays, and a beat and a melody that join in as the ride gets faster
and the combo grows. In New York the band has another plan for every evening. Landings and stars play notes of the chord that is sounding, on the beat, and with every perfect
landing in a row they climb. Buskers, engines, dogs, cable
cars, sea lions and boats have a place on the street and are heard from there. If a sound cannot be loaded, or the browser has no audio, the game
plays on without it.

## Good to know

- Records, goals and settings are kept in the browser (`localStorage`). *Settings → Erase progress* clears them.
- Needs a browser with WebGL 2: any current Chrome, Edge, Firefox or Safari, on an iPhone from iOS 15 on. It was checked in Chrome,
  Firefox and WebKit, the engine of Safari; an earlier version also in Safari on a simulated iPhone, and for iOS 15 in a browser without
  everything that came later. Speed was measured on a simulated phone only.
- On an iPhone, full screen means *Share → Add to Home Screen*.

## License

The code is free to use under the [MIT License](LICENSE). Sammy, the name, the art, the sounds and the music are not part of that, and all rights to them are reserved:
[LICENSE-ART.md](LICENSE-ART.md) says which files these are and what you may do with them.
