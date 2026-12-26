# The ride out

Twelve bikes from a red light in Harlem down to the river, seen from behind. It is an ode to the people who take over an avenue
in the evening and ride it on one wheel, with the elbows of the old motorbike games and with baguettes in place of chains. Nobody gets
hurt: whoever is knocked off sits down on the road, looks surprised, and comes after the others.

This paper is for whoever wants to change it. The hills have their own rules, [PHYSICS.md](PHYSICS.md); nothing in here touches them.

## Who does what

| File | What is in it |
| --- | --- |
| [`src/rideout/Contract.ts`](../src/rideout/Contract.ts) | what rules, picture, drawings and sound have agreed on: the `Scene`, the riders and their poses, the names of all drawings |
| [`Evening.ts`](../src/rideout/Evening.ts) | what evening number so-and-so is like, and how much of a fight is in the air along the way |
| [`Course.ts`](../src/rideout/Course.ts) | the street: bends, hills, and what stands and lies on it |
| [`Traffic.ts`](../src/rideout/Traffic.ts) | cars: they keep their lane and their distance, go round what stands or lies there, brake, and open a door |
| [`Way.ts`](../src/rideout/Way.ts) | where one of the others rides to get past what is in front of him, and how fast he may go if he cannot |
| [`Body.ts`](../src/rideout/Body.ts) | one rider and his bicycle: swinging, staggering, falling, getting up |
| [`Rivals.ts`](../src/rideout/Rivals.ts) | the characters, where each of them sits tonight, and what they want |
| [`Weapons.ts`](../src/rideout/Weapons.ts) | what each thing in the hand does: how hard, how far, how often |
| [`Gags.ts`](../src/rideout/Gags.ts) | what becomes of whoever it hits: his way, what he looks like on it, and how long it takes |
| [`RideOut.ts`](../src/rideout/RideOut.ts) | the ride itself: steering, blows, back wheel, boost, ramps, places, the line |
| [`Pilot.ts`](../src/rideout/Pilot.ts) | thumbs of different skill, for tests and pictures |
| `view/` | the picture: `Lens` turns metres into pixels, `Layout` and `Walls` put up the city, `Movers` draws whoever and whatever moves, `Order` says who is painted over whom beside a car |
| [`src/game/Outing.ts`](../src/game/Outing.ts) | joins all of it to the rest of the game, and paints its sheet of drawings |
| [`src/ui/RideOutHud.ts`](../src/ui/RideOutHud.ts), [`AtTheRiver.ts`](../src/ui/AtTheRiver.ts) | what is written over the ride, and the board at the end |
| [`src/systems/AudioRideOut.ts`](../src/systems/AudioRideOut.ts), [`Arrangement.ts`](../src/systems/Arrangement.ts) | what all of this sounds like, and what the band plays tonight |
| `src/art/rideout/` | the drawings: `riders/`, `street/`, `things/` |

The rules know nothing of the screen. They fill a `Scene` 120 times a second and tell what happens (`Happening`: a blow, a pick-up, a
fall, the whole block); picture, display, sound and vibration listen. There is no clock and no dice in them but the number of the street,
so the same hands on the same street give the same ride to the last digit.

## An evening

Every ride is another street. What somebody gets better at is riding, not remembering. The ladder has a single number, the evening:
come in among the first so many and the next one opens, come in later and it is the same evening again, on another street.

| Evening | Goes on | Usual speed | |
| --- | --- | --- | --- |
| 1 | the first six | 60 km/h | Turbo leads, friends ride at the back, hardly anybody has something in his hand |
| 2 | the first six | 62 km/h | *Flying Night*: more planks |
| 3 | the first four | 64 km/h | *Fish Market*: everybody comes armed |
| 4 | the first three | 65 km/h | *One Wheel Night*: the boost fills faster, and the crew is up more often |
| 5 | the first two | 66 km/h | *Balloon Night* |
| 6 | only the first | 67 km/h | *Rush Hour*: more cars |
| 7 | only the first | 68 km/h | *Nana's Ride*: a plain one, and from now on they belong to somebody. Then the five come round again (`SPECIALS`) |
| 12 | only the first | 70 km/h | *Mr. Wall's Rush Hour*. Hits are nearly twice as hard as on the first evening |

So each of the first six evenings is one that nobody has seen yet. The hours differ too, from gold to moonlight after rain (`src/art/rideout/street/Hours.ts`).

