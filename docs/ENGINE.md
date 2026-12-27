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
   bank has been in sight for more than a second, holds still up to the edge, and closes again while he flies. Up and down it follows
   him by one rule on the road and in the air, which never asks what lies right below him: the street falls away under every hill he flies over, and a car or a cable begins in one step,
   and the picture would jerk with each of them. On a real flight it goes down a little while he goes up (`SOARS`), so he climbs into the sky above him. Held upright, **a row of hills is one picture**
   (`steady`): its size goes by the pace he has reached in this row, holds for 2.5 s after that, and never changes by more than 17 % in a second unless road is missing. It does not open and
   close for a single jump: a phone shows so little road that this would be a breath with every hill, and that makes one seasick. Only a wide picture has room for it (`jumps`).
   When he falls it goes in to him within 0.6 s (`close`), so that his face can be read on a phone, and it is back in the
   moment he rides on. It stays where it is over a hole and with *Reduced effects*.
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
- **Whatever stands beside the road is there to be looked at.** Houses, people, trams and lamps have no smear at all, at any speed, and every sign can be read.
  It is one picture: a soft house behind a sharp lamp looks like a mistake.
- The smear is taken in whole art pixels along one line. It is drawn on the same grid as the art and never looks like a blurred
  photograph.
- It sets in at 15 m/s (54 km/h) and is complete at 38 m/s (137 km/h). No streak on
  the road gets longer than six art pixels until he is dangerously fast. See below.
- It comes and goes softly, within a sixth of a second. A landing or a boost changes the speed of the camera from one picture to the
  next, and the streaks must not jump with it.
- **Nothing that matters is ever blurred**: neither what Sammy collects nor what he must avoid. `r.sharpen` is for New York only, which has its own smear towards
  the lens (`rush.frag.glsl`).
- *Settings → Reduced effects* turns it off.

### Dangerously fast

`Session.danger` goes from 0 at 137 km/h, which is a fast ride, to 1 at 194 km/h (`dangerFrom`, `dangerFull`). Everything that shows danger goes by it, except for the wind, which begins earlier. Beside it there is
`CameraRig.gain`, 0 to 1: how much faster he is than a moment ago. A slope that is pressed well shows in the wind within a second through it, at any speed:

- **The world gets bigger** (`Camera.ts`): the picture opens with his pace. Held upright he is, with his bicycle, about 40 of 390 pixels wide at 120 km/h, 38 at 140, 34 at 160
  and 30 from 190 on, and comes near again when he has been slow for a while. That leaves him three quarters of a second of road up to 210 km/h. It goes by the pace of a
  whole row of hills, and in a wide picture by less than half of the swing within one, so it does not pump. He stays off the left edge by 11 % of the width. Only a hole may ask for more.
- **A pressed slope brings a wide picture closer** (`keen`): by up to 12 % while the button is down on a falling road, so what he gains goes into the street and not into the size of
  the picture. It stops where he would have less than about 0.8 seconds of road in front of him. **A big jump opens it** (`soar`, from 2.2 metres of height on): the city gets wider under him until the road has him back.
- **The road tears away** (`MotionBlur.TORN`): its smear grows from 6 to about 10 art pixels, and what stands beside it stays clear.
- **The road itself streams** (`Slipstream.ts`): from 83 km/h on there are thin streaks on the asphalt, ahead of Sammy, where one looks, and
  behind him. They bend with every hill and rush past with the street, up to 250 km/h more and longer ones, and they grow with the picture as well (`onGlass`): whatever is painted
  into the street gets smaller when it opens, and he would look slower the faster he is. They are of a light tone of the road itself and never more than half opaque: faster is longer and more, not whiter. They lie between its
  two kerbs and nowhere else, and leave the painted line in the middle free (`ROWS`), so there is none on brick, earth, grass, a house or in a face. None over a hole, in the subway only on its own road, and none while he flies.
- **The number** for his speed goes from white over amber to red.
- **One art pixel of tremble** from 176 km/h, only while the wheels touch the road and only if *Reduced effects* are off.

In New York the camera rides behind Sammy, so everything rushes away from one point far ahead:

