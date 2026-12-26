import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Audio } from '../src/systems/Audio.ts';
import { DEFAULT_SETTINGS } from '../src/systems/Storage.ts';

describe('a phone without a connection', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** A sound card that hears nothing, and a line that can be cut. */
  const card = (line: { up: boolean }): void => {
    const param = (): object => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
    const node = (): object => ({
      connect: (to: object) => to, disconnect() {}, start() {}, stop() {}, addEventListener() {}, gain: param(), frequency: param(), Q: param(), pan: param(),
      threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), playbackRate: param(),
    });
    const buffer = (length = 96000): object => ({ duration: 2, length, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(length) });
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      currentTime = 0;
      sampleRate = 48000;
      destination = node();
      createGain = node; createBiquadFilter = node; createDynamicsCompressor = node; createConvolver = node; createStereoPanner = node; createOscillator = node;
      createWaveShaper = node; createChannelSplitter = node; createBufferSource = node;
      createBuffer = (_channels: number, length: number): object => buffer(length);
      resume = (): Promise<void> => Promise.resolve();
      decodeAudioData = (): Promise<object> => Promise.resolve(buffer());
    });
    vi.stubGlobal('fetch', () => (line.up ? Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve({}) }) : Promise.reject(new Error('no line'))));
  };

  it('has its song as soon as the files arrive, without waiting for the next neighborhood', async () => {
    const line = { up: false };
    card(line);
    const audio = new Audio({ ...DEFAULT_SETTINGS });
    const songs = (): string[] => (audio as unknown as { songs: { id: string }[] }).songs.map((s) => s.id);
    audio.wake();
    audio.place(3);
    await vi.advanceTimersByTimeAsync(4000);
    expect(songs()).toEqual([]);
    line.up = true;
    await vi.advanceTimersByTimeAsync(8000);
    expect(songs()).toEqual(['park']);
    // Whoever asks again and again must not bring a second band.
    await vi.advanceTimersByTimeAsync(20000);
    expect(songs()).toEqual(['park']);
  });
});

describe('the worker that keeps the game for later', () => {
  /** What the page gets for its first request, with a store that is broken in one way or another. */
  const answer = async (open: () => Promise<unknown>): Promise<string> => {
    const code = readFileSync('tools/offline-worker.js', 'utf8').replace('__VERSION__', 'test').replace('__CORE__', '["./"]').replace('__EXTRA__', '[]');
    const heard: Record<string, (e: unknown) => void> = {};
    const page = { method: 'GET', url: 'https://game.example/', mode: 'navigate' };
    const network = { ok: true, type: 'basic', from: 'network', clone: () => network };
    vm.runInNewContext(code, {
      URL, Request, fetch: () => Promise.resolve(network), caches: { open },
      self: { registration: { scope: page.url }, addEventListener: (name: string, does: (e: unknown) => void) => { heard[name] = does; } },
    });
    let got: Promise<{ from: string }> = Promise.resolve({ from: 'nobody' });
    heard.fetch!({ request: page, respondWith: (p: typeof got) => { got = p; } });
    return (await got).from;
  };

  it('never stands between the page and the network', async () => {
    const no = (): Promise<never> => Promise.reject(new Error('broken'));
    expect(await answer(() => Promise.resolve({ match: () => Promise.resolve({ from: 'store' }) }))).toBe('store');
    expect(await answer(() => Promise.resolve({ match: () => Promise.resolve(undefined), put: no }))).toBe('network');
    expect(await answer(() => Promise.resolve({ match: no, put: no }))).toBe('network');
    expect(await answer(no)).toBe('network');
  });
});

describe('a phone that saves power', () => {
  it('is watched again as soon as it no longer does', async () => {
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('document', { hidden: false });
    vi.stubGlobal('addEventListener', () => {});
    const { Game } = await import('../src/game/Game.ts');
    const renderer = { quality: 1 };
    const loop = { manual: false, frameMs: 16.7 };
    const g = Object.assign(Object.create(Game.prototype) as object, {
      density: 2, painting: false, loop, renderer, pace: 0, slowFrames: 0, fastFrames: 0, patience: 5, trial: null, setQuality: (q: number) => void (renderer.quality = q),
    }) as unknown as { govern: (dt: number) => void };
    const ride = (seconds: number, ms: number): void => {
      loop.frameMs = ms;
      for (let t = 0; t < seconds; t += ms / 1000) g.govern(ms / 1000);
    };
    // Thirty pictures a second, whatever is drawn: fewer pixels do not help, so it keeps all of them.
    ride(20, 33.3);
    expect(renderer.quality).toBe(1);
    ride(60, 16.7);
    // Now it is too slow, and this time it is the picture.
    ride(4, 32);
    expect(renderer.quality).toBeLessThan(1);
    vi.unstubAllGlobals();
  });
});
