# How the bike rides

Everything about the feel of the ride is in three small files:

| File | What is in it |
| --- | --- |
| [`src/physics/PhysicsConfig.ts`](../src/physics/PhysicsConfig.ts) | every number, with its slider range and a line of explanation |
| [`src/physics/BicyclePhysics.ts`](../src/physics/BicyclePhysics.ts) | the bike: ground, air, landing, loop, crash |
| [`src/physics/TerrainPhysics.ts`](../src/physics/TerrainPhysics.ts) | the road as a curve: height, slope and curvature at any point |

Press **T** while `npm run dev` is running to open the tuning desk. It has a slider for every value below, changes the
ride you are on, and its *Copy changes* button puts what you moved on the clipboard, ready to paste into
`PHYSICS_DEFAULTS`. The desk is not part of a production build.

## One step

The simulation runs at a fixed 120 steps a second, whatever the screen does. The picture is drawn between the last two
steps, so 60, 90 and 144 Hz screens all show the same ride. The tests ride the same course at 30, 60 and 144 frames a
second and compare the result.

**On the road** the bike is two wheel contacts 1.75 m apart with a centre of mass 1.15 m above the line between them.
Each contact asks the road for its own tangent and normal; the chassis angle follows from both. Speed runs along the
slope, and **what a slope has given him, he keeps**: with the button up a hill gives and takes what a real one would (`rollGravity`),
so at 100 km/h a climb costs a tenth of them and not most, and what a good dive has given carries over the next hill. Whoever only lets it roll sits up and gets little from a slope (`coastGain`), and the
next climb takes it back: he crosses the crests at twenty. Holding the button makes the pull of a descent nearly four times as strong
(`diveSlopeGain`), and that is where speed comes from. Uphill the same weight works against him: whoever still holds on after the first
sixth of a second of a climb (`climbGrace`) presses his tyres flat into the hill and loses a share of his speed with every metre of height
(`climbPress`). All presses on one and the same climb count together, so tapping is no way around it. One sees it in the dust, the flat
tyres and the deep knees (`burden`). His legs feel it sooner than his wheels: from the bottom of the valley on, every metre that he runs up into the
hill with the button down adds to what shakes him, a little at once and all of it after a third of a second (`climbJolt`). After half a second
it is over (`WEARY`), and he is only slow. When it is too much (`climbStrain`) they give in. So nobody has to be exact, and yet a hundredth of a second sooner is always a little better. While he presses, his wheels stay down over every crest, and only an edge
takes them off the road. Down with the button, up without it: that is the rhythm, and holding on all the time is the
slowest and shortest way to ride.

**The push.** Whoever lets go right in the bottom of the valley pushes off with the hill and rolls out of it up to 6 % faster (`pushGain`). It is all there at
the lowest point, half of it is left 0.025 s to either side (`pushSeconds`), and beyond that there is nothing at all, nothing to be felt and nothing to be heard: either he has hit it or he has not.
It takes a slope of four metres with the button down (`DEEP`). Whoever is not exact loses nothing: a beginner hits it once or twice a minute, a casual thumb every
quarter of a minute, and one that is always within a few hundredths of a second becomes 5 % faster. The simulation tells it as `onPush`, with 0.5 to 1, and 1 for exact.

**The wind** is the only other thing that slows him: `wind` times the speed squared, the same uphill, downhill and in flight. There is no
top speed and no hidden brake. At 100 km/h the wind is a breeze and at 200 a wall, so how fast he gets is up to the hill and to whoever
holds the button. Whoever stops diving is back at an easy pace after three or four hills.

**Leaving the road** is not a rule but a result: when the road curves away faster than a falling bike would, the wheels
come off and the flight goes on in exactly the direction the bike already had. That is why speed over a crest is
everything. They stay down where they would be up for a hundredth of a second only (`clears`), and while his legs still take a landing: whoever
comes down just in front of a crest rolls over it, and is not thrown into the hill behind it as well. He leaves the road in the pose in which
one has seen him on it. And a crest that he only brushes, with less than two pixels of air under him, is not told to anybody: no dust, no
sound, no landing (`flies`). Letting go of the button on level or rising ground adds a small hop: a tap gives a small one, a fifth of a
second a full one. Letting go up to 0.12 s after the wheels have left a lip still counts (`lipGrace`).

