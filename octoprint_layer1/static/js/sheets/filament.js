// Filament load / unload for a Bowden setup (set filament.bowdenLength for your printer).
// Moves are split into short chunks because Marlin refuses single
// extrusions longer than EXTRUDE_MAXLENGTH (often 200 mm).
// While a print is running, Change Filament (sheets/change.js) takes over.

import { icon } from '../icons.js';
import { refs, setText, setData, esc, toggle, fmtTemp, show } from '../util.js';
import { IDLE, ACTIVE, phaseOf } from '../model.js';
import { openSheet, attempt, toast } from '../ui.js';
import { startChange } from './change.js';

function chunks(total, size) {
  const out = [];
  let left = total;
  while (left > 0.001) {
    const c = Math.min(size, left);
    out.push(Math.round(c * 100) / 100);
    left -= c;
  }
  return out;
}

// Each one is a list of [mm of filament (negative pulls it back), feed in mm/min].

export function loadMoves(f) {
  const fast = Math.max(0, f.bowdenLength - f.fastFeedStopShort);
  return [
    ...chunks(fast, f.chunk).map((l) => [l, f.fastFeed]),
    ...chunks(f.purgeLength, f.chunk).map((l) => [l, f.purgeFeed]),
  ];
}

export function unloadMoves(f) {
  return [
    [10, f.purgeFeed], // soften and shape the tip first
    ...chunks(f.bowdenLength + f.unloadExtra, f.chunk).map((l) => [-l, f.fastFeed]),
  ];
}

export const purgeMoves = (f) => [[20, f.purgeFeed]];

/** How long the moves take once the nozzle is hot. */
export const moveSeconds = (moves) => moves.reduce((s, [mm, feed]) => s + Math.abs(mm) / (feed / 60), 0);

/** Heat, then run the moves in relative E (M83), then back to absolute E (M82). */
function sequence(temp, moves) {
  return {
    commands: ['M83', `M109 S${temp}`, ...moves.map(([mm, feed]) => `G1 E${mm} F${feed}`), 'M82'],
    seconds: moveSeconds(moves),
  };
}

export const loadSequence = (temp, f) => sequence(temp, loadMoves(f));
export const unloadSequence = (temp, f) => sequence(temp, unloadMoves(f));
export const purgeSequence = (temp, f) => sequence(temp, purgeMoves(f));

const VERB = { load: 'Loading', unload: 'Unloading', purge: 'Purging' };
const DONE = {
  load: 'Loaded — filament should be coming out of the nozzle.',
  unload: 'Unloaded — pull the filament out of the extruder.',
  purge: 'Purged 20 mm.',
};

export function openFilament(ctx) {
  const { store, cfg } = ctx;
  const f = cfg.filament;
  const presets = cfg.presets;
  const t0 = store.get().temps.tool0;
  let mat = Math.max(0, presets.findIndex((p) => t0 && Math.round(t0.target) === p.nozzle));
  let op = null; // { kind, temp, heatedAt, seconds }
  let tick = null;

  openSheet({
    title: 'Filament',
    render(body) {
      // While a print runs, Load / Unload / Purge make way for Change Filament
      body.innerHTML = `
        <div data-r="idleOnly">
          <div class="section"><div class="label">Material <em>sets the nozzle temperature</em></div>
            <div class="grid-auto">${presets.map((p, i) => `<button class="seg" data-mat="${i}">${esc(p.name)}<small>${p.nozzle}°</small></button>`).join('')}</div>
          </div>
          <div class="row-actions" style="margin-bottom:10px">
            <button class="btn primary" data-op="load" style="height:54px">${icon('extrude')}Load</button>
            <button class="btn" data-op="unload" style="height:54px">${icon('retract')}Unload</button>
            <button class="btn ghost" data-op="purge" style="height:54px">Purge 20 mm</button>
          </div>
        </div>
        <div class="statusline" data-r="status"><i></i><span data-r="text"></span></div>
        <button class="btn primary hidden" data-r="change" style="height:54px;width:100%;margin-top:10px">${icon('spool')}Change Filament</button>
        <div class="note" style="margin-top:8px">Bowden tube length is set to ${f.bowdenLength} mm. If loading stops short or pushes too far, measure yours and change <b>filament.bowdenLength</b> in the config.</div>`;
      const r = refs(body);
      const matBtns = [...body.querySelectorAll('[data-mat]')];
      const opBtns = [...body.querySelectorAll('[data-op]')];

      body.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b === r.change) { startChange(ctx); return; }
        if (b.dataset.mat) { mat = +b.dataset.mat; render(store.get()); return; }
        if (b.dataset.op) {
          const kind = b.dataset.op;
          const temp = presets[mat].nozzle;
          const seq = kind === 'load' ? loadSequence(temp, f) : kind === 'unload' ? unloadSequence(temp, f) : purgeSequence(temp, f);
          attempt(async () => {
            await ctx.client.gcode(seq.commands);
            op = { kind, temp, heatedAt: null, seconds: seq.seconds };
            toast(`${VERB[kind]} ${presets[mat].name}`, 'accent', 3500, 'spool');
            render(store.get());
          });
        }
      });

      function render(s) {
        matBtns.forEach((b) => toggle(b, 'active', +b.dataset.mat === mat));
        const ph = phaseOf(s);
        const idle = IDLE.has(ph);
        const printing = ACTIVE.has(ph) && ph !== 'cancelling';
        opBtns.forEach((b) => { b.disabled = !idle; });
        show(r.change, printing);
        show(r.idleOnly, !printing);
        const t = s.temps.tool0 || {};
        let text = `Pick a material, then Load or Unload. The nozzle heats to ${presets[mat].nozzle}° first.`;
        let tone = null;
        if (printing) {
          text = 'A print is running. Change Filament parks the nozzle, swaps the filament, and the print carries on where it stopped.';
          tone = 'accent';
        } else if (!idle) {
          text = 'Not available while the printer is busy or disconnected.';
          tone = 'warn';
        } else if (op) {
          if (!op.heatedAt && t.actual != null && t.actual >= op.temp - 3) op.heatedAt = Date.now();
          if (!op.heatedAt) {
            text = `Heating nozzle to ${op.temp}° · now ${fmtTemp(t.actual)}°`;
            tone = 'heat';
          } else {
            const left = Math.ceil(op.seconds - (Date.now() - op.heatedAt) / 1000);
            if (left > 0) { text = `${VERB[op.kind]} filament… ≈ ${left} s`; tone = 'accent'; }
            else { text = DONE[op.kind]; tone = 'ok'; }
          }
        }
        setText(r.text, text);
        setData(r.status, 'tone', tone);
      }

      render(store.get());
      const unsub = store.subscribe(render);
      tick = setInterval(() => render(store.get()), 1000);
      return () => { unsub(); clearInterval(tick); };
    },
  });
}
