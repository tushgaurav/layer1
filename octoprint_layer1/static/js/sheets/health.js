// Health (from More): how the computer OctoPrint runs on is holding up. Four meters (CPU use,
// CPU temperature, memory, storage), then the power supply and throttling since boot, then
// load, swap, uptime and cores. Read-only, and it asks /sysinfo only while it is open.
// The header's Processes button lists the programs using the most (processes.js).

import { icon } from '../icons.js';
import { refs, setText, setHTML, setData, setStyle, esc, clamp, fmtDuration } from '../util.js';
import { openSheet } from '../ui.js';
import { setHostModel } from '../host.js';
import { openProcesses } from './processes.js';

const POLL_MS = 3000;
const FIRST_GAP_MS = 1200; // CPU use is the change between two readings, so the second comes sooner
const TEMP_LIMIT = 85;     // °C: the Pi firmware throttles hard here; the temperature bar is a share of it

// vcgencmd get_throttled bits: the low ones are "now", the same bits 16 higher "since boot"
const UNDERVOLT = 1 << 0;
const CAPPED = 1 << 1;
const THROTTLED = 1 << 2;
const SOFT_LIMIT = 1 << 3;
const SLOWED = CAPPED | THROTTLED | SOFT_LIMIT;
const SINCE_BOOT = 16;

const GB = 1073741824;
const MB = 1048576;

/** Throttle bits + CPU temperature -> { tone, text, sub } for the power line. */
export function powerStatus(bits, temp) {
  if (bits == null) return { tone: 'muted', text: 'No power readings', sub: 'Only a Raspberry Pi reports them' };
  const hot = (bits & SOFT_LIMIT) || (temp != null && temp >= 80);
  if (bits & UNDERVOLT) return { tone: 'danger', text: 'Under-voltage now', sub: 'Use a stronger power supply' };
  if (bits & SLOWED) return { tone: 'warn', text: 'CPU slowed down now', sub: hot ? 'Too hot · add a heatsink or fan' : 'Check power and cooling' };
  if (bits & (UNDERVOLT << SINCE_BOOT)) return { tone: 'warn', text: 'Voltage dipped since boot', sub: 'Check the power supply' };
  if (bits & (SLOWED << SINCE_BOOT)) return { tone: 'warn', text: 'CPU slowed since boot', sub: 'It ran hot or short on power' };
  return { tone: 'ok', text: 'Power OK', sub: 'No dips or slowdowns since boot' };
}

/** "Raspberry Pi 4 Model B Rev 1.4" -> "Pi 4 Model B" */
export const shortModel = (m) => (m || '').replace(/^Raspberry\s+/i, '').replace(/\s+Rev\s+[\d.]+$/i, '').trim();

const level = (v, warn, danger) => (v == null ? 'muted' : v >= danger ? 'danger' : v >= warn ? 'warn' : 'ok');
const pctOf = (part, whole) => (part != null && whole ? (part / whole) * 100 : null);
const size = (n) => (n >= GB ? `${(n / GB).toFixed(1)} GB` : `${Math.round(n / MB)} MB`);
const pair = (used, total) => (total >= GB
  ? `${(used / GB).toFixed(1)} / ${(total / GB).toFixed(1)} GB`
  : `${Math.round(used / MB)} / ${Math.round(total / MB)} MB`);
const clock = (mhz) => (mhz >= 1000 ? `${(mhz / 1000).toFixed(1)} GHz` : `${mhz} MHz`);
const tempWord = (t) => (t >= 80 ? 'Hot' : t >= 70 ? 'Warm' : 'Normal');

function meter(key, glyph, label) {
  return `<div class="hmeter" data-r="${key}">
      <div class="qh"><span class="ic">${icon(glyph)}</span><span>${label}</span></div>
      <div class="hnum" data-r="${key}Val">…</div>
      <div class="hbar"><i data-r="${key}Bar"></i></div>
      <div class="hsub" data-r="${key}Sub"></div>
    </div>`;
}