**In the air** there is only gravity, the same wind, and `diveGravity` while the button is held. The bike turns by itself
to face the way it is falling (`alignStiffness`), unless the player leans.

**A press means down**, at once and with everything, over a hill, a street or a hole, and in the middle of a flip as well (`pull`). Whoever is late
comes down in the face of the next hill, and feels it.

**Over the hills.** Sammy rides a bicycle, not a bird. In the air he is heavier than on the road (`gravity` against `rollGravity`), so a
flight is over soon: most last between half a second and a second and a half, and hardly any two. Lighter than this he would hover,
and heavier he would not get anywhere. It is no engine either, nor is a dive: a metre up or down is
worth the same speed up there as on wheels (`worth`). And a landing is as hard as the way down from the highest point of the flight, with
the weight he has on the road (`fallen`): a press sets him down sooner, and the lower he still is, the softer. With enough speed he
sails over the next hill all the same. That is something special, it counts as a landing in the chain, and
the camera opens up until the place where he will come down is in the picture. Over two low hills at once takes 130 km/h: a beginner
does it once or twice in a minute, somebody who strings several good dives together five times, and three are a rare gift.

**On one wheel.** Leaning back on the road pulls the front wheel up, leaning forward lifts the back one. The bike turns round the axle of
the wheel that stays down, and that wheel stays exactly on the road. A spring (`tipStiffness`) brings it to its angle, 42° back or 31°
forward, a little less on a climb and a little more on a descent; the first pixel moves in the very next picture and the wheel stands after
a third of a second. For the first 0.7 s (`tipGrace`) nothing can go wrong. Whoever holds on after that slowly goes over (`tipDrift`) and
falls, after not quite three seconds in all; letting go for a fifth of a second catches it, up to the last moment. Let go for good, and the
wheel drops onto the road within a quarter of a second. A bump or a hop in between forgives nothing: as long as it does not lift him by more
than half a metre (`BUMP`) it belongs to the road, the wheel stays up, and the clock runs on up there, three quarters as fast. A real jump
is another matter: there the same button turns him over. A wheel that has been up for a third of a second (`RIDES`) is a wheelie and not the beginning of a flip: it swings on only when he
really is half a metre up, so there is time to let go. So whoever never lets go falls, after not quite three seconds on the road or on the first big
jump, whichever comes first. Riding on one wheel costs a little speed all the while (`wheelDrag`) and pays in points and in boost. A meter is worth 5 points
on the back wheel and 8 on the front one, times 1 + 75 × `teeter`² (`NERVE`), where `teeter` is how close he is to going over, from 0 to 1: letting go
every 1.35 s brings 11 points a meter, holding on for 2.2 s between 24 and 36. Every
meter fills 0.6 % of the tank on the back wheel and 0.9 % on the front one (`BOOST_FROM` in `src/game/GameConfig.ts`). A boost burns more
than that at any speed, so nobody can boost for ever. A rider who never leans feels nothing of all this: the ride is the same to the last
digit.

**After a fall** he does not crawl. He gets up at 8 m/s, stands on the pedals and is back at 50 km/h in less than two seconds, on the
flat and uphill, with the button held or not (`spurtAccel`, `spurtSpeed`), until the road goes down again.

