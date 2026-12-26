# Sammy Cycles — the engine

What happens between a pressed key and a finished picture, and where to find it. Three.js holds the textures and the
shaders; everything else was written for this game. The rules of the ride have their own document, [PHYSICS.md](PHYSICS.md),
and so has the artwork, [ART.md](ART.md).

## One frame

1. `GameLoop.ts` moves the ride in fixed steps of 1/120 s, however fast the screen is, and hands the rest over as a
   fraction. Sammy is drawn between two steps.
2. `Camera.ts` reads the road ahead instead of chasing the bike, draws back at take-off for the height the jump is going to
   reach, and lets Sammy shoot ahead for a moment when he boosts. On a phone held upright it steps back with speed and moves
   Sammy to the left, so that the next valley is always in the picture before he is. Before a hole it opens until the far
   bank has been in sight for more than a second, holds still up to the edge, and closes again while he flies.
3. `World.ts` sorts everything there is to see into eight layers (clouds, skyline, far blocks, next block, street, front, near,
   interface). A layer is a list of quads into one shared texture (`QuadBatch.ts`), which is as tall as the drawings need it
   to be (`Atlas.ts`). What a neighborhood draws itself is in `src/world/bay/`, one file each, called once per layer.
4. `Renderer.ts` draws each layer onto its own small canvas, about 480×270 art pixels, lays the motion blur over it, and puts the
   canvases together at the full size of the window. Every layer keeps its own pixel grid and slides by fractions of a pixel, so
   the art stays blocky and the movement smooth.

When a device cannot keep up, `Game.govern` gives up halo, sun rays, half of the blur, some particles and a quarter of the
resolution in one step, more of the resolution in a second one, and goes back when there is room again.

## Motion blur

`src/rendering/MotionBlur.ts`, `src/shaders/smear.frag.glsl`

The game is filmed like a photographer films a racer: the camera pans with Sammy, so he stays sharp and the road turns into
streaks.

- The shutter is open for 1/42 of a second. That is a time and not a number of frames, so a 60 Hz and a 144 Hz screen show the same
  picture.
- The road and what passes close to the lens smear by the way they really move across the picture, the road along its own curve.
- **The houses are there to be looked at** (`HOUSES`): up to 125 km/h they have no smear at all and every sign can be read. From there on they catch up with
  the road by and by: about 2 art pixels at 150 km/h, 7 at 180.
- The smear is taken in whole art pixels along one line. It is drawn on the same grid as the art and never looks like a blurred
  photograph.
- It sets in at 15 m/s (54 km/h) and is complete at 38 m/s (137 km/h). No streak on
  the road gets longer than six art pixels until he is dangerously fast. See below.
- It comes and goes softly, within a sixth of a second. A landing or a boost changes the speed of the camera from one picture to the
  next, and the streaks must not jump with it.
- **Nothing that matters is ever blurred.** What Sammy rides on, collects or must avoid is drawn after `r.sharpen(0)`. People get a
  fifth of the smear.
- *Settings → Reduced effects* turns it off.

### Dangerously fast

`Session.danger` goes from 0 at 108 km/h, which is an ordinary ride, to 1 at 180 km/h. Everything that shows danger goes by it. Beside it there is
`CameraRig.gain`, 0 to 1: how much faster he is than a moment ago. A slope that is pressed well shows in the wind within a second through it, at any speed:

- **The world gets bigger** (`Camera.ts`): up to 120 km/h Sammy is as large as ever, about 40 of 390 pixels with his bicycle. From
  there the picture opens with his pace, to 36 at 140, 33 at 160 and 28 from 190 on, and comes near again when he is slow. That
  leaves him about three quarters of a second of road at the least. It goes by his pace over a whole hill and by less than half of the swing
  within one, so it does not pump. He stays off the left edge by 11 % of the width. Only a hole may ask for more.
- **A pressed slope brings it closer** (`keen`): by up to 12 % while the button is down on a falling road, so what he gains goes into the street and not into the size of
  the picture. It stops where he would have less than about 0.8 seconds of road in front of him. **A big jump opens it** (`soar`, from 2.2 metres of height on): the city gets wider under him until the road has him back.
- **The road tears away** (`MotionBlur.TORN`): its smear grows from 6 to about 10 art pixels, and late and slowly the houses follow. The skyline has none.
- **Wind lies down along the road** (`drawGusts` in `Slipstream.ts`): thin, pale lines at the edge of attention that bend with every hill, behind Sammy, never on the
  road, over a hole or across him.
- **The number** for his speed goes from white over amber to red.
- **One art pixel of tremble** from 176 km/h, only while the wheels touch the road and only if *Reduced effects* are off.

In New York the camera rides behind Sammy, so everything rushes away from one point far ahead:

- The road is not smeared afterwards. `street.frag.glsl` works out each marking over the way it covers while the shutter is open, so a
  dash gets longer and paler, and nothing flickers.