**From the seventh on every evening belongs to somebody** (`HOSTS`). He waits right beside Sammy at the red light, with what he likes best in his hand; half of the
others have brought the same, half of the corners have it, and he is the one to beat at the river. Nana comes with umbrellas, Junior hands out linzers, then come the
chef with his bread, Frank with noodles, Liberty with fish, Mr. Wall with newspapers and Big Sound with water balloons. Seven of them and six kinds of evenings: the
same one comes round again after 42. All it takes on the screen is a name on the card, *Chef's Fish Market*.

Three rows of plain numbers say how hard an evening is: which places are good enough (`PLACES`, it stands on the card before every ride), how much faster than usual one has to
ride to be right at the front when the race begins (`TO_WIN`), and how fast the first of them ride the last stretch (`SPRINT`, from the eighth to the twelfth evening a little
more every time: `MORE`, `MOST`). What nobody can see coming is a fifth of a metre per second at most (`LUCK`).

**Nobody is helped in secret.** An evening is as hard as its number says, for everybody, however often it was lost before: nothing counts that, and old books that still
hold the number load without it (`Storage`). What he throws does not look for anybody, no arm grows, and nobody goes easier on whoever is having a bad evening. If an
evening is too hard, the numbers in `Evening.ts` are wrong, and they are changed for everybody.

The way is 2,200 m long, in four parts of 550 m: Harlem, the park, the square and 42nd Street, which runs straight into the sun. A ride takes
between 1:45 and 2:15 minutes. `heat` says how rough they are along the way: friends at the light, elbows after a hundred metres,
the wild middle on the square, and in the end it is a race.

### The street is always passable

`RideCourse.lay` puts something on the road every 38 to 56 m, at the place where Sammy is going to be when he gets there. It counts in seconds of
his ride, not in metres of road, as cars drive on while he comes closer. Two cars side by side always leave a way
through, and nothing stands behind a crest or a bend before he can see it (`hidden`). A car that brakes shows its lights first. Weapons lie
80 to 104 m apart in a mixed order that never repeats, and swap places at the last moment for something he does not hold already.

Cars do not drive through anything. When the street is laid, everything that lies where a car is going to drive before Sammy comes moves to the nearest free place
beside its lane (`RideCourse.clear`). Whatever is in their way all the same, because he rides slower or faster than anybody thought, they go round, or they brake and wait
(`Traffic.around`), and whoever has parked is just as much in their way. They stay on the side they have chosen: whoever changes his mind in the last moment drives right
through it. And nobody waits for ever: Sammy may be standing behind him, so after a while he goes on at a walk (`PATIENCE`). Only potholes they do not mind. A car stays
behind a slower one, stops for whoever lies on the road, and never comes into being where another one is.

### One set of rules

What is solid is solid for everybody: Sammy, the eleven others and the cars, near him or far ahead. And it is as wide as it is drawn: a rider needs 0.6 m from his middle to
the side of a car (`ELBOWS`), 0.95 m to whoever rides beside him (`SHOULDERS`), and 1.1 m to each side when he sits on the road with his bicycle next to him (`SITS`).

- **They see it coming.** `RideOut.survey` puts up everything that is in the way as blocks: cars with the door that is about to open, planks, cones, bags, barriers, holes,
  puddles, whoever lies there and whoever rides there. `look` (`Way.ts`) tries the edges of all of them and takes the cheapest: close to where he wants to go, close to
  where he is, close to what he had in mind before, and free for the next 2.4 s. If there is no way through he brakes and tucks in behind it.
- **Whoever does not see it coming runs into it**, and that is what blows are for. `squeeze` is for cars: over the roof, along the side, or into the boot (`bump`): there
  he sticks for a moment with both arms up (`SPLAT`), and slides down. A gap in which nobody fits, between two cars or between a car and the kerb, is as good as a wall
  (`shut`). `door` is a thin one, `stumble` is for whatever lies there: a cone flies off and takes some of his balance, whoever's it is. Among the others only somebody whom
  Sammy has sent there falls from it, and that counts as his. Whoever comes down right beside a car is off its side before he is on the road. Over a car is above its
  roof: whoever comes over the planks is thrown high enough for it, whoever is half a metre too low at most (`LIP`) still gets his wheels onto it and rides along the top,
  and whoever has been struck up there and comes in lower than that hits the car. Nobody goes through its upper half, and nobody comes down beside it where nobody
  fits.