**Every fall that ends on the road** (`src/physics/Tumble.ts`) keeps the speed he had. Too far back, and the bike shoots out from under him: he
lands on the seat of his trousers and slides along behind it. Too far forward, or a landing that throws him, and he goes over the handlebars, rolls
once, or twice above 19 m/s, and the bike turns over behind him. How far they get depends on the speed: about 3 m at 12 m/s, 5 at
60 km/h, 11 at 100 and 25 at 150. Above 100 km/h (`swift`) the way grows and the height does not: he flies stretched out, touches the
road two or three times, rolls and slides on, sitting. The way
along the road is known from the first moment and slows down softly; the height is counted from the road under each of them. So
neither can sink into a hill; over a crest they leave the road for a moment (`LIFT`), never by more than 1.6 m. Both stop in front of a
hole, harder if they have to, but from the speed they had. After `crashSeconds` (1.15) he rides again, where he came to rest, and after
the longest slides up to `slideSeconds` (0.35) later. The metres he slides do not count (`slid` in `Session.ts`), and the flag of the best
ride moves on by as many. Only a fall into a hole is another matter (`stepCrash`): there he hangs for a moment (`HANGS`) and
drops out of sight, and after `holeSeconds` (0.6) he rides again behind it.

**In the air a lean turns him over for as long as it lasts** (`turn`). Nothing decides for him, and no flip is promised: the button
goes down and he turns, back or front, within a twentieth of a second, on every jump that lifts him by more than half a metre. He does not have to be up there yet: over a round crest the road falls away slowly, so what counts is where
his flight will have taken him in a quarter of a second (`turnAhead`, `soars`). It comes up, and
the turn begins to run out just as quickly. He comes down as he is. At the lip the turn begins out of the wheel that is already up, and the meters ridden on
it are paid. Somebody who lets go within the first tenth of a second has not begun anything: he lies level along his way.

**It has one pace,** `spinCalm`, back and front, however long the flight is, and he swings into it within a tenth of a second (`spinUp`). For one turn
that takes about three quarters of a second of holding. Whoever is as good as round, seen from his flight path, and still holds on (`MORE`) wants
another one: he pulls himself in (`tuck`), is small after 0.15 s and turns a quarter quicker (`spinTuck`). To the front he does so not quite a tenth of a second sooner, because
two turns that way are a quarter of a turn longer: at the lip his nose points up, and where he lands it points down. Two turns take about a second and a third
of holding.

**When he lets go** he opens up, and his nose follows his way through the air again, the shorter way round. After more than half a turn that means that
he comes round, over about a quarter of a turn, and before it that he swings back. A new press turns him again at any time, the same way or
the other one. What is as good as round by then counts, whatever comes after it.

There is no smallest jump for a flip, only one that is too short: below about 0.8 seconds nobody gets round. So it stays something a rider could do. Over the hole in the bridge
at 50 km/h he is halfway when the road comes. How long one may hold, from the lip on, and land well (and how long if a rough landing will do as well), on a level road:

| Seconds in the air | One back | One front | Two back | Two front |
| --- | --- | --- | --- | --- |
| 0.9 | 0.59–0.82 (0.46–0.85) | 0.62–0.80 (0.47–0.84) | | |
| 1.0 | 0.46–0.87 (0.43–0.92) | 0.48–0.83 (0.43–0.90) | | |
| 1.2 | 0.43–0.88 (0.43–0.93) | 0.42–0.85 (0.42–0.92) | | |
| 1.5 | 0.44–0.96 (0.44–1.00) | 0.40–0.97 (0.40–1.00) | 1.31–1.42 (1.18–1.44) | 1.32–1.34 (1.17–1.41) |
| 1.7 | 0.45–1.02 (0.45–1.06) | 0.39–1.02 (0.39–1.05) | 1.12–1.47 (1.10–1.53) | 1.15–1.42 (1.12–1.49) |

Off the lip of a hill a backflip is easier, because the nose is up already, and a frontflip a little harder.

**The landing looks at the turning, too.** The wheel that touches first stops, and what is left of a turn carries him on over it, with the square of
its pace, as if he were askew by so much more (`swingTiltDeg`). At the full pace of a flip that is more than he can stand: whoever holds on until the road
comes falls, however straight he is at that moment. At half of it, it is a quarter, and a beautiful landing has hardly any of it left. From `roughTiltDeg` on
a flip comes down roughly: he stays on, but it counts for nothing. `tests/onewheel.test.ts` tries all this.

**Landing** splits the flight into the part along the slope and the part straight into it. A perfect landing keeps both. Any other one
keeps three quarters of what it had to turn (`landingKeep`), so none of them ever stops him. What goes into the road goes into his legs
first, and what they cannot take shakes him. **The price of a bad landing is danger, not a standstill.**