- Houses, trees and lamps beside the road are drawn out away from that point by `rush.frag.glsl`, at most seven art pixels. The other
  riders, the people on the pavement and whatever lies on the road stay sharp.

On the hills nothing ever stops the picture. In New York a blow that Sammy deals or takes stops it for 0.06 seconds, and 0.08 when somebody
falls off, which reads as a hit; the ride itself comes out the same. The star and the bits that fly are at their full size in that very
picture. There is no slow motion anywhere: not in flights, not in falls, and not when the best jump comes round again behind the results. After a
fall Sammy leaps back to the road from wherever he came to rest (`src/player/Leap.ts`), so the picture never jumps.

## Light

`src/rendering/LightMap.ts`, `src/rendering/Lighting.ts`

- **Light map.** Lamps, signs, shop windows, traffic lights, headlights and station lights are painted into a small picture of
  light, and houses, people, road and Sammy look up what reaches them. Signs need no setting up: the engine finds the glowing pixels
  of a drawing by itself and gives each part of the sign a light in its own colour. The road stops light, so cellars stay dark.
- **Steps, not gradients.** Light arrives in seven steps with a dithered seam, as a pixel artist would do it.
- **Halo.** Only what gives off light gets one. It is made from a separate picture that holds nothing else.
- **Headlights** are light and nothing else: a cone that fades in steps, falls on the road and ends there.
- **Low sun.** At sunrise and sunset rays fall through the gaps of the skyline, and Sammy throws a long shadow that follows the
  hills and fades as he rises.
- **Wet streets** show long coloured streaks of the lights above them. Lightning lights the street and the rider, twice, and leaves
  the cellars alone.

## A street that answers

`src/world/Nature.ts` and its parts

A second, small physics world runs next to the ride at 60 steps a second. It looks at Sammy and never changes anything about
his ride.

- **Wind** (`Wind.ts`): a breeze, a slipstream behind Sammy, a puff at take-off, a gust at landing. It moves leaves and paper on the
  road (`Loose.ts`), strings of lights and lanterns (`Ropes.ts`), tree tops and snow flakes. Every string hangs from something: a hook
  in a wall, a mast on a roof or a post on the pavement.
- **Springs** (`Flex.ts`): taxis dip and rock, planks bend, the high wire sags.
- **People** turn round, hop back and cheer once he has passed. Dogs bark, pigeons take off.

## Sound that plays along

`src/systems/Audio.ts`, `Gale.ts`, `Music.ts`, `Arrangement.ts`, `AudioRideOut.ts`, `StreetSound.ts`

- Every song has a chart of its beats and chords (`MusicChart.ts`, written by the renderer in `tools/audio/`). Stars and perfect
  landings play the next higher note of the chord that sounds at that moment, on the beat. A landing is heard at once; only its
  note waits, a tenth of a second at most. From the fourth in a row on a run of sixteenths follows, longer each time, and whenever the
  screen shouts UNSTOPPABLE! a second voice joins in.
- **The band comes in and drops out at bar lines.** On the hills it listens to speed and combo, and soon after a song has begun the tune
  rests for four bars and the drums for two: nobody notices music that never stops. For New York it has a plan for every evening
  (`arrange`): which half of the tune comes first, where another instrument takes over from it, which of two basses is under it, each with
  chords and a feel of its own (`other`, `TURNS`), and who is at the drums. After the rain and by moonlight that is somebody with
  brushes. For twelve evenings at least a quarter of all bars is new. There are never more players in the memory than there used to be with
  one bass: whoever has two of them that evening leaves the riff at home.
- **It answers the ride** (`players`): it thins out while everybody else is far ahead, has a tambourine on top for whoever leads, and all of
  them play for the whole block. The last 300 m have a part of their own, and its last chord falls on the bar line behind the river.
  A fall puts a wall between Sammy and the music for a moment. Nothing ever slows it down.
- **One thing leads, and the rest makes room** (`LEADS` in `Audio.ts`): a hand that goes up, a blow, a bell from behind, something nice. The band
  steps back by a few decibels, most of all in the middle, where voices are and all that a phone can play, and what was told before goes with
  it (`story`). It is out of the way before the blow, not after it. Without that the limiter would have to do it, and one hears it breathe.
- **A blow is told from the hand to what is left of it.** Everything one can hold has its own rustle when it goes up, its own way through the air,
  its own slap and its own end (`HANDS`, `HIT`). Before somebody hits Sammy a breath grows and ends with the blow, however long that arm
  takes (`beware`): one can answer it by ear. If somebody gets in first, it stops at once. Whoever is further ahead means somebody else.
  At 1,850 m a hand bell rings in the race.