- **Nobody goes down where there is no room to lie** (`tight`), between two cars or between a car and the kerb: such a blow leaves him just so on his bicycle, and the
  next one finds him outside.
- **Nobody goes down beside Sammy whom he has not struck.** Shoulder to shoulder he pushes, and they give way, without a star and without a fist. If there is a car then,
  they tuck in behind it (`PUSHED`), and so does everybody within three metres of him (`LOOKS_HIS`), where no blow among the others lands either. For a star right beside
  him looks like a blow of his, and whoever has not tapped wants to know why.
- **Nobody rides through anybody** (`apart`). Side by side they push each other away, whoever comes from right behind stays there and gives a push. For Sammy they make room
  before he is there; only if there are too many between him and the kerb he has to give way, too, and then he and whoever is at his other side share it.
- **Planks carry everybody**, and from the side they are a wall. Whatever they throw up comes down behind the car that is parked there (`kick`).
- **What is thrown stops at a car** (`stops`): a balloon bursts on it, a linzer drops behind it, and whoever comes past may have it.
- One touch is one `bump`, however long the two stay together, and one puddle is one `splash` for everybody who rides through it. Both say `who`, so that only
  what Sammy runs into shakes the picture and the phone.

`tests/rideout-solid.test.ts` rides fifteen evenings and looks at every pair in every picture. `insides` (`tests/rideout-solid.ts`) tells what was in what, where and how deep.

In the picture a car is long, and that matters as much as the rules: if one sees its flank, whoever rides along it is painted over it until he is past the bonnet
(`view/Order.ts`), and the lens never moves anybody into a car (`Movers.clear`).

## The thumb

- **Sliding** is steering: a metre for every 28 pixels, from wherever the thumb came down, and from its first pixel on. He leans over, swings across at 8 m/s at most
  (`SWINGS`), and never too far. The thumb may be a good two metres ahead of him, no more (`LEAD`). What it wants beyond that is not saved up for later, so a
  careless swipe is one lane, however long it was. The bars have a pixel of play (`PLAY`), and he holds still while a thumb only trembles.
- **A tap** swings what he holds, or shoves. It goes to the side where somebody is, as far as his arm and what is in it can be seen to reach, and he does not lean over for
  anybody. A tap 0.16 s too early still counts (`EARLY`). Whoever was in reach when he began to swing is hit unless he has got away by more than 0.4 m along the street or
  0.15 m across it in the tenth of a second until it comes down (`MEANT`). What looks like a miss is one.
- **What he throws goes straight on** (`Thrown`): up the street from where he is, 19 m/s faster than he rides, and to the side as fast as he was sliding at that moment. It
  comes down after 0.8 s, some 16 m ahead. It hits whoever is in its way, as wide as the two of them are drawn (`THROW`), or a car, and otherwise the street. So the
  thumb aims by steering: get behind somebody, then tap. With nobody in front it flies all the same, and beside somebody it is no blow with the empty hand.
- **He never strikes unless somebody means it.** What was a tap is decided as the finger is lifted, for each finger by itself. It is a clear tap if it took a quarter of
  a second at most and stayed within 3.5 pixels to the side, or if it was over within 0.185 s and rolled up or down rather than to the side (`TAP`). A hurried thumb also
  rolls to the side, up to 9 pixels, and looks just like a very short slide then: no rule tells the two apart by one touch alone, whatever it makes of the way, the time or
  the speed at the end. So the habits of the thumb decide. It may roll two pixels further to the side than its taps have rolled lately (`ROLL`), and not at all after five
  short slides without a clear tap, or after the very first one of a thumb he does not know yet (`SLIDE`). A slide of 6 to 26 pixels does not strike, 0 times in 5,000, and of a hurried thumb's taps 99 in 100 count as soon as he
  knows it, a hundredth of a second after they are lifted. In the outer 14 pixels of the glass lies the ball of the hand: from there one can only steer (`RIM` in `Input.ts`).
- **Pull down and hold**, and he goes up on the back wheel. It takes a third of a second, holds for two and a half, and then he goes over.
  2.6 s of it fill one of three cells.