- The low sun on the road of New York is broken by worn streaks in the asphalt (`worn` in `street.frag.glsl`). They pass with the road, and so do its cracks, manholes and tyre marks (`years`).
- After rain, and a little at night, the road is a dark mirror. Everything that stands on the street is drawn once more upside down at half the size (`Renderer.drawMirror`; each quad knows the row on
  which it stands, `QuadBatch.stands`), and the road looks it up along a stretch towards us that gets longer the nearer it is, with a grain that passes with the road. Where water stands there is no stretch, so there
  one sees houses and sky with a clean edge. Not Sammy: he is always right above it and would flash up in every puddle, so he stays as soft there as on the road around it. Nothing of it is fixed to the glass. It costs two draw calls, and only where it is wet.
- The road is not smeared afterwards. `street.frag.glsl` works out each marking over the way it covers while the shutter is open, so a
  dash gets longer and paler, and nothing flickers.
- Houses, trees and lamps beside the road are drawn out away from that point by `rush.frag.glsl`, at most seven art pixels. The other
  riders, the people on the pavement and whatever lies on the road stay sharp.

On the hills nothing ever stops the picture. In New York a blow that Sammy deals or takes stops it for 0.06 seconds, and 0.08 when somebody
falls off, which reads as a hit; the ride itself comes out the same. The star and the bits that fly are at their full size in that very
picture. There is no slow motion anywhere: not in flights, not in falls, and not when the best jump comes round again behind the results. After a
fall Sammy leaps back to the road from wherever he came to rest (`src/player/Leap.ts`), so the picture never jumps. Nothing blinks: he is back when he sits on it and looks ahead.
**A hole swallows him** (`src/player/Plunge.ts`): he drops out of sight within 0.4 seconds, behind the stones or into the water, never in front of the earth beside it, and
something down there answers: dust and a clatter in the street, a wide splash in the cut by the water, a thin tall one from the bay under a bridge. After `holeSeconds` he and the bicycle come
flying up over the far edge, straight up first and forwards only above it, and 1.1 seconds after the fall he rides. The camera stays with the street meanwhile.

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
- **One sun a day.** The light of a place comes within seconds of the border, the sun does not (`sunAt` in `Lighting.ts`): it takes over exactly where it stood and wanders
  on over 400 m, all day from the right to the left. It sets behind the roofs before the night begins. So the places of a day need a sun further left than the place before (`sun` in their `hour`; `tests/sun.test.ts`).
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
  landings play notes of the chord that sounds at that moment, on the beat. A landing is heard at once; only its
  note waits, a tenth of a second at most.
- **One hears a row grow, and how big a deed was** (`Row`, `tune`). The note of a perfect landing is never lower than the one before, all the way up. It
  climbs by a plan, two octaves and a third in 23 landings, so there is something left at the twentieth. Up there it stays as near to the top as the chord allows, and never drops an octave. How *high* it is says how long the row is, how *full* it is what he has
  just done: a hop is a single note, one hill brings a second voice, two a deep warm one and a roll up to the note, three all of that at greater length. Nothing in it goes above the note, or
  the next one would sound like less. When everything counts five or ten times as much, a chord of three follows on the next beat. No two landings in a row have the same colour.
- **The bigger the deed, the bigger the answer**: hop, one hill, two hills, flip, three hills, double flip, new best. `listen.ts deeds:<stage>` flies them over and over and says how much
  louder it gets within 1.2 seconds of each.
- **The band holds its breath** (`HELD`) once he has a hill behind him and is still going to fly for a while: only its bass is left, and the wind. When his wheels touch, everybody is back on the next
  sixteenth, together with the note. Not on small jumps, and not again for fourteen seconds. It begins with the hill he has passed and not with the landing that comes, so it tells him nothing.
  If he falls out of it, they come in one over the other.
- **The best he has ever done** is felt for the last 300 m: a drum counts along, softly, and stops when it is passed (`approach`). In New York it is a roll over the last 150 m, and more and more people.
- **One deed, one sound.** A turn in the air, a wheel saved at the last moment (`saved`), a loop (`looped`) and what a ride on one wheel pays (`wheelie`) are never mistaken for one another, and whatever
  comes more than ten times a minute has several takes. When the button goes down on the road, the tyre bites (`bite`): short, low and hardly more than felt. A push at the right moment at the bottom of a
  valley (`push`) is one deep warm note of the chord.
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
  it (`story`). It is out of the way before the blow, not after it. Without that the limiter would have to do it, and one hears it breathe. From a fish, an umbrella and
  the trunk of a car it recoils twice as far (`smash`).