| Landing | When | What happens |
| --- | --- | --- |
| **Perfect** | downhill, at least 0.3 s in the air and 0.9 m above the road (`perfectMinHeight`), flight path within 12° of the slope (27° with the button held, or let go less than 0.1 s before: bent knees soak up the difference) | all of the speed comes back, plus 3–6 % |
| **Good** | within 30° | a little slower, and the row of good landings goes on |
| **OK** | anything in between | a little slower |
| **Poor** | clearly more than 9.7 m/s straight into the road (`shakeImpact`) | it shakes him: the combo ends (half of it stays if he had turned a flip, `KEPT`) and Sammy wobbles for a second, or until his next clean landing |
| **Crash** | more than 23.8 m/s straight into the road (`crashImpact`), upside down or still turning, or one knock too many (see below) | a spill |

**The faster, the harder.** A knock counts as energy does, with the square of its speed (`hardness` in `BicyclePhysics.ts`). The same careless
landing, 25° off the road, is nothing at 80 km/h, shakes him at 130 and throws him a little above 200.

**The longer the flight, the harder.** His whole weight is there after 0.9 seconds in the air (`hopSeconds`). After half of that a knock counts a third as much, and after a hop of
two tenths of a second a tenth. Whoever dives at once hops from slope to slope and lands more often, so without this he fell sooner than somebody who was late.

It is the same for everybody, on the first ride and on the hundredth.

**Knocks add up** (`shaken` in `BicyclePhysics.ts`). Every one stays with
him for a while (`calmSeconds`: the heaviest for half a minute). From seven tenths on he sees stars, his helmet sits askew and his front wheel shakes (`dizzy`):
that is the only warning there is, and it always means the same. The next hard landing, one that ends a combo, throws him, but never before he has seen the stars for a moment
(`warnSeconds`). A small knock adds up like any other, and it is never the one that throws him. Whoever keeps pressing on up a hill is thrown when the measure is full.
A perfect landing after a flight of four metres takes half of all of it away (`calmPerfect`), one after a hop nothing, so
whoever flies well hardly ever gets that far.

**The way back** (`goal` in `Session.ts`). Only a row of good landings brings a helmet back, or the letter carrier with the one from the last ride. The first of a ride takes a row of thirty
(`mendRow` in `GameConfig.ts`; each turn of a flip counts for three, `TURN_ROW`, and a perfect landing after a boost lit on the ramp for two, `SHOT`), the next one ninety more, the one after that two hundred and seventy more, for everybody alike, and as long
as one is missing the number behind the yellow pips says where. A golden bell is worth ten in the row (`BELL_ROW`), a double flip six and many points, and neither is a helmet. That is
why the metres tell how well somebody rides. With simulated thumbs the middle ride is
1 km long for whoever never lets go or never presses, 4 to 5 km for a beginner who is often late, 5 to 9 km for somebody with a casual thumb, and 8 to 10 km after a week.

**Further on, faster and steeper.** From the fourth neighborhood on the clock of the ride runs a little quicker, 4 % by the end of the first lap and 30 % by the end of the second. There it stays
(`paceAt` in `src/game/Difficulty.ts`): any more, and a flip would be a blur. What ends the ride of somebody good is the road. `curveDifficulty` goes on rising until the middle of the third lap, and in
the second one the long slopes lose most of the room that they have to come down in (`plunge` in `src/world/TerrainGenerator.ts`). So nobody rides for ever, and nobody has to stop because it does not
end: with simulated thumbs a beginner's ride takes about three minutes, a casual one or one after a week between three and five, that of a master six or seven, and one in ten or so of those more than eight.

**Taxis and awnings** throw Sammy upwards, wherever he meets them, and leave the way forward alone. They give way: only how deep he falls on one can be
too much for him, and not how fast he runs into its front. Whoever presses is not thrown and rolls over it.

**Collisions** compare which side of the road both ends of a step are on, so nothing can pass through it at any speed.
Platforms (scaffolds, rooftops, taxis, awnings) are solid from above only.

