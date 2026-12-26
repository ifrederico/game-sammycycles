import { PHYSICS, PHYSICS_DEFAULTS, PHYSICS_INFO, resetPhysics, type PhysicsParams } from '../physics/PhysicsConfig.ts';

/**
 * The tuning desk: a slider for every number in PhysicsConfig, applied to the ride in progress.
 * Loaded on demand and only in development builds; it never ships.
 */
let panel: HTMLElement | null = null;

const css = `
#tuning{position:fixed;inset:0 auto 0 0;width:330px;overflow:auto;background:#141b33ee;color:#fff3d9;font:12px/1.35 ui-monospace,Menlo,monospace;padding:12px 14px 40px;box-sizing:border-box;z-index:9;user-select:text;-webkit-user-select:text;touch-action:pan-y}
#tuning h2{font-size:13px;margin:0 0 8px}#tuning h3{font-size:11px;margin:16px 0 4px;color:#f6be38;border-top:1px solid #536785;padding-top:8px}
#tuning label{display:grid;grid-template-columns:1fr 74px;gap:2px 8px;margin:7px 0;color:#c9d1ea}#tuning label.moved span{color:#a9c990}
#tuning input[type=range]{grid-column:1/3;width:100%;accent-color:#f04444;margin:0}#tuning input[type=number]{width:74px;box-sizing:border-box;background:#26335c;color:#fff;border:0;font:inherit;padding:1px 4px}
#tuning button{background:#536785;color:#fff;border:0;padding:5px 9px;font:inherit;margin:0 6px 0 0;cursor:pointer}#tuning p{color:#9899b5;margin:6px 0}`;

const build = (): HTMLElement => {
  const el = document.createElement('div');
  el.id = 'tuning';
  el.append(Object.assign(document.createElement('style'), { textContent: css }));
  el.append(Object.assign(document.createElement('h2'), { textContent: 'PHYSICS · T closes' }));
  const fields: (() => void)[] = [];

  const button = (text: string, act: (b: HTMLButtonElement) => void): HTMLButtonElement => {
    const b = Object.assign(document.createElement('button'), { textContent: text });
    b.onclick = () => {
      act(b);
      b.blur();
    };
    return b;
  };
  const changed = (): Partial<PhysicsParams> =>
    Object.fromEntries((Object.keys(PHYSICS) as (keyof PhysicsParams)[]).filter((k) => PHYSICS[k] !== PHYSICS_DEFAULTS[k]).map((k) => [k, PHYSICS[k]]));
  el.append(
    button('Reset', () => {
      resetPhysics();
      for (const f of fields) f();
    }),
    button('Copy changes', (b) => {
      const text = JSON.stringify(changed(), null, 2);
      navigator.clipboard?.writeText(text).then(
        () => (b.textContent = 'Copied'),
        () => console.info(text),
      );
      setTimeout(() => (b.textContent = 'Copy changes'), 1200);
    }),
  );
  el.append(Object.assign(document.createElement('p'), { textContent: 'Live. Paste what you like into PHYSICS_DEFAULTS.' }));

  let group = '';
  for (const key of Object.keys(PHYSICS_INFO) as (keyof PhysicsParams)[]) {
    const info = PHYSICS_INFO[key];
    if (info.group !== group) {
      group = info.group;
      el.append(Object.assign(document.createElement('h3'), { textContent: group }));
    }
    const row = document.createElement('label');
    row.title = `${key}: ${info.help}`;
    const name = Object.assign(document.createElement('span'), { textContent: info.label });
    const attrs = { min: String(info.min), max: String(info.max), step: String(info.step) };
    const num = Object.assign(document.createElement('input'), { type: 'number', ...attrs });
    const range = Object.assign(document.createElement('input'), { type: 'range', ...attrs });
    const show = (): void => {
      num.value = range.value = String(PHYSICS[key]);
      row.classList.toggle('moved', PHYSICS[key] !== PHYSICS_DEFAULTS[key]);
    };
    const set = (v: string): void => {
      const n = Number(v);
      if (!Number.isFinite(n)) return;
      PHYSICS[key] = n;
      show();
    };
    num.onchange = () => set(num.value);
    range.oninput = () => set(range.value);
    row.append(name, num, range);
    el.append(row);
    fields.push(show);
    show();
  }
  // Typing a number must not steer the bike, and dragging a slider must not dive.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'touchstart'] as const) {
    el.addEventListener(type, (e) => {
      if (e instanceof KeyboardEvent && (e.code === 'KeyT' || e.code === 'Escape' || (e.target as HTMLElement).tagName !== 'INPUT')) return;
      e.stopPropagation();
    });
  }
  return el;
};

export const toggleTuning = (): void => {
  if (panel?.isConnected) panel.remove();
  else document.body.append((panel ??= build()));
};