- **Every place has its note**, and the first one the highest (`mount`): whoever takes it back hears the same as the first time.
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
- **Flight has no weight.** On a big jump the bass goes away and comes back with the landing, unless the band is holding its breath: then the bass is all that stays.
- **The bicycle is felt more than heard.** Every push on a pedal has its own small sound, one foot like this and the other like that, and in a
  sprint he breathes along. The freewheel ticks while he rolls and never while he pushes (`push` and `crank` in `RideSound`). Seven kinds of
  ground sound different under the tyres; on Russian Hill one hears the cable that runs under the road.
- **One hears how fast he is, and whether a climb has taken any of it.** The soft wind from the file is full at 110 km/h. From 97 on (`FAST`) the wind of speed grows on
  top of it (`Gale.ts`: noise made on the spot, no file, and nothing runs while he is slow): louder, higher and more restless up to 205, with a jacket that flaps and
  tubes that howl once `Session.danger` says so. Where the notes of stars and landings are it leaves a gap. Over the top of a hill comes a single gust, and in the air there is only the wind.
  The tyres rise with the speed and know nothing of slopes. Nobody in New York gets to 97 km/h, so all of this belongs to the hills.
- **A landing goes on** (`land`): the harder and faster, the more there is behind it. A big soft drum on the root of the chord sinks and comes up again with the springs one sees, the
  tyres go down with it, and a gust carries him forwards. From 150 km/h on even a hop gets a second voice. The band leaves room for the wind then, and its drums step forward instead of holding back.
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
- **Each other button gets a quiet ring, once a ride at most, until he has really used it**, at a moment when it does him good: the boost at the foot of a hill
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
  he sees stars, the last one in the row trembles. On Sammy himself it is the helmet, which slips over one eye (`askew` in `SammyHead.ts`), and the front wheel, which shakes (`DIZZY` in `Animation.ts`).
- **One row of pips under the number, never two** (`combo` in `HUD.ts`): on the way up to ×5 they count towards the next step. A turn doubles the number and makes it pink, the points in the corner as well, and five pink pips say for how
  many landings (`HOT` in `GameConfig.ts`). Pink means that and nothing else, so the flashes of a new step are the color of paper. At ×5 without a turn there are no pips: there is nothing left to count.
- **The row goes on beyond ×5** for whoever has lost a helmet: ten pips count towards it (`goal` in `Session.ts`: thirty, then ninety more, then two hundred and seventy), and behind them stand the number it takes and a small helmet. While the pink ones are there,
  they step back. When a row breaks, the very number that stood there falls to pieces in front of everything else, no word comes for half a second, and then there is what is left of it (`shatter`, `SILENCE`).
- **One word for one thing**: a COMBO is the ×N over the road. How long the row was that made it is always so many IN A ROW: in the results under the highest ×N of the ride (`Scoring.highest`), in the album and in the trophies, which also say that a flip adds three.
- **Close to the best** the meters turn yellow and get a small red flag, the one of the results, from 300 m before it on (`metres`). It turns golden when he has passed it.
- **The helmet of the last ride** (`src/world/Finder.ts`): `lost` in the save says where that ride ended. Whoever has found it takes a place on the pavement 200 m before
  he gets there, clear of holes, signs, side routes and the flag of the best ride. `Session` owns the person, so the replay shows the same throw. As long as nobody can see
  them, the helmet and the meters to go stand at the edge of the picture.
- **Why he fell** stands in the results, in three or four words: too slow for the gap, landed uphill, held on uphill, one knock too many. During the ride nobody says it.
- **Words never cover the ride.** Everything that is said hangs in one place, high up in the sky and right under the multiplier: names,
  praise, news, one thing at a time and for about a second. On a phone held upright neither Sammy nor the road ever come up there, and in a
  wide picture it keeps beside the column he flies in. More important news replaces less important news, and a fall ends whatever is being
  said. What happens all the time has no word. Praise comes at the steps of a row (4, 6, 10, then every fifth perfect landing), a flight
  over one hill or over two is named once in a ride, and points are counted in the corner.