- **Push up** spends a cell: 5.6 m/s more for a good second.
- A second finger may tap while the first one steers. If it slides, it steers as well, and if it is still there after the first one has gone, it has taken over.
  What is a tap, a pull or a push stands in [`src/systems/Thumb.ts`](../src/systems/Thumb.ts), which knows nothing of browsers and is tested by itself.
- Arrow keys or `A` `D`, `Space`, `↓` and `↑` do the same, and so does a gamepad: stick, south, east and west. A mouse is a thumb with its button down, and the
  other button is the push. It steers without a button, too: he goes where it points, and nothing of its way is lost.

**The whole block.** Whoever rides within 22 m sees him go up and follows, one after the other. Four of them together are the whole block, if at least two
have gone up after him: the street cheers and the boost is full. It takes at least twelve seconds until they can do it again, and it never happens
at the light, where all of them are up.

## At the red light

Nobody who waits for green is ever still (`Rival.waits`). Most of them have a foot on the road, two roll a little to the front and back again and put a foot down in between,
Turbo stands on the pedals and sways, and Nana rings her bell once. `Rider.waits` tells the picture who does what. At green all of them go, but nobody together with everybody: each of them has
seen it after so many hundredths of a second (`Character.late`), Turbo first and Liberty last, half a second after him.

The light is quicker for whoever starts over, and slower for somebody's very first ride (`WAITS`), who finds four things to read under his wheels there and nothing afterwards. The thumb
may slide Sammy over while he waits, but only up to his neighbour's elbow (`hold`): there nobody rides yet, so nobody can make room.

## The others

The biggest question of a race like this is where the others are. If they simply rode their own race, a good rider would be alone after a
minute and a beginner after ten seconds. So they are arranged round him:

- `earned` works out from the whole ride since the light (`form`, metres ahead of a good ride) how many of the eleven it deserves to have left behind. A good ride gets past
  each of them at a fixed point (`CAUGHT`), a better one sooner, a slow one later or not at all. Every metre counts the same, wherever it was won, and nothing is forgotten. A
  fall costs the time he lies there and nothing on top, and the one to beat can be passed as soon as somebody is fast enough.
- Each rival rides where that number puts him: the next ones to catch in loose groups of three or four a few metres ahead, those he has passed
  behind the picture. They get there with their own legs, never more than 3 m/s faster or slower than he is. Only where nobody can see them, 7 m behind him
  and more, may they hurry (`UNSEEN`, `CATCHES_UP`).
- Nobody rides away from him, and nobody ever stops for him. If he has fallen behind, the next three let it roll a little (`WAITS`) and look round for him with an arm in the
  air (`looks`), and as long as somebody is missing right in front of him, whoever is further ahead lets him come nearer (`LEFT`).
- Three seconds after the light the first one says hello, with something in the hand that can be taken away: whoever is nearest (`greet`).
- **They come to him.** Whoever has a blow to give back (`owes`), would like to have what he holds, or is just cheeky, rides up to him until handlebar is beside handlebar
  (`invite`, `visit`), as close as two of them can be without touching (`ARM`). From behind there is a bell first, from the front an arm in the air. He leans in, stays for two
  or three seconds, which is a swing or two and long enough for a thumb, and is off again: whoever has come from the front lets Sammy past, whoever has come from behind rides
  on past him (`goes`). One on each side at most, only if there is room for him (`roomAt`), and everybody else makes room for the two of them (`row`), so it is never a wall.
- Whoever has come for a fight lifts a hand after about a second, on later evenings after half of one (`SIZES_UP`): whoever is quicker gets the better of him. But nobody
  piles on: for some seconds after a blow only those may lift a hand who owe him one (`MERCY`), everybody else shows what he can do on one wheel.
- Whoever Sammy gets past by a blow or a push stays behind him for six seconds (`BEATEN`), and those further ahead close the gap. What he takes himself is his.
- Before the race `shoulders` looks at what can be seen (`isSeen`, on a phone held upright), as whoever leads sees nobody any more. If there are fewer than three in the picture, two of those he has left
  behind hang on to him, one at each side, where they can be seen and hit and do not cover him; the first of them on the side where somebody already is. When he
  boosts, the nearer one goes with him, and the other one has to let them go for a moment.
