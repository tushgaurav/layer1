// Full screen for a phone or tablet browser: hides the address bar (and, on Android, the
// system bars) so the whole screen is Layer1. Display's header offers it; the kiosk is full
// screen already. Browsers only allow it from a tap, so it can't come back by itself after a reload.
// iPhone Safari has no full screen for pages, only for videos. There, Layer1 added to the
// Home Screen opens without Safari's bars (index.html's apple-mobile-web-app-capable), and
// Display says so instead.

const doc = document;

/** The browser can put a page full screen (everywhere but iPhone Safari). */
export const canFullscreen = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);

export const isFullscreen = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);

/** Safari on iOS (its navigator alone has `standalone`): with no full screen, Add to Home Screen is the way. */
export const isIOS = () => 'standalone' in navigator;

/** Opened from the Home Screen: there are no browser bars to hide. */
export const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/** Enter or leave full screen. Rejects when the browser refuses. */
export async function setFullscreen(on) {
  const root = doc.documentElement;
  if (!on) {
    if (isFullscreen()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen());
    return;
  }
  await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen());
  // The layout is landscape: keep a phone that way while full screen, even with rotation
  // locked (Android; leaving full screen unlocks it). Elsewhere this is refused, and that's fine.
  try {
    const lock = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape');
    if (lock) lock.catch(() => {});
  } catch { /* no orientation lock */ }
}

/** Call fn whenever the page enters or leaves full screen (a tap here, or the browser's Back or Esc). */
export function onFullscreenChange(fn) {
  doc.addEventListener('fullscreenchange', fn);
  doc.addEventListener('webkitfullscreenchange', fn);
  return () => {
    doc.removeEventListener('fullscreenchange', fn);
    doc.removeEventListener('webkitfullscreenchange', fn);
  };
}