- **With closed eyes one knows what it was** (`ANSWERS`). The newspaper flutters until he tears it off, the bread brings the front wheel down, the
  umbrella carries him off and sets him down, the fish slips from side to side, and with the balloon he slides on through the water. After a shove
  there is nothing. The ears have no times of their own: they follow what one sees (`shows`, `y` and `x` of whoever was hit), so a joke that gets
  longer sounds longer. Foam bounces on only if the last time is long enough ago (`TIRED`), or some evenings would be sixty boings long.
- **What has nothing to do with Sammy does not sound as if it had.** What two others do is softer, is heard only near by (`OTHERS`), and nobody makes
  room for it. Where the rules do not say who has ridden into something, it is whoever is nearest (`does`). A bell at the red light is only a bell, and
  in the first second nobody wins a place: somebody else has not seen yet that it is green.
- **Nobody can follow more than a handful of noises at once** (`room`). What matters least stays away first: what the others do, what bicycles and
  bystanders have to say, the third of a kind. Whatever Sammy does or gets himself comes through. All of it goes through this door, so a new
  noise needs no rule of its own, and the test for it rides fifteen evenings.
- **Flight has no weight.** On a big jump the bass goes away and comes back with the landing.
- **The bicycle is felt more than heard.** Every push on a pedal has its own small sound, one foot like this and the other like that, and in a
  sprint he breathes along. The freewheel ticks while he rolls and never while he pushes (`push` and `crank` in `RideSound`). Seven kinds of
  ground sound different under the tyres; on Russian Hill one hears the cable that runs under the road.
- **One hears how fast he is, and whether a climb has taken any of it.** The soft wind from the file is full at 110 km/h. From 97 on (`FAST`) the wind of speed grows on
  top of it (`Gale.ts`: noise made on the spot, no file, and nothing runs while he is slow): louder, higher and more restless up to 205, with a jacket that flaps and
  tubes that howl once `Session.danger` says so. Where the notes of stars and landings are it leaves a gap. Over the top of a hill comes a single gust, and in the air there is only the wind.
  The tyres rise with the speed and know nothing of slopes. Nobody in New York gets to 97 km/h, so all of this belongs to the hills.
- **A landing goes on** (`land`): the harder and faster, the more there is behind it. A big soft drum on the root of the chord sinks and comes up again with the springs one sees, the
  tyres go down with it, and a gust carries him forwards. From 150 km/h on even the first perfect one gets a run of notes. The band leaves room for the wind then, and its drums step forward instead of holding back.
- The freewheel ticks on in the air, and at the top of a high jump the wind goes quiet, unless he is fast.
- Buskers play the song that is on, trains cross from side to side, and the tunnel has an echo.
- The city calls out as Sammy comes past: dogs, cable cars, foghorns, sea lions, parrots. Each is heard from where it is, and has a rest
  afterwards (`PASSING`). Bells and horns take a note of the chord that is on, so they never clash with the music.
- **Both rides and the title are equally loud**, -16 LUFS and half a decibel up or down, and nothing goes over -1 dB. Whoever changes a sound
  listens to whole rides again with `node tools/audio/listen.ts`: it renders them as the game mixes them, faster than real time, and says of
  every noise by how much it stands out from the music, with headphones and out of the small speaker of a phone. Whatever matters needs 6 dB
  there, and whatever comes often needs at least four takes.
- **On an iPhone** the sound starts with the first touch and obeys the silent switch. A page that nobody looks at is quiet. After a call the
  next touch wakes it up, even if the phone says that it is awake (`wake`). The first song is fetched before that touch (`foresee`), so that
  it is there a quarter of a second after it, on a slow line, too.
- **Unpacked sound is what takes most of the memory.** All files have two channels, because Apple's decoder counts on it, but whatever says the same
  in both keeps only one (`narrow`). An evening needs less than 160 MB. Of a part that is over nothing stays.

## Told once, and then quiet

`src/player/Coach.ts`, `src/player/Scout.ts`, `src/ui/HUD.ts`, `src/ui/WordStack.ts`

- **One line explains the one button**, at the start of somebody's very first ride: `HOLD TO DIVE. LET GO TO FLY.` That ride starts
  16 m further back, on level road, so that the line is read before the first hill. Each half turns green when he does it, and
  the line goes as soon as he has done both, or after seven seconds. It never comes back. Nothing else ever tells the thumb what to do.
- **The first minute and a half of that ride has no news** but what happens to his helmets. Whatever he achieves in it stands in the
  results, and the first two neighborhoods have no postcards yet.
- **Each other button gets one quiet ring in the life of a player**, at a moment when it does him good: the boost at the foot of a hill
  with a full bar and no hole behind it, the wheels where a second bike with the real physics, the scout, stays up for the next second. Never
  two at a time, never in the first 420 m, never for a button he has found by himself. A keyboard has no buttons: there the keys are shown once, in the corner.
