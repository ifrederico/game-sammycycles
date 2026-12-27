# Handoff: the state of Sammy Cycles

27 December 2026. Read this first, then `TODO.md` for what is left to do.

## Where it stands

- Finished and playable: a pixel-art bicycle game for the browser with two rides, **The Hills** (San Francisco) and **The Ride Out** (New York).
- `main` is the version on the public page: https://claude.ai/artifact/Lsy1dyaYu5yp1tMfW9ZpY3 (version `1798384318-9a59`). The private preview, https://claude.ai/artifact/YZ47c8pZZD81poEThZZAuf, has the same files.
- Checked: 856 tests, 89 browser checks, a short start in Firefox and in Safari's engine. **Not** checked: a real phone, and the sound by ear.
- Two fresh critics gave each ride 8.5 of 10. Most of what they listed was repaired afterwards, and nobody has scored it again.
- One repair is started but not in the game: the finish in New York in nearly square windows (`docs/near-square-windows.patch`, steps in `TODO.md`).

## Run it

```
npm install
npm run dev                          # http://localhost:5173, with ?debug for the hooks
npm run build                        # into dist/
npx vitest run                       # all tests; 10 to 20 minutes on a busy Mac
node tools/browser-check.ts          # needs the dev server; the part "offline" needs the built game
```

## Find your way

| Where | What |
|---|---|
| `src/game`, `src/world`, `src/player` | the hills: rules, road, bicycle, Sammy |
| `src/rideout` | New York: race, rivals, street, camera |
| `src/art`, `src/shaders`, `src/rendering` | every drawing is code; one atlas, at most 4096 px |
| `src/systems/Scoring.ts`, `Progression.ts` | points, trophies |
| `docs/` | `PHYSICS.md`, `RIDEOUT.md`, `ENGINE.md`, `ART.md` |
| `tools/` | pilots of different skill, films, pictures, sounds |

## Decided by the owner, please keep

- Only these two rides. Six settings, no more.
- The player turns every flip: holding turns, letting go stops, a bad landing is a fall. No hidden help of any kind, in either ride.
- A bicycle, not a bird: fast only when earned, short heavy jumps, calm flips, and the game clock at most 1.3 times as fast far out. A climb slows down but never swallows the speed.
- Nothing on the road of the hills to run into. No instruction signs during a ride. No slow motion.
- New York: the same physics for everybody, hits only from a clear tap, calm steering. Slapstick, nobody gets hurt.
- No straight cuts between neighborhoods, no bright line around the characters, never rotate or redraw a tiny face.
- The upright phone comes first. The picture stays calm: no heaps of numbers, pop-ups or flashing.
- The public page changes only when the owner says so.

## Put a new version on the page

1. `npm run build`, then all the checks above.
2. `python3 tools/page-copy.py <project> <last copy> <new folder> <list.json>` makes the copy for claude.ai (without the web app manifest) and lists what has changed and what has gone.
3. Upload that list to the page from the Claude session that owns it. Players keep their records and reload once.

## Good to know

- "Sammy needs WebGL 2" on a Mac that could do it before: the browser has switched its graphics off after heavy load. Quit it and open it again.
- `.safekeeping/` (only on the owner's Mac, not in the repository) holds older versions, among them the one from before this update: `project-before-2026-12-27.tgz`.
- The last rounds were made by many agents at once, and that used up a week's limit. What is left is small: one agent at a time will do.
