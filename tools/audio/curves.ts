/**
 * Draws how loud every ride is from beginning to end, from what `listen.ts` has written:
 *   node tools/audio/curves.ts <picture.png> <folder> [<folder with the same rides, measured earlier>]
 * One small picture for every ride, all to the same scale. The line is the loudness over three seconds, as EBU R 128 has it.
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const [picture = 'loudness.png', folder = '.', earlier] = process.argv.slice(2);

/** Where all of them should be, in LUFS. */
const GOAL = -16;

interface Ride { ride: string; told: { marks: [number, string][]; loops: { file: string; at: number }[]; from: number; to: number }; body: { whole: number; range: number }; short: number[] }
const read = (dir: string, file: string): Ride | null => (existsSync(join(dir, file)) ? JSON.parse(readFileSync(join(dir, file), 'utf8')) as Ride : null);
const order = (f: string): number => ['york', 'title', 'hills'].findIndex((k) => f.startsWith(k));
const files = readdirSync(folder).filter((f) => f.endsWith('.json')).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
const rides = files.map((f) => ({ now: read(folder, f)!, was: earlier ? read(earlier, f) : null }));

const HILLS = ['Russian Hill', 'Golden Gate Bridge', 'Ocean Beach', 'Golden Gate Park', 'Haight-Ashbury', 'Twin Peaks', 'the Mission', 'Chinatown', 'Bay Bridge', "Fisherman's Wharf"];
const nameOf = (ride: string): string => {
  const [kind, a, b] = ride.split(':');
  if (kind === 'york') return `New York, evening ${a}, ${{ CLUMSY: 'a clumsy', CASUAL: 'a casual', GOOD: 'a good', PERFECT: 'a perfect' }[b ?? 'GOOD']} rider`;
  return kind === 'hills' ? `San Francisco, from ${HILLS[Number(a ?? 0)]}` : 'The title';
};
const large = (s: string): string => s.replace(/(^|[ -])([a-z])/g, (m) => m.toUpperCase());
/** What begins when: the parts of the song in New York, the neighbourhoods on the hills. */
const parts = ({ ride, told }: Ride): [number, string][] =>
  ride.startsWith('york') ? [...told.loops.filter((l) => /-bed/.test(l.file) && l.at < told.to).map((l): [number, string] => [Math.max(told.from, l.at), large(/song-(?:rideout-)?(\w+)-bed/.exec(l.file)![1]!.replace('rideout', 'harlem'))]), [told.to, 'Results']]
    : told.marks.filter(([, k]) => k !== 'fall').map(([t, k]) => [t, large(k)]);

// One scale for all of them.
const W = 640, H = 214, LEFT = 40, RIGHT = 14, TOP = 68, BOTTOM = 24, LOW = -28, HIGH = -10;
const longest = Math.max(...rides.map((r) => r.now.short.length / 10));
const span = Math.ceil(longest / 30) * 30;
const x = (t: number): number => LEFT + (t / span) * (W - LEFT - RIGHT);
const y = (v: number): number => TOP + ((HIGH - Math.max(LOW, Math.min(HIGH, v))) / (HIGH - LOW)) * (H - TOP - BOTTOM);
const line = (short: number[]): string => short.flatMap((v, i) => (i % 5 || i < 25 ? [] : [`${x(i / 10).toFixed(1)},${y(v).toFixed(1)}`])).join(' ');
const lufs = (v: number): string => v.toFixed(1).replace('-', '−');

