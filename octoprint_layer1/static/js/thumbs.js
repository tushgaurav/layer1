// Putting file thumbnails into <img>s.
//
// OctoPrint 2 serves the thumbnails it reads from the G-code under downloads/thumbs/, which
// checks the Files Download permission. An <img> can't send the screen's app key, and
// OctoPrint never gives an app key a session cookie, so those are fetched with the key and
// shown from blob: URLs. Any other thumbnail (the Slicer Thumbnails plugin's) is public and
// goes straight into src.

import { esc } from './util.js';

let apiKey = null;

/** The screen's app key, for the thumbnails that need it. */
export function setThumbKey(key) { apiKey = key; }

// Only this OctoPrint's own downloads/thumbs/ route gets the key. A path with an encoded / or \
// is refused: the browser keeps it as text, but a reverse proxy may decode it and send the
// request somewhere else.
function needsKey(url) {
  try {
    const target = new URL(url, document.baseURI);
    const pluginPath = location.pathname.indexOf('/plugin/layer1/');
    const root = pluginPath < 0 ? '/' : location.pathname.slice(0, pluginPath + 1);
    return target.origin === location.origin
      && target.pathname.startsWith(`${root}downloads/thumbs/`)
      && !/%2f|%5c/i.test(target.pathname);
  } catch { return false; }
}

// url -> Promise of a blob: URL, oldest first. OctoPrint's thumbnail URLs carry a cache
// buster, so a URL always stands for the same picture.
const blobs = new Map();
const MAX_BLOBS = 150;

function blobFor(url) {
  let p = blobs.get(url);
  if (p) {
    blobs.delete(url); // used again: now the newest
  } else {
    p = fetch(url, { headers: { 'X-Api-Key': apiKey }, redirect: 'error' })
      .then((res) => {
        if (!res.ok) throw new Error(`Thumbnail ${res.status}`);
        return res.blob();
      })
      .then((blob) => URL.createObjectURL(blob));
    p.catch(() => { if (blobs.get(url) === p) blobs.delete(url); });
  }
  blobs.set(url, p);
  while (blobs.size > MAX_BLOBS) {
    const [oldest, old] = blobs.entries().next().value;
    blobs.delete(oldest);
    old.then((src) => URL.revokeObjectURL(src), () => {});
  }
  return p;
}

/**
 * Show the thumbnail at url in img. Failing to load fires img's error event, as a bad src
 * would. img.dataset.thumb says which thumbnail img shows (its src may be a blob: URL).
 */
export function setThumb(img, url) {
  img.dataset.thumb = url;
  if (!needsKey(url)) { img.src = url; return; }
  blobFor(url).then(
    (src) => { if (img.dataset.thumb === url) img.src = src; },
    () => { if (img.dataset.thumb === url) img.dispatchEvent(new Event('error')); },
  );
}

/** HTML for an <img> of the thumbnail at url. loadThumbs fills it in once it is near the screen. */
export function thumbImg(url) {
  return `<img alt="" data-thumb="${esc(url)}" onerror="this.remove()">`;
}

// Long file lists load their thumbnails as they scroll into view, as loading="lazy" would.
const pending = new Set();
const nearView = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      nearView.unobserve(e.target);
      pending.delete(e.target);
      setThumb(e.target, e.target.dataset.thumb);
    }
  }, { rootMargin: '200px' })
  : null;

/** Start loading the thumbImg()s inside root. Call it after putting them into the page. */
export function loadThumbs(root) {
  // forget the ones a re-render took off the page
  for (const img of pending) {
    if (!img.isConnected) { nearView.unobserve(img); pending.delete(img); }
  }
  for (const img of root.querySelectorAll('img[data-thumb]:not([src])')) {
    if (!nearView) { setThumb(img, img.dataset.thumb); continue; }
    if (pending.has(img)) continue;
    pending.add(img);
    nearView.observe(img);
  }
}