- Nobody is sent after him because he leads. Whoever gets past him is faster, or comes to see him like anybody else.
- `stir` counts the seconds in which nothing has happened, no blow, no place, no pick-up (`dull`), and the longer that lasts, the more it does about it:

  | Quiet for | |
  | --- | --- |
  | 2.5 s | the next one sets off to him twice as soon |
  | 3.4 s | two of the others settle something with each other (`scuffle`): one comes over, winds up, and the other one takes it like anybody else. Nobody falls from it, no place changes hands, and it is over within two seconds |
  | 3.5 s | the next weapon lies right in his way, and 20 m nearer (`offer`) |
  | 5.5 s | whoever only keeps him company lifts a hand, or rides on |
  | 6 s | whoever is nearest rides past him, or lets him past (`change`) |

  So hardly anybody waits longer than eight seconds for the next thing to happen, and next to nobody longer than ten.
- What the others have to settle with each other they settle 6 to 16 m in front of him (`SCENE`), never where his own arm reaches: there it would look as if it was he who
  has struck somebody.
- As long as nobody has got past the one to beat, he looks ahead and comes to see nobody (`leads`).
- The last 150 m are a race (`RACE`). Nobody is arranged any more: each of them rides to the river on their own legs, as fast as `Evening.ts` says. The last of them is 2 m/s
  slower than the first (`LADDER`), so whoever he has got to is about as fast as he is. And everybody has one sprint left, as fast and as long as two of Sammy's own (`SPURT`),
  each of them at a point that was settled at the light. They do not wait for him, not even when he falls, and nobody he has left is drawn after him. Whoever saves the boost
  for it is rewarded, whoever only steers there loses places.

So whoever rides well wins, mostly by a bicycle or two, and whoever only holds on still has company down to the river. `Character` tells them apart: how quickly
somebody lifts a hand, how hard he hits, how much he can take, how much he weaves, how much he loves his back wheel, and whether he shuts the
door in front of whoever comes from behind. Nana hits hardest, the kids weave and fly over every ramp, the chef guards his place.

## A blow

Everybody winds up before he hits, the others for half a second, so that a thumb can answer. Whoever is hit while he winds up loses what he holds to the one
who was quicker. A blow takes a share of the balance, and with none left he is off. Two seconds without one, and it slowly comes back. Sammy himself loses about two
thirds of what the table says (`TENDER`).

One has to see who has struck whom, above all when it was not the thumb. So nobody but Sammy is thrown back by his own blow, the hand he throws up when he is hit is the one on
the far side, where it cannot be taken for a blow of his (`SammyBack.knocked`), and what the others do to each other has smaller stars (`Sparks`).

Sammy reaches 2.8 m ahead, the others 2 m (`LUNGE`, `FORE`): seen from behind, what he holds covers whoever rides there. Every blow he gives or takes stops the picture
for three frames, a knock-off for four (`Outing.hear`).

**Every weapon is a joke of its own, and the joke is what the other one does.** One should know which it was with the sound off, from nothing but his shape:

| | Balance | Reach | Uses | How it is to swing it | Whoever stays on (`stands`) | Whoever does not (`falls`) |
| --- | --- | --- | --- | --- | --- | --- |
| shove | 36 % | 1.5 m | | the arm on his side comes out | a short step to the side, a look back, and a fist | slides off to the side |
| newspaper | 46 % | 2 m | 5 | light and quick | it stays on the face: 1.5 s of riding blind, both hands at it, slowly from side to side | goes down with it on the face |
| baguette | 60 %, the first blow twice that | 2.2 m | 3 | heavy. It breaks on the first one, and half of it stays in the hand | up goes the front wheel, he stands still for a moment, down it comes, stars | rears and tips over |
| umbrella | 55 % | 2.4 m | 4 | long | it opens, and he sails off in a high arc to the other side of the street | the same, and lands beside his bicycle |
| fish | 66 % | 2.3 m | 4 | slippery | rides in wide wavy lines for more than three seconds | slips to one side, to the other, nearly has it, and has not |
| swimming noodle | 42 % | 2.5 m | 5 | both sides at once, and it throws Sammy back a little too | three hops, each one lower | bounces three times, sitting |
| water balloon | 80 % | thrown | 3 | flies straight on, and hits whoever is in its way | sits down in it and slides on, a little faster than before | the same, for longer |
| linzer | nothing | thrown | 2 | the same. Nobody there: crumbs on the road, and a small dry crack | stops to eat it, and never lifts a hand against Sammy again that evening: he comes by on one wheel instead | |