/** How wide a name is, roughly, with some air around it. */
const wide = (s: string): number => [...s].reduce((n, c) => n + (/[fijlrt' -]/.test(c) ? 3.4 : /[mw]/i.test(c) ? 9.2 : /[A-Z]/.test(c) ? 7.4 : 6.1), 5);

const panel = ({ now, was }: { now: Ride; was: Ride | null }): string => {
  const grid = [-28, -24, -20, -12].map((v) => `<line class="grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${LEFT - 8}" y="${y(v) + 3.5}" text-anchor="end">${String(v).replace('-', '−')}</text>`).join('');
  const minutes = Array.from({ length: span / 30 + 1 }, (_, i) => `<text class="tick" x="${x(i * 30)}" y="${H - 6}" text-anchor="${i ? 'middle' : 'start'}">${Math.floor(i / 2)}:${i % 2 ? '30' : '00'}</text>`).join('');
  const begin = parts(now);
  // A long name takes two lines.
  const names = begin.map(([t, k], i) => {
    const room = (begin[i + 1] ? x(begin[i + 1]![0]) : W - RIGHT) - x(t);
    const cut = Math.max(k.lastIndexOf(' '), k.lastIndexOf('-')) + 1;
    return [[k], [k.slice(0, cut).trim(), k.slice(cut)]].find((l) => l.every((s) => s && wide(s) <= room)) ?? null;
  });
  const marks = begin.map(([t, k], i) => {
    // Whoever has no room even then stands above the next one, if that leaves the place free.
    const at = x(t), lines = names[i] ?? (names[i + 1]?.length === 1 ? [k, ''] : []);
    return `<line class="grid" x1="${at}" x2="${at}" y1="${TOP - 24}" y2="${H - BOTTOM}"/>${lines.map((s, l) => `<text class="part" x="${at + 4}" y="${TOP - 5 - 12 * (lines.length - 1 - l)}">${s}</text>`).join('')}`;
  }).reverse().join('');
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <text class="name" x="${LEFT}" y="16">${nameOf(now.ride)}</text>
    <text class="sum" x="${LEFT}" y="33">${lufs(now.body.whole)} LUFS${was ? `, before ${lufs(was.body.whole)}` : ''}</text>
    ${grid}${marks}
    <line class="goal" x1="${LEFT}" x2="${W - RIGHT}" y1="${y(GOAL)}" y2="${y(GOAL)}"/><text class="tick" x="${LEFT - 8}" y="${y(GOAL) + 3.5}" text-anchor="end">−16</text>
    ${was ? `<polyline class="was" points="${line(was.short)}"/>` : ''}<polyline class="now" points="${line(now.short)}"/>${minutes}</svg>`;
};

const all = rides.map((r) => r.now.body.whole);
const spread = (v: number[]): string => (Math.max(...v) - Math.min(...v)).toFixed(1);
const was = rides.flatMap((r) => (r.was ? [r.was.body.whole] : []));
const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; padding: 28px 28px 20px; width: ${W * 2 + 32}px; background: #fff; color: #191919; font: 13px system-ui, sans-serif; }
  h1 { font-size: 20px; font-weight: 600; margin: 0 0 4px; }
  p { margin: 0 0 14px; color: #666; }
  .key { display: flex; gap: 22px; margin: 0 0 18px; color: #666; align-items: center; }
  .key svg { margin-right: 7px; vertical-align: middle; }
  main { display: grid; grid-template-columns: ${W}px ${W}px; gap: 22px 32px; grid-auto-flow: column; grid-template-rows: repeat(${Math.ceil(rides.length / 2)}, auto); }
  .name { font-size: 13px; font-weight: 600; fill: #191919; }
  .sum, .tick, .part { font-size: 11px; fill: #666; }
  .part { paint-order: stroke; stroke: #fff; stroke-width: 4px; }
  .grid { stroke: #e6e6e6; stroke-width: 1; }
  .goal { stroke: #666; stroke-width: 1.5; stroke-dasharray: 6 4; }
  .now, .was { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .now { stroke: #257de0; }
  .was { stroke: #bdbdbd; }
</style><body>
<h1>Everything within ${spread(all)} LU${was.length > 1 ? `; before, it was ${spread(was)} LU apart` : ''}</h1>
<p>Loudness over three seconds, in LUFS, of what a player hears: music, noises and street, behind the limiter. Minutes and seconds from the first sound on.</p>
<div class="key"><span><svg width="26" height="8"><line class="now" x1="2" x2="24" y1="4" y2="4"/></svg>now</span>${was.length ? '<span><svg width="26" height="8"><line class="was" x1="2" x2="24" y1="4" y2="4"/></svg>before</span>' : ''}<span><svg width="26" height="8"><line class="goal" x1="0" x2="26" y1="4" y2="4"/></svg>goal, ${GOAL.toString().replace('-', '−')} LUFS</span></div>
<main>${rides.map(panel).join('')}</main></body>`;

const profile = mkdtempSync(join(tmpdir(), 'sammy-curves-'));
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile, args: ['--no-first-run'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W * 2 + 88, height: 600, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.screenshot({ path: picture as `${string}.png`, fullPage: true });
  console.log(`${picture}: ${rides.length} rides`);
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
process.exit(0);
