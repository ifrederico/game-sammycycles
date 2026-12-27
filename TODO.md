# What is left to do

State of 27 December 2026. `main` is the version on the public page. It passed all 856 tests and all 89 browser checks.

## Started, not finished

- **New York, at the river, in nearly square windows.** In an exactly square window the results board hides Sammy. In a nearly square one (1055 × 870, 1024 × 768) the crew stands in front of him. Phones, upright
  tablets and wide windows are fine. A repair is written and compiles, but it has not been looked at or tested: `docs/near-square-windows.patch`.
  1. `git apply docs/near-square-windows.patch`
  2. Look at the finish, won and lost, at 640 × 640, 1055 × 870, 900 × 900, 1024 × 768, 1366 × 1024, 768 × 1024, 1280 × 800, 844 × 390, 390 × 844 and 320 × 568. The last four must look as they do now.
  3. Turn or resize the window while the board is up.
  4. Add a test that nobody and no board covers the winner, then run `npx vitest run rideout motion`.

## Never checked

- On a real phone: touch, frame rate, heat. Everything was tried in browsers on a Mac.
- By ear: nobody has listened to the new sounds and the music.
- By people who have never played: do they understand the pink number after a flip?

## Known weak spots

The hills
- At take-off the landing is in the picture only in about 40 % (casual) and 26 % (good) of the jumps. The camera was kept calm instead.
- Off the great cable of the Bay Bridge good riders are still 15 to 25 m above the road for up to 2 s. Now and then also off the first of the Twin Peaks and before the lake in the park.
- The sign of a neighborhood comes 2.3 s after the border, sometimes 3.5 s, because it waits for the landing.
- At the Wharf narrow houses come back up to nine times a minute, and the crab stands after 5 s.
- A fall still jerks the camera.

New York
- Evening 11 is a little harder than evening 12 for casual players (28 against 36 % get through).
- In a scuffle a rider behind Sammy can turn see-through twice within half a second.
- Only Sammy has a low pose for the boost. The others get a puff of dust.
- Behind the line riders can pass through each other for a moment.
- One ride can still win more than three trophies at once. On the hills three is the limit.

Everywhere
- The game starts in 1.2 s instead of 1.04 s, because of 169 new houses.

## Before the next version goes out

`npm run build`, `npx vitest run`, `node tools/browser-check.ts`. The rules of both rides are in `docs/PHYSICS.md` and `docs/RIDEOUT.md`.
