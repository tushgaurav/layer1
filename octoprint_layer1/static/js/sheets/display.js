// Display: dark or light theme, brightness, screen sleep, and in the header, the things
// needed once: touch calibration on the attached screen (when taps land in the wrong place),
// Full Screen in a phone or tablet browser (to hide its address bar).

import { icon } from '../icons.js';
import { toggle, setHTML } from '../util.js';
import { openSheet, toast } from '../ui.js';
import { currentTheme, setTheme, saveSleep, storedBrightness, saveBrightness } from '../session.js';
import { sleepMinutes } from '../sleep.js';
import { openHomeLayout } from './home-layout.js';
import { openCalibration } from './calibrate.js';
import { canFullscreen, isFullscreen, setFullscreen, onFullscreenChange, isIOS, isStandalone } from '../fullscreen.js';

const OPTIONS = [
  { id: 'dark', name: 'Dark', icon: 'moon' },
  { id: 'light', name: 'Light', icon: 'sun' },
];
const SLEEP = [0, 2, 5, 15, 30];
const BRIGHTNESS = [100, 75, 50, 30]; // 30 is the floor: dimmer and the setting is hard to find again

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
        <div class="section"><div class="label">Theme</div>
          <div class="display-pick">
            ${OPTIONS.map((o) => `<button class="seg" data-pick="${o.id}">${icon(o.icon)}${o.name}</button>`).join('')}
          </div>
        </div>
        <div class="section"><div class="label">Brightness <em>dims the picture · the backlight stays on</em></div>
          <div class="grid-auto">${BRIGHTNESS.map((p) => `<button class="seg" data-bright="${p}">${p}%</button>`).join('')}</div>
        </div>
        <div class="section"><div class="label">Screen sleep <em>goes dark after no touches · tap to wake</em></div>
          <div class="grid-auto">${SLEEP.map((m) => `<button class="seg" data-sleep="${m}">${m ? `${m} min` : 'Never'}</button>`).join('')}</div>
        </div>
        <button class="btn" data-layout>${icon('grid')}Customize Home${icon('right')}</button>`;
      const brightness = () => {
        const v = storedBrightness();
        return v != null ? v : +(ctx.cfg.ui.brightness || 100);
      };
      const mark = () => {
        body.querySelectorAll('[data-pick]').forEach((b) => toggle(b, 'active', b.dataset.pick === currentTheme()));
        const bright = brightness();
        body.querySelectorAll('[data-bright]').forEach((b) => toggle(b, 'active', +b.dataset.bright === bright));
        const sleep = sleepMinutes(ctx);
        body.querySelectorAll('[data-sleep]').forEach((b) => toggle(b, 'active', +b.dataset.sleep === sleep));
      };
      mark();
      body.addEventListener('click', (e) => {
        if (e.target.closest('[data-layout]')) { openHomeLayout(ctx); return; }
        const pick = e.target.closest('[data-pick]');
        if (pick) { setTheme(pick.dataset.pick); mark(); return; }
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
