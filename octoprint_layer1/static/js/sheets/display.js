// Display: theme and mode, brightness, screen sleep, and in the header, the things
// needed once: touch calibration on the attached screen (when taps land in the wrong place),
// Full Screen in a phone or tablet browser (to hide its address bar).

import { icon } from '../icons.js';
import { toggle, setHTML } from '../util.js';
import { openSheet, toast } from '../ui.js';
import { THEMES, setThemeName, setThemeMode, saveSleep, storedBrightness, saveBrightness } from '../session.js';
import { sleepMinutes } from '../sleep.js';
import { openHomeLayout } from './home-layout.js';
import { openCalibration } from './calibrate.js';
import { canFullscreen, isFullscreen, setFullscreen, onFullscreenChange, isIOS, isStandalone } from '../fullscreen.js';

const SLEEP = [0, 2, 5, 15, 30];
const BRIGHTNESS = [100, 75, 50, 30]; // 30 is the floor: dimmer and the setting is hard to find again

const MODES = `<div class="display-pick" role="group" aria-label="Mode">
  <button class="seg" data-pick="dark">${icon('moon')}Dark</button>
  <button class="seg" data-pick="light">${icon('sun')}Light</button>
</div>`;

function markModes(el) {
  el.querySelectorAll('[data-pick]').forEach((b) => {
    const active = b.dataset.pick === document.documentElement.dataset.theme;
    toggle(b, 'active', active);
    b.setAttribute('aria-pressed', active);
  });
}

// A small print in progress. The rail, part, readout and controls use the same
// CSS variables as the full screen, so changing mode updates all six examples.
const SAMPLE = `
  <span class="sample-rail"><i>${icon('home')}</i>${icon('files')}${icon('heat')}</span>
  <span class="sample-main">
    <svg viewBox="0 0 48 44" fill="currentColor">
      <path d="M2 30 24 19 46 30 24 41Z" opacity=".32"/>
      <path d="M2 24 24 13 46 24 24 35Z" opacity=".6"/>
      <path d="M2 18 24 7 46 18 24 29Z" opacity=".85"/>
      <path d="M2 12 24 1 46 12 24 23Z" stroke="var(--canvas)" stroke-width="2"/>
    </svg>
    <span class="sample-pct">47<small>%</small></span>
    <span class="sample-actions"><i>${icon('play')}</i><i>${icon('tune')}</i><i>${icon('stop')}</i></span>
  </span>`;

function openThemes(onClose) {
  openSheet({
    title: 'Themes',
    onClose,
    render(body, sheet) {
      sheet.head.insertAdjacentHTML('beforeend', MODES);
      body.classList.add('themes');
      body.innerHTML = Object.entries(THEMES).map(([id, name]) => `
        <button class="theme-choice" data-choice="${id}">
          <span class="theme-preview" data-theme-name="${id}" aria-hidden="true">${SAMPLE}</span>
          <span class="theme-caption">${name}${icon('check')}</span>
        </button>`).join('');
      function mark() {
        markModes(sheet.head);
        body.querySelectorAll('[data-choice]').forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.choice === document.documentElement.dataset.themeName);
        });
      }
      mark();
      body.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      sheet.el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b?.dataset.pick) setThemeMode(b.dataset.pick);
        else if (b?.dataset.choice) setThemeName(b.dataset.choice);
        else return;
        mark();
      });
    },
  });
}

export function openDisplay(ctx) {
  openSheet({
    title: 'Display',
    render(body, sheet) {
      // Calibration is saved on the kiosk's computer (layer1-kiosk set-touch), so only the
      // attached screen offers it; a phone or tablet browser has nothing to calibrate.
      if (ctx.kiosk || ctx.demo) sheet.head.insertAdjacentHTML('beforeend', `<button class="chipbtn" data-a="calibrate">${icon('touch')}Calibrate Touch</button>`);
      // The kiosk is full screen already. iPhone Safari can't do it for a page: say how instead.
      if (!ctx.kiosk && canFullscreen()) sheet.head.insertAdjacentHTML('beforeend', '<button class="chipbtn" data-a="fullscreen"></button>');
      else if (!ctx.kiosk && isIOS() && !isStandalone()) sheet.head.insertAdjacentHTML('beforeend', '<span class="note">Full screen: Share → Add to Home Screen</span>');
      body.classList.add('display-settings');
      body.innerHTML = `
        <div class="display-appearance">
          <div class="section"><label class="label" for="open-themes">Themes</label>
            <button class="seg" id="open-themes" data-themes>
              <i aria-hidden="true"></i><span></span>${icon('right')}
            </button>
          </div>
          <div class="section"><div class="label">Mode</div>${MODES}</div>
        </div>
        <div class="section"><div class="label">Brightness</div>
          <div class="grid-auto">${BRIGHTNESS.map((p) => `<button class="seg" data-bright="${p}">${p}%</button>`).join('')}</div>
        </div>
        <div class="section"><div class="label">Screen sleep</div>
          <div class="grid-auto">${SLEEP.map((m) => `<button class="seg" data-sleep="${m}">${m ? `${m} min` : 'Never'}</button>`).join('')}</div>
        </div>
        <button class="btn" data-layout>${icon('grid')}Customize Home${icon('right')}</button>`;
      const brightness = () => {
        const v = storedBrightness();
        return v != null ? v : +(ctx.cfg.ui.brightness || 100);
      };
      const themes = body.querySelector('[data-themes]');
      const mark = () => {
        const name = THEMES[document.documentElement.dataset.themeName];
        themes.querySelector('span').textContent = name;
        themes.setAttribute('aria-label', `Themes, ${name}`);
        markModes(body);
        const bright = brightness();
        body.querySelectorAll('[data-bright]').forEach((b) => toggle(b, 'active', +b.dataset.bright === bright));
        const sleep = sleepMinutes(ctx);
        body.querySelectorAll('[data-sleep]').forEach((b) => toggle(b, 'active', +b.dataset.sleep === sleep));
      };
      mark();
      themes.addEventListener('click', () => openThemes(() => {
        mark();
        themes.focus({ preventScroll: true });
      }));
      body.addEventListener('click', (e) => {
        if (e.target.closest('[data-layout]')) { openHomeLayout(ctx); return; }
        const pick = e.target.closest('[data-pick]');
        if (pick) { setThemeMode(pick.dataset.pick); mark(); return; }
        const bright = e.target.closest('[data-bright]');
        if (bright) { saveBrightness(+bright.dataset.bright); mark(); return; }
        const sleep = e.target.closest('[data-sleep]');
        if (sleep) { saveSleep(+sleep.dataset.sleep); mark(); }
      });
      const cal = sheet.head.querySelector('[data-a="calibrate"]');
      if (cal) cal.addEventListener('click', () => { sheet.close(); openCalibration(ctx); });
      const fs = sheet.head.querySelector('[data-a="fullscreen"]');
      if (!fs) return null;
      const label = () => setHTML(fs, isFullscreen() ? `${icon('shrink')}Exit Full Screen` : `${icon('expand')}Full Screen`);
      label();
      fs.addEventListener('click', () => {
        setFullscreen(!isFullscreen()).catch(() => toast('Full Screen Not Allowed Here', 'warn', 3500, 'expand'));
      });
      // follows the browser's own way out too (Back on Android, Esc on a computer)
      return onFullscreenChange(label);
    },
  });
}