- **The buttons for one wheel are there from the first ride on**, and do what they show from the first ride on: the wheel goes up, and whoever never lets go falls.
  They used to dive as well for beginners and to set the wheel down in time. Then a thumb that never moved rode a kilometer by itself, and it felt like no game at all.
- **The round buttons are glass** (`src/ui/Glass.ts`, `touchButtons` in `HUD.ts`, `drawGlass` and `drawSigns` in `UiArt.ts`), drawn on the pixels of the interface
  and never enlarged. The rim of the boost button is the gauge of the tank. Under a thumb a button glows at once, and red when he is too far over. In a ride-out
  the same glass holds what Sammy has in his hand, and its rim has one piece for each blow that is left.
- **The pause stands where he is not.** On a phone held upright that is below him, or above him in the valleys (`PauseMenu.place`). It stays beside a button of the page around the game.
- **The results leave him room.** They take the upper two thirds of such a phone. As soon as he is back on the road after his last fall, the camera sinks until he stands
  below them, just where the replay is going to show him (`Game.makeWay`, `below` in `src/replay/Encore.ts`).
- **Keys are only named while they arrive.** In a frame that is after the first click. Until then the picture has a button to press instead of the space bar (`Ui.typed`).
- **Everybody rides the same road with the same physics.** Nobody's landings are softer than anybody else's. A bad one is felt from the first hill on: they add
  up, but he sees stars for a moment before one throws him. What is easy about the first hills is the hills.
- **Every hole is marked on the road itself** (`src/world/RoadEdges.ts`): green strokes on the kerb that grow towards the edge, white
  posts with tape between them, and on the last one a board that says up and over. Nothing else on the road needs a sign.
- **On one wheel** Sammy shows how far over he is. The meters under him turn red before he goes, and on a phone the button under the
  thumb does, too; without that button a thin bar says it. What it was good for shows in the boost gauge, which lights up at the end.
- **A helmet that comes back is seen**: it flies from him to its place in the row (`helmets` in `HUD.ts`), past the words, and hops when it is there. As long as
  he sees stars, the last one in the row trembles.
- **Why he fell** stands in the results, in three or four words: too slow for the gap, landed uphill, one knock too many. During the ride nobody says it.
- **Words never cover the ride.** Everything that is said hangs in one place, high up in the sky and right under the multiplier: names,
  praise, news, one thing at a time and for about a second. On a phone held upright neither Sammy nor the road ever come up there, and in a
  wide picture it keeps beside the column he flies in. More important news replaces less important news, and a fall ends whatever is being
  said. What happens all the time has no word. Praise comes at the steps of a row (4, 6, 10, then every fifth perfect landing), a flight
  over one hill or over two is named once in a ride, and points are counted in the corner.
- **All of this is measured** (`tests/phone.ts`, `tests/quiet.test.ts`): a phone without its glass plays whole rides with a late thumb and
  writes down every word that is printed.

## Two rides

`src/game/GameModes.ts`

There used to be more of them. A trophy that nobody can win any more (`old` in `src/systems/Progression.ts`) shows only where it has been won. What it
unlocked has another trophy now (`goal`) and keeps the old one as a second way (`or`), so nobody ever loses a thing from the locker. What a player
has saved of a ride that is gone stays in the save, and nothing reads it (`merge` in `src/systems/Storage.ts`).

Each ride hangs on the title as a picture. `src/ui/TitlePlan.ts` works out where, for any window: one below the other or side by
side, whichever shows more of them. `crop` in `MODES` says how much of a picture may go before somebody in it loses a head, and who else is in it. On a phone held upright
the plan also gives the street its place, and `Camera.leash` keeps Sammy between the name and the pictures, whatever the hill does.

The ride-out has a sheet of drawings of its own (`src/game/Outing.ts`). It is painted while the title is up, one drawing after the other, in the time every
picture leaves over (3 to 10 milliseconds), and goes on behind the result of a ride in the hills. Whoever is quicker than that sees a red light and the others
arriving, and the rest is done meanwhile. All drawings are made once, on the spot, so what draws them has to be quick: `Bitmap`, `smaller`, `crown` and `strand` do
most of the work, and `npm test` does not notice when they get slow.

## Where it runs

Browsers with WebGL 2, on an iPhone from iOS 15 on. The build puts new grammar into old words (`target` in `vite.config.ts`); functions that Safari learnt later must not be
used without a way around them (`tests/browsers.test.ts`). A browser that cannot read the game, or does not get it, says so instead of waiting for ever: that is the small script
in `index.html`, in the oldest words there are.

## Rides that can be ridden again

`src/replay/`

The physics give the same result for the same keys, bit for bit, at any frame rate. So a ride is stored as its keys, a few
letters per second, and played back by riding it again.

- **Best moment** (`Encore.ts`): the best jump of the ride plays behind the results, with a camera of its own. It can be
  watched or saved as a picture.