`Gags.ts` says how, second by second: which way he goes and how high (`aside`, `hops`), what he looks like on it (`shows`), and where beside Sammy it takes place
(`beside`). For that is what matters most. A phone held upright shows only 2.3 m to either side of Sammy and a little more in front of him, and somebody who is
knocked back is out of the picture before anybody has laughed. The camera goes only four fifths of the way to the kerb with him, so over there it is even less, and whoever is
thrown that way flies on up the street to where it is wider (`onStage`, `shownFrom`). So the place is won at the moment of the blow, but whoever reels stays where he can be seen until it is over
(`RideOut.roomFor`, `SHOWN`), counts as behind all the same, and only then loses touch (`LOST`).

Whoever reels is not worth a second blow: it takes less than half (`AGAIN`), and a tap looks for somebody else first. Nearly in line with Sammy he goes to the side of the
swing, or he would be thrown through what hits him (`IN_LINE`).

Whoever falls slides on beside Sammy for about a second, a little to the side, so that nobody rides through anybody. Only
then does he drop back, and he has lost one place for good (`LOSES`). After Sammy's own fall he sits up past whatever he ran into, and for a moment nothing can happen to him.

## At the river

Behind the line they all come together once more on their back wheels against the sun, in rows, everybody between the shoulders of two others (`RANKS`), and as far
apart as the picture is wide (`RideOut.frame`). That is worth five and a half seconds; whoever has seen enough of it taps, after 2.6 s when he has made it and after
1.4 s when he wants to go again (`ENOUGH`). Then the board comes up and says how much
of the picture it leaves free (`Shell.moor`): sun, river and riders move up on a tall phone and to the left in a wide window, so that nothing worth seeing is behind it.

## Changing something

Every number stands at the top of its file, with a line that says what it does. Then let somebody ride it:

```bash
node tools/rideout.ts 24 --evenings=1,3,6
node tools/rideout.ts --log=7 --skills=casual      # one ride, happening by happening
```

The thumbs in `Pilot.ts` differ in how late and how exactly they react. The *beginner* steers and does nothing else, the *casual* one swings about every
other time. This is what they reach, of a hundred rides, on 200 to 400 streets each, so give or take
three. It is the same at the first try and at the tenth. `tests/rideout.test.ts` watches over the first, the fourth and the sixth evening, with some room:

| Goes on to the next evening | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 | 12 | 15 | 20 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| beginner | 35 | 24 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| casual | 99 | 100 | 84 | 49 | 43 | 30 | 26 | 26 | 23 | 14 | 17 | 11 |
| good | 100 | 100 | 98 | 98 | 92 | 71 | 73 | 61 | 68 | 46 | 40 | 24 |
| perfect | 100 | 100 | 100 | 100 | 96 | 87 | 89 | 77 | 84 | 84 | 74 | 55 |

So whoever only steers and never strikes comes in sixth or seventh on the first evening, which is good enough one time out of three, and hardly gets further than the third. Between
him and whoever strikes every other time are four places and next to no luck, so no single number is easy for one of them and hard for the other. On evenings on which the
boost fills faster (*One Wheel Night*, the tenth again), whoever boosts well has it a little easier than the time before. The thumb that throws gets behind somebody first
(`foe`): *good* hits with about 60 of 100 throws, *casual* with 45.

The same tests hold on to the rest of what makes it a ride-out, over twenty streets for each thumb: hardly ever nobody in the picture for more than three
or four seconds, something to react to every second or so, more than four different weapons a ride, always a way through the traffic, nobody inside anybody
else for longer than a moment, and the same hands give the same ride. And that every weapon still has an answer of its own, that it is given where it can be seen, that
cars and things keep out of each other's way, and that it is never quiet for long.

**A new weapon**: its name in `WEAPONS` (`Contract.ts`), a line in `ARMS`, a joke in `GAGS`, its drawings in `src/art/rideout/things/Weapons.ts`, a
sound. **A new rider**: a name in `RIDERS`, a character in `CAST` (`Rivals.ts`), and a `Cast` with clothes, head and bicycle in
`src/art/rideout/riders/`. **A new kind of evening**: a name in `SPECIALS`, what it changes in `Course.ts`, and what it is called in `RideOutHud.ts`. **A new host**: a line
in `HOSTS` (`Evening.ts`).