- **Praise is never swallowed** (`HUD.shout`): it is worth something in the moment in which it is earned. So the news makes room for a word at once,
  and comes back after it if nobody can have read it yet (`READ`). Only the one line of the very first ride stays until he has flown. A word leaves by sinking
  away in three small steps, for the pips are above it.
- **The name of a neighborhood comes once** (`arrival`): when he is down and the word for the landing is gone. It waits for a flight for 2.5 s at most (`PATIENCE`). Once it hangs there nothing drives it away: a word that
  falls into those seconds comes after it, or not at all if it would come later than it would have lasted (`WordStack.wait`). The number, its pips and the sound answer in any case.
- **The bigger the deed, the bigger the answer** (`Effects.onLand`), one for each and no two alike: nothing for a hop, a ring on the road for every hill he leaves out (`Rings.ts`), a raised
  fist after two and a pumping one after three, light that both wheels draw into the air while he turns over (`WheelLight.ts`), longer and thicker in the second turn, paper for a double, and a golden loop for a new best. Smaller still: from 15 metres on one wheel
  on, the wheel he sets down catches the light, and from 40 on both do; whoever has saved a wheel at the last moment breathes out; after a loop there is a little pink curl
  behind him. All of it is over within a second, before he flies again.
- **One sees how he landed**: light and with sparks (perfect), plain dust (good), brown clods and knees that give way (only just), stars (poor). What comes off a tyre never
  sinks into the road (`road` in `Particles.ts`), and sparks and stars fly behind him, never across him.
- **One sees that he let go at the right moment** (`Effects.onPush`): all of him stretches, and one stroke of light with a thin golden rim leaves the back wheel along the road, pointed where it began (`PushLight.ts`). A bar of gold would be one more line on the asphalt. Less than half exact, there is nothing.
- **All of this is measured** (`tests/phone.ts`, `tests/quiet.test.ts`, `tests/touch.test.ts`): a phone without its glass plays whole rides with a late thumb and
  writes down every word that is printed.

## Two rides

`src/game/GameModes.ts`

A trophy can have further steps (`more` in `src/systems/Progression.ts`). In the save each step has a name of its own, `haul`, `haul#2`, `haul#3`, and only the next one
can be won. The shelf counts trophies, not steps.

A ride over the hills brings three trophies at most and one step of each (`TROPHIES`, `give`): two of them on the way, and the best of what is left at its end (`reward`). What puts something into the
locker goes first, then what is new on the shelf. Whatever was earned beyond that needs no list of its own: the totals and the best of all rides are in the save, so what they are enough for
(`earned`) and nobody has been given yet comes with the next rides, one at a time, as soon as one brings nothing by itself. Trophies that are younger than somebody's rides come the same way. A ride
in which nobody has pressed anything (`touched` in `Session.ts`) brings none.

After a ride the results name the goal it came closest to (`nearest`). One that has been named after one of the last three rides lets another go first, unless this ride has brought it a tenth
closer (`NAMED`, `CLOSER`), and what is up to the city alone, how many cabs come by, is never named at all (`luck`). A ride that falls short of the best by less than 15 % says by how much. One that has more points than any other gets the
same yellow plaque as the furthest one, with points on it instead of meters (`points` in `RideOutcome`): there is only ever one of them, and meters go first. The best one of the
day says so (`today`), and a number in the small print that is higher than ever before is yellow (`record`).

**Every neighborhood has a best of its own** (`src/systems/Places.ts`, `places` in the save), one of four things that suits the place: the longest jump, the highest one, the longest row, the top
speed. `Session.marks` collects them during a ride. The results say one of them at most, the one furthest above its old best, or one that was missed by less than 5 %. They say nothing if there is a trophy to
show, nor if the small print says it already, nor of a place where he has never been before.

There used to be more rides. A trophy that nobody can win any more (`old` in `src/systems/Progression.ts`) shows only where it has been won. What it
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