export function openHealth(ctx) {
  return openSheet({
    title: 'Health',
    render(body, sheet) {
      sheet.head.insertAdjacentHTML('beforeend', `<span class="hmodel" data-r="model"></span><button class="chipbtn" data-a="procs">${icon('list')}Processes</button>`);
      sheet.head.querySelector('[data-a="procs"]').addEventListener('click', () => openProcesses(ctx));
      body.innerHTML = `
        <div class="health">
          <div class="hmeters">
            ${meter('cpu', 'cpu', 'CPU')}
            ${meter('temp', 'heat', 'Temp')}
            ${meter('mem', 'memory', 'Memory')}
            ${meter('disk', 'disk', 'Storage')}
          </div>
          <div class="statusline hpower" data-r="power"><i></i><span data-r="powerText">Checking…</span><small data-r="powerSub"></small></div>
          <div class="kvlist hkv" data-r="rows"></div>
        </div>`;
      const r = { ...refs(body), model: sheet.head.querySelector('[data-r="model"]') };

      let sys = null;
      let error = null;
      let polls = 0;
      let timer = null;
      let closed = false;

      // value: a number (shown with its unit) or text; pct fills the bar
      const setMeter = (key, { value, unit = '', pct = null, tone, sub = '' }) => {
        setData(r[key], 'tone', tone);
        setHTML(r[`${key}Val`], typeof value === 'number' ? `<b>${Math.round(value)}</b><small>${unit}</small>` : `<b>${esc(value)}</b>`);
        setStyle(r[`${key}Bar`], 'width', `${pct == null ? 0 : clamp(pct, 0, 100).toFixed(1)}%`);
        setText(r[`${key}Sub`], sub);
      };
      const row = ([label, value]) => `<div class="kv"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;

      function render() {
        if (!sys) {
          const blank = error ? '—' : '…';
          for (const key of ['cpu', 'temp', 'mem', 'disk']) setMeter(key, { value: blank, tone: error ? 'muted' : null });
          setData(r.power, 'tone', error ? 'muted' : null);
          setText(r.powerText, error || 'Checking…');
          setText(r.powerSub, '');
          setHTML(r.rows, [['Load', blank], ['Uptime', blank], ['Swap', blank], ['Cores', blank]].map(row).join(''));
          return;
        }
        setHostModel(sys.model);
        setText(r.model, shortModel(sys.model));

        // CPU: the first reading has nothing to compare with yet; a plugin that predates this
        // page (OctoPrint not restarted since the update) sends no "cpu" at all
        const cpu = sys.cpu;
        const freq = sys.cpuFreq && sys.cpuFreq.cur ? clock(sys.cpuFreq.cur) : '';
        if (cpu != null) setMeter('cpu', { value: cpu, unit: '%', pct: cpu, tone: level(cpu, 80, 95), sub: freq });
        else setMeter('cpu', { value: polls < 2 && 'cpu' in sys ? '…' : '—', tone: 'muted', sub: 'cpu' in sys ? freq : 'Needs restart' });

        const t = sys.cpuTemp;
        setMeter('temp', t != null
          ? { value: t, unit: '°C', pct: pctOf(t, TEMP_LIMIT), tone: level(t, 70, 80), sub: tempWord(t) }
          : { value: '—', tone: 'muted' });

        const m = sys.mem;
        const memUsed = m && m.available != null ? m.total - m.available : null;
        const memPct = pctOf(memUsed, m && m.total);
        setMeter('mem', memPct != null
          ? { value: memPct, unit: '%', pct: memPct, tone: level(memPct, 85, 95), sub: pair(memUsed, m.total) }
          : { value: '—', tone: 'muted' });

        const d = sys.disk;
        const diskPct = d ? pctOf(d.total - d.free, d.total) : null;
        setMeter('disk', diskPct != null
          ? { value: diskPct, unit: '%', pct: diskPct, tone: level(diskPct, 90, 95), sub: `${size(d.free)} free` }
          : { value: '—', tone: 'muted' });

        const p = powerStatus(sys.throttled, t);
        setData(r.power, 'tone', p.tone);
        setText(r.powerText, p.text);
        setText(r.powerSub, p.sub);

        const sw = sys.swap;
        const load = Array.isArray(sys.load) ? sys.load.map((v) => v.toFixed(2)).join(' · ') : '—';
        setHTML(r.rows, [
          ['Load', load],
          ['Uptime', sys.uptime != null ? fmtDuration(sys.uptime) : '—'],
          ['Swap', !sw ? '—' : sw.total ? pair(sw.total - sw.free, sw.total) : 'Off'],
          ['Cores', sys.cores || '—'],
        ].map(row).join(''));
      }

      async function tick() {
        timer = null;
        if (!ctx.client || !ctx.client.sysinfo) {
          error = 'Not available';
        } else {
          try {
            sys = await ctx.client.sysinfo();
            error = null;
          } catch (e) {
            sys = null;
            error = e && e.status === 403 ? 'No permission' : 'Not available';
          }
        }
        polls += 1;
        if (closed) return;
        render();
        timer = setTimeout(tick, polls === 1 ? FIRST_GAP_MS : POLL_MS);
      }

      render();
      tick();
      return () => {
        closed = true;
        clearTimeout(timer);
      };
    },
  });
}