**Suspension** is two springs that are only there to be seen and heard. They squash, they bob, they never change the
speed. That keeps the ride predictable.

## The road

The road is a chain of quintic Hermite curves. Neighbours share height, slope *and* curvature, so there is no kink a
wheel could catch on. The generator joins rows of hills with hand-made pieces: ramps, stations, scaffolds, loops, and the
signature moment of each neighborhood.

**Every neighborhood is one wave** (`swell` in `src/world/TerrainGenerator.ts`). It opens wide and easy (`arrive`), its hills grow and get steeper up to the end (`SWELL`, `STEEPER`), and the
biggest one of all stands right before the next place begins (`crown`), or the moment the place is known for. Before it the road is quiet: one long slope of 24 m, some three seconds, and nothing to jump
over. Then comes the longest flight of the place (`kick`): off a crisp ramp, over the border and a shallow dip, and over the first crest of the next place, 43 m on, down its long slope. With low hills in that dip
everybody would land in it, and with the slope right behind the ramp as well. No ramp behind a long slope is steeper than 29° (`FLAT`), because nowhere is he faster: he flies far, and not as high as a
bird. Off the last ramp nine of ten flights stay below 14 m. From one neighborhood to the next the hills grow as well. What they are made of is different everywhere (`mix` in `src/world/Stages.ts`): blocks with a flat crossing between them on Russian Hill, a long swell on the
bridge, short rollers in the park, stairs in Haight-Ashbury and Chinatown, deep valleys on Twin Peaks.

**A row of hills** (`leap` in `src/world/TerrainGenerator.ts`) is one long slope to dive down, a ramp not half as high and with a crisp edge to shoot
up, and one, two or three low hills behind it, each a little lower than the last. The last one only lets him go and does not kick him up, and rows
of three get steeper as the ride goes on. Then the next long
slope begins: a good place to come down on. The slope gives more than the ramp and all the low hills take, so
every dive makes Sammy faster, and nobody is stuck at a speed that is too low for the next row. `node tools/hills.ts` tries out
every crest of every place: how fast he has to be for one hill and for two, and how soon he is that fast again after a mistake. No two rows are
alike, except on the Bay Bridge (`spans`): there they come one like the other, and the ride has a beat.

**Somebody's first three rides** always begin alike (`opening`, same file), on Russian Hill: a steep street, a crossing, and the next one falls away behind it. Whoever dives and
lets go somewhere near the bottom is in the air after five and a half seconds, for 1.4 s and five metres high, and two seconds later for 1.6 s and up to eight. A quarter of a second
late, and both are a little lower. Then an easy climb, a ramp and a rank of cabs. Whoever only holds on stays on the road, and falls after 16 to 19 s; whoever presses nothing rolls through it all.
From the fourth ride on nobody needs that any more: he comes rolling in with 50 km/h (`rollSpeed`), down a slope that is there at once (`STARTS`), and is in the air after three and a half seconds.

**A hole** (`gap`, same file) lies behind the longest and gentlest slope there is, 21 to 23° and some 45 m long, and before that slope the
road hardly falls at all for 25 m. Whoever shoots over the crest before them comes down on one of the two, from any height and at any speed.
On the ramp in front of the hole he would lose the speed he needs, with nothing left to do about it, and one flight too many would cost a
helmet (`tests/terrain.test.ts` tries it before every hole of a lap). The sign stands on the crest, some three seconds before the
edge. The first ones are five meters wide: one dive on the way is enough, but whoever only lets it roll
falls in. For the first three kilometers they grow to half of what one good dive gives, and there is hardly one wider than eleven. The slope behind each of them is
gentle and long, so whoever comes over it at full speed still finds road to come down on.
Two of them lie in the first neighborhood, one at the start of the second, and one in the first half of most of the others, except on somebody's first three rides: there the first neighborhood has only one. A moment before the sign comes into the picture the camera begins to make room, over all the time
there is, until the hole and what lies behind it are in the picture 1.1 s before the edge. It holds still up to there, and closes in three seconds while he flies (`makeRoom` in `Camera.ts`).
He has fallen in when he is 7 m down, or in the water of the lake. Out of a pit he is back after `holeSeconds`, before he has dropped out
of the picture. A lake carries him: he comes up beside his bicycle, helmet first.

