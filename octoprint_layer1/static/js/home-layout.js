// The picture and its caption move together. Print progress and actions always stay visible.
import { fmtDuration, fmtTemp } from './util.js';

export const PANELS = {
  cam: { label: 'Camera', icon: 'camera' },
  model: { label: '3D Model', icon: 'cube' },
  temps: { label: 'Temperatures', icon: 'heat' },
};

export function degrees(v) {
  return v == null ? '—' : `${fmtTemp(v)}°`;
}

export const STATS = {
  height: { label: 'Height', icon: 'layers', read: (s) => s.currentZ == null ? '—' : `${Number(s.currentZ).toFixed(2)} mm` },
  elapsed: { label: 'Elapsed', icon: 'clock', read: (s) => fmtDuration(s.progress?.printTime) },
  speed: { label: 'Speed', icon: 'speed', read: (s) => s.flow !== 100 && !s.homeLayout.stats.includes('flow')
    ? `${s.feed}% · flow ${s.flow}%` : `${s.feed}%` },
  flow: { label: 'Flow', icon: 'flow', read: (s) => `${s.flow}%` },
  nozzle: { label: 'Nozzle', icon: 'nozzle', read: (s) => degrees(s.temps?.tool0?.actual) },
  bed: { label: 'Bed', icon: 'bed', read: (s) => degrees(s.temps?.bed?.actual) },
  fan: { label: 'Fan', icon: 'fan', read: (s) => s.fan == null ? '—' : `${s.fan}%` },
  none: { label: 'Hidden', icon: 'minus' },
};

export const DEFAULT_HOME = { panel: 'cam', right: false, stats: ['height', 'elapsed', 'speed'] };

export function homeLayout(saved) {
  const stats = saved?.stats;
  const visible = Array.isArray(stats) ? stats.filter((id) => id !== 'none') : [];
  const valid = Array.isArray(stats) && stats.length === 3 && new Set(visible).size === visible.length
    && stats.every((id) => typeof id === 'string' && Object.hasOwn(STATS, id));
  return {
    panel: typeof saved?.panel === 'string' && Object.hasOwn(PANELS, saved.panel) ? saved.panel : DEFAULT_HOME.panel,
    right: saved?.right === true,
    stats: valid ? stats : DEFAULT_HOME.stats,
  };
}
