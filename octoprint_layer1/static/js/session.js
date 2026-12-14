// Version, plus what this screen remembers: its OctoPrint application key, theme, lock, sleep,
// brightness, Home layout, and the Files view (list or grid) and sort.

import { homeLayout } from './home-layout.js';

export const UI_VERSION = '0.2.3';

const KEY = 'layer1.apiKey';

export function loadKey() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

export function saveKey(key) {
  try { localStorage.setItem(KEY, key); } catch { /* private mode: key lives for this page load only */ }
}

export function forgetKey() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

// Keep the existing 'theme' key for light/dark so upgrading preserves each screen's
// choice. A change to one setting should never pin the other to today's default.
export const THEMES = {
  graphite: 'Graphite', blueprint: 'Blueprint', foundry: 'Foundry',
  bloom: 'Bloom', tide: 'Tide', arcade: 'Arcade',
};

export function applyThemeDefaults(ui, query, hash) {
  function choice(key, valid, fallback) {
    let saved;
    try { saved = localStorage.getItem('layer1.' + key); } catch { /* storage blocked */ }
    return [saved, query.get(key), hash.get(key), ui[key]].find((v) => typeof v === 'string' && valid.includes(v)) || fallback;
  }
  const root = document.documentElement.dataset;
  root.theme = choice('theme', ['light', 'dark'], 'dark');
  root.themeName = choice('themeName', Object.keys(THEMES), 'graphite');
}

export function setThemeMode(mode) {
  if (mode !== 'dark' && mode !== 'light') return;
  document.documentElement.dataset.theme = mode;
  try { localStorage.setItem('layer1.theme', mode); } catch { /* this page load only */ }
}

export function setThemeName(name) {
  if (!Object.hasOwn(THEMES, name)) return;
  document.documentElement.dataset.themeName = name;
  try { localStorage.setItem('layer1.themeName', name); } catch { /* this page load only */ }
}

// Older screens only saved the Live/3D chip choice.
const HOME_KEY = 'layer1.homeLayout';

export function storedHomeLayout() {
  try {
    const data = localStorage.getItem(HOME_KEY);
    return homeLayout(data ? JSON.parse(data) : { panel: localStorage.getItem('layer1.homeMedia') });
  } catch { return homeLayout(); }
}

export function saveHomeLayout(store, layout) {
  try { localStorage.setItem(HOME_KEY, JSON.stringify(layout)); } catch { /* this page load only */ }
  store.set({ homeLayout: layout });
}

// Files view: 'list' (rows) or 'grid' (a gallery of thumbnails).
const FILES_VIEW_KEY = 'layer1.filesView';

export function storedFilesView() {
  try { return localStorage.getItem(FILES_VIEW_KEY) === 'grid' ? 'grid' : 'list'; } catch { return 'list'; }
}

export function saveFilesView(view) {
  try { localStorage.setItem(FILES_VIEW_KEY, view); } catch { /* remembered for this page load only */ }
}

// Files sort: one of the keys of SORTS in screens/files.js (which checks it), or null.
const FILES_SORT_KEY = 'layer1.filesSort';

export function storedFilesSort() {
  try { return localStorage.getItem(FILES_SORT_KEY); } catch { return null; }
}

export function saveFilesSort(sort) {
  try { localStorage.setItem(FILES_SORT_KEY, sort); } catch { /* remembered for this page load only */ }
}

// Lock screen: whether this screen is locked (so a reload stays locked), and the
// auto-lock delay in minutes (0 = never), chosen on the screen. null = not chosen yet,
// so the config default (ui.autoLockMinutes) applies.
const LOCKED_KEY = 'layer1.locked';
const AUTOLOCK_KEY = 'layer1.autoLock';

export function storedLocked() {
  try { return localStorage.getItem(LOCKED_KEY) === '1'; } catch { return false; }
}

export function saveLocked(on) {
  try {
    if (on) localStorage.setItem(LOCKED_KEY, '1');
    else localStorage.removeItem(LOCKED_KEY);
  } catch { /* a reload unlocks */ }
}

export function storedAutoLock() {
  try {
    const v = localStorage.getItem(AUTOLOCK_KEY);
    return v != null && Number.isFinite(+v) ? +v : null;
  } catch { return null; }
}

export function saveAutoLock(minutes) {
  try { localStorage.setItem(AUTOLOCK_KEY, String(minutes)); } catch { /* remembered for this page load only */ }
}

// Screen sleep: minutes without a touch before the screen goes dark (0 = never), chosen on
// the screen. null = not chosen yet, so the config default (ui.sleepMinutes) applies.
const SLEEP_KEY = 'layer1.sleep';

export function storedSleep() {
  try {
    const v = localStorage.getItem(SLEEP_KEY);
    return v != null && Number.isFinite(+v) ? +v : null;
  } catch { return null; }
}

export function saveSleep(minutes) {
  try { localStorage.setItem(SLEEP_KEY, String(minutes)); } catch { /* remembered for this page load only */ }
}

// Brightness: percent, 100 = full. SPI panels have no backlight control, so it's a black
// layer over the whole UI (CSS: html[data-dim]). null = not chosen on the screen yet, so the
// config default (ui.brightness) applies. index.html applies it before first paint; keep in step.
const BRIGHTNESS_KEY = 'layer1.brightness';
const MIN_BRIGHTNESS = 30; // any darker and the screen is too dim to find the setting again

export function storedBrightness() {
  try {
    const v = localStorage.getItem(BRIGHTNESS_KEY);
    return v != null && Number.isFinite(+v) ? +v : null;
  } catch { return null; }
}

export function applyBrightness(pct) {
  const p = Math.min(100, Math.max(MIN_BRIGHTNESS, Number.isFinite(+pct) ? +pct : 100));
  const root = document.documentElement;
  if (p >= 100) { delete root.dataset.dim; root.style.removeProperty('--dim'); return; }
  root.dataset.dim = '';
  root.style.setProperty('--dim', String(1 - p / 100));
}

export function saveBrightness(pct) {
  try { localStorage.setItem(BRIGHTNESS_KEY, String(pct)); } catch { /* applied for this page load only */ }
  applyBrightness(pct);
}