**A loop** takes whoever comes at `minSpeed` or more all the way round, and never slower than 9 m/s. In the hills everybody else rides on
past its foot.

Nothing on the road can hurt Sammy. Only a bad landing, going over on one wheel, or falling into a hole can. A test rides 140 km
with three kinds of thumbs: whoever never leans never goes over, never loses speed at one blow, and falls out of the air, or because he pressed on and on up a hill.

A scout rides every meter before the player gets there. It is the same bike with a simulated thumb, and it leaves the stars
along the line it really flew, so every star can be reached and shows how the hill wants to be taken. The tests count how
often it falls.

## Starting points and what they became

The ride began with these values. This is what has become of them:

| Value | At first | Now | Why |
| --- | ---: | ---: | --- |
| Gravity | 22 m/s² | 27.5 | in the air only: with less he flew like a bird, and with 36 he was a stone that no speed could carry over two hills. On wheels it is the real one, 9.8 |
| Diving gravity | 2.4× | 5.5× | a press has to be felt at once |
| Starting speed | 7 m/s | 7 | |
| Minimum speed | 4 m/s | 5.5 | uphill as well, where Sammy stands on the pedals. With 4 m/s a beginner crawled for up to eight seconds after a missed landing |
| Cruising speed | 12 m/s | 9 | as fast as pedalling alone gets him. All the rest comes from the hills |
| High speed | 20 m/s | 20 | |
| Maximum speed | 32 m/s | none | the wind alone slows him down (`wind`) |
| Rolling resistance | low | 0.035 | |
| Perfect angle | 12° | 12° | plus 15° while the button is held, because a dive arrives a little steeper than the hill. The autopilot lands 84 % of its flights perfectly without that, and 93 % with it |
| Perfect bonus | 3–6 % | 3–6 % | |
| Physics rate | 120 Hz | 120 | |

## All values

Written by `npm run docs` from the source.

<!-- values -->

### Gravity

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `gravity` | 27.5 | 10 to 60 | m/s². In the air. Far more than the real one, or he would fly like a bird at this speed. |
| `diveGravity` | 5.5 | 1 to 6 | Gravity multiplier in the air while the button is held. It sets him down at once, and holds the wheels on the road over every bump. The landing is no harder for it. |
| `rollGravity` | 9.8 | 4 to 30 | m/s². What a metre up or down takes and gives, on wheels and in the air: the real one. The stronger one above only says how soon he is down again. |
| `diveSlopeGain` | 3.7 | 1 to 8 | How many times harder a held button pulls down a hill when the wheels are down. This is where speed comes from. |
| `climbGrace` | 0.17 | 0 to 1 | Seconds into a climb in which a button that is still held costs no speed. After twice as long it costs everything it can. |
| `coastGain` | 0.6 | 0 to 1 | Share of a slope that he gets without holding the button: he sits up and lets it roll. Speed is there for whoever dives. |
| `climbPress` | 0.11 | 0 to 0.4 | Share of his speed that every metre of a climb takes from somebody who goes on holding: he presses the tyres flat into the hill. |
| `climbStrain` | 7 | 2 to 40 | Metres. When he has pressed himself so far up into the hills his legs give in. Between them he recovers. |
| `climbJolt` | 0.32 | 0.05 to 1 | Seconds into a climb after which a button that is still held goes into his legs with everything. It begins at the bottom of the valley, so the later he lets go, the more it shakes him. |
| `terminalFall` | 36 | 15 to 80 | m/s. Fastest Sammy can drop, so that one can follow him down. |

