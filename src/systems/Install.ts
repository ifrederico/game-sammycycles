/** Installing the game and playing it without a network. Everything here is a bonus: it never gets in the way. */

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let waiting: InstallPrompt | null = null;

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  waiting = e as InstallPrompt;
});
addEventListener('appinstalled', () => (waiting = null));

/** True when the browser is willing to put Sammy on the home screen. */
export const canInstall = (): boolean => waiting !== null;

/** An iPhone in the browser: full screen only exists there as an app on the home screen. */
export const onIphone = (): boolean => /iPhone|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

export const canVibrate = (): boolean => 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export const install = async (): Promise<void> => {
  try {
    await waiting?.prompt();
    waiting = null;
  } catch {
    // Browsers only ask right after a touch or a key. The offer stands.
  }
};

/** Registers the offline worker of a production build. */
export const goOffline = (): void => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = (): void => {
    // A new version starts with an empty music shelf and has to be asked again.
    navigator.serviceWorker.addEventListener('controllerchange', () => navigator.serviceWorker.controller?.postMessage('fill'));
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((r) => r.active?.postMessage('fill'))
      .catch(() => {
        // Private windows and embedded frames may refuse. The game plays on.
      });
  };
  if (document.readyState === 'complete') start();
  else addEventListener('load', start, { once: true });
};