### Speed

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `pushGain` | 0.06 | 0 to 0.15 | Share of his speed that he gains by letting go exactly at the bottom of a valley. |
| `pushSeconds` | 0.05 | 0.01 to 0.2 | Seconds before and after the bottom at which nothing would be left of that push. Below half of it there is none at all, and whoever is not exact loses nothing. |
| `startSpeed` | 7 | 0 to 20 | m/s at the start of the first rides, which begin on the hand-made opening. |
| `rollSpeed` | 14 | 0 to 25 | m/s at the start of every ride after them: he comes rolling in, and the first jump is there at once. |
| `minSpeed` | 5.5 | 1 to 10 | m/s. Sammy never rides slower than this. |
| `climbSpeed` | 5.5 | 2 to 12 | m/s Sammy can hold on a climb by standing on the pedals. |
| `cruiseSpeed` | 9 | 5 to 20 | m/s. Pedalling alone gets this fast on the flat. |
| `highSpeed` | 20 | 10 to 30 | m/s where the camera, wind and music treat Sammy as going fast. |
| `dangerFrom` | 38 | 15 to 60 | m/s, as one sees them, from which on picture, sound and Sammy begin to say that this is too fast for a bicycle. |
| `dangerFull` | 54 | 20 to 80 | m/s at which they say it as loudly as they can. |

### Power

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `pedalAccel` | 5 | 0 to 15 | m/s² from a standstill, fading to zero at cruise speed. |
| `climbAccel` | 20 | 0 to 25 | m/s² of extra push below climb speed. |
| `spurtSpeed` | 20 | 5 to 25 | m/s. After a fall he stands on the pedals and gets this fast, uphill as well, until the road goes down again. |
| `spurtAccel` | 24 | 0 to 40 | m/s² from a standstill, fading to zero at that speed. |
| `boostAccel` | 10 | 0 to 40 | m/s² while boosting. |
| `boostDrain` | 0.55 | 0.1 to 2 | Share of the meter used per second. |
| `boostStart` | 0.06 | 0 to 0.5 | How full the meter has to be before a boost lights up. |

### Drag

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `rollingResistance` | 0.035 | 0 to 0.1 | Coefficient times gravity. |
| `wind` | 0.0031 | 0 to 0.02 | Times the speed squared: the same uphill, downhill and in flight. Nothing else says how fast he can get. |

### Landing

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `perfectAngleDeg` | 12 | 2 to 30 | Largest gap between flight path and slope that still counts as perfect. |
| `perfectDiveDeg` | 15 | 0 to 30 | Added to the perfect angle while the button is held: bent knees soak up the difference. |
| `perfectBonusMin` | 0.03 | 0 to 0.2 | Speed gained at the edge of the tolerance. |
| `perfectBonusMax` | 0.06 | 0 to 0.2 | Speed gained by an exact match. |
| `perfectMinAirtime` | 0.3 | 0 to 1 | Seconds in the air before a landing can be perfect. |
| `perfectMinHeight` | 0.9 | 0 to 3 | Metres of air there have to be under the wheels before a landing can be perfect. |
| `perfectMinSlopeDeg` | 4 | 0 to 20 | How far downhill the ground must point. |
| `goodAngleDeg` | 30 | 5 to 45 | Landings inside this keep most of their speed. |
| `goodDiveDeg` | 8 | 0 to 30 | Added to the good angle on a downhill while the button is held. |
| `landingKeep` | 0.75 | 0 to 1 | Share of the speed into the road that rolls on, whenever a landing is not perfect. The legs take the rest. |
| `softImpact` | 8 | 0 to 20 | m/s straight into the ground that costs nothing at all: a little hop on a climb. |
| `roughTiltDeg` | 43 | 5 to 90 | Degrees between bicycle and road from which on a flip comes down roughly: he stays on, but it counts for nothing, and the chain is gone. |
| `swingTiltDeg` | 80 | 0 to 150 | Whoever touches the road while he is still turning at the pace of a flip comes down as if he were so much more askew, and at half of it a quarter of that. More than the crash tilt: nobody who holds on until the road comes stays on. |
| `crouchGrace` | 0.1 | 0 to 0.3 | Seconds after letting go in which a landing still counts as crouched. |

### Crash

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `shakeImpact` | 9.7 | 5 to 40 | m/s straight into the ground that his legs can take. What is more than that shakes him. |
| `crashImpact` | 23.8 | 10 to 60 | m/s straight into the ground that throw him at once. |
| `hopSeconds` | 0.9 | 0.1 to 2 | Seconds in the air after which he comes down with his whole weight. Half of that shakes him a third as much, and a hop next to nothing. |
| `crashTiltDeg` | 78 | 30 to 150 | Bike angle away from the ground that ends in a crash. |
| `wobbleSeconds` | 1 | 0 to 5 | Seconds that one sees him wobble after a poor landing. |
| `calmSeconds` | 28 | 0.5 to 60 | Seconds until somebody who was all but thrown is himself again. |
| `warnSeconds` | 0.6 | 0 to 3 | Seconds he has to have seen stars before the next hard landing throws him. |
| `calmPerfect` | 0.5 | 0 to 1 | How much of the shaking a perfect landing takes away, of the 1 that throws him. That is after a flight of four meters; a hop takes nothing away. |

### Hop

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `hopMin` | 4.6 | 0 to 12 | m/s off the ground from a quick tap. |
| `hopMax` | 9.4 | 0 to 15 | m/s off the ground from a full crouch. |
| `hopLoadTime` | 0.2 | 0.05 to 1 | Seconds of crouch for a full hop. |
| `hopMaxSlopeDeg` | 9 | 0 to 40 | Letting go on anything steeper, up or down, rolls instead of hopping: a ramp throws him high enough. |
| `lipGrace` | 0.12 | 0 to 0.3 | Seconds after leaving a lip in which letting go still hops. |

### Air

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `spinUp` | 10 | 2 to 40 | Per second. How soon he turns at his pace: at 10 most of it is there after a tenth of a second. |
| `spinCalm` | 8.4 | 2 to 16 | rad/s. So quickly he turns as long as a wheel button is down in the air, back and front. |
| `spinTuck` | 10.6 | 2 to 16 | rad/s. So quickly he turns once he is as good as round, still holds on and has pulled himself in: that is how two turns fit into one jump. |
| `turnAhead` | 0.25 | 0 to 0.5 | Seconds. If he is going to be half a metre off the road by then, it is a jump, and a wheel button turns him at once. Anything less belongs to the road. |
| `alignStiffness` | 46 | 0 to 150 | How strongly the bike follows its flight path. |
| `alignDamping` | 9.5 | 0 to 30 | Stops the bike rocking. |
| `groundAlign` | 26 | 5 to 80 | How fast the bike lies down onto a slope. |
| `bounceMax` | 13 | 9.5 to 25 | m/s. Strongest push off a taxi or an awning. |

### One wheel

| Value | Default | Slider | What it does |
| --- | ---: | --- | --- |
| `wheelieAngleDeg` | 42 | 10 to 60 | How far the front wheel comes up while leaning back on level road. |
| `noseAngleDeg` | 31 | 10 to 60 | How far the back wheel comes up while leaning forward on level road. |
| `tipSlope` | 0.4 | 0 to 1 | Share of the slope taken off the angle: on a climb a wheelie needs less, on a descent more. |
| `tipStiffness` | 95 | 20 to 250 | How hard Sammy pulls the bike up onto one wheel. |
| `tipDamping` | 13 | 0 to 40 | How soon it stops swaying up there. |
| `tipFall` | 24 | 5 to 80 | rad/s² with which the raised wheel falls back onto the road. |
| `tipGrace` | 0.7 | 0 to 10 | Seconds he stays up there without a thought. After that the bike slowly goes on over, until he lets go for a moment and catches it. |
| `tipDrift` | 18 | 0 to 60 | Degrees per second it goes on over after that. |
| `wheelDrag` | 1.5 | 0 to 10 | m/s² of speed it costs to ride on one wheel. |
| `wheelieOverDeg` | 76 | 45 to 90 | A wheelie steeper than this ends on his bottom. |
| `noseOverDeg` | 64 | 40 to 90 | Steeper than this on the front wheel, and he goes over the handlebars. |

<!-- /values -->
