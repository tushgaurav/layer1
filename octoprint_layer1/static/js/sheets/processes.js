// Processes (from Health's header): the five programs using the most CPU or memory on the
// computer OctoPrint runs on, sorted by either. A program's processes are added together
// (Chromium runs several). Read-only, and it asks /processes only while it is open.

import { refs, setText, setHTML, toggle, esc } from '../util.js';
import { openSheet } from '../ui.js';

const POLL_MS = 3000;
const FIRST_GAP_MS = 1200; // CPU share is the change between two readings, so the second comes sooner
const SHOW = 5;
const SORTS = [['cpu', 'CPU'], ['mem', 'Memory']];

let sortBy = 'cpu'; // kept while the screen runs

const GB = 1073741824;
const MB = 1048576;
const memText = (n) => (n >= GB ? `${(n / GB).toFixed(1)}<small>GB</small>` : n >= MB ? `${Math.round(n / MB)}<small>MB</small>` : '<1<small>MB</small>');

/** The rows to show: by CPU (memory breaks ties) or by memory. Until CPU has been measured, by memory. */
export function topPrograms(list, by) {
  const measured = list.some((p) => p.cpu != null);
  const cmp = by === 'cpu' && measured
    ? (a, b) => (b.cpu || 0) - (a.cpu || 0) || b.mem - a.mem
    : (a, b) => b.mem - a.mem;
  return list.slice().sort(cmp).slice(0, SHOW);
}

export function openProcesses(ctx) {
  return openSheet({
    title: 'Processes',
    render(body, sheet) {
      sheet.head.insertAdjacentHTML('beforeend', `<div class="trange">${SORTS.map(([k, label]) => `<button class="seg" data-sort="${k}">${label}</button>`).join('')}</div>`);
      body.innerHTML = `
        <div class="procs">
          <div class="proc-head"><span data-r="count">Programs</span><span data-col="cpu">CPU</span><span data-col="mem">Memory</span></div>
          <div class="proclist" data-r="rows"></div>
        </div>`;
      const r = refs(body);
      const segs = [...sheet.head.querySelectorAll('[data-sort]')];
      const cols = [...body.querySelectorAll('[data-col]')];

      let data = null;
      let error = null;
      let polls = 0;
      let timer = null;
      let closed = false;

      function render() {
        segs.forEach((b) => toggle(b, 'active', b.dataset.sort === sortBy));
        cols.forEach((c) => toggle(c, 'active', c.dataset.col === sortBy));
        const list = data && Array.isArray(data.processes) ? data.processes : null;
        if (!list || !list.length) {
          setText(r.count, 'Programs');
          const msg = error || (polls ? 'Not available on this system' : 'Checking…');
          setHTML(r.rows, `<div class="proc-empty">${esc(msg)}</div>`);
          return;
        }
        setText(r.count, `${data.count} processes`);
        setHTML(r.rows, topPrograms(list, sortBy).map((p) => {
          const cpu = p.cpu != null ? `${p.cpu.toFixed(1)}<small>%</small>` : polls < 2 ? '…' : '—';
          return `<div class="proc">
              <div class="pname"><b>${esc(p.name)}</b>${p.count > 1 ? `<small>${p.count} processes</small>` : ''}</div>
              <b class="pval${sortBy === 'cpu' ? ' active' : ''}">${cpu}</b>
              <b class="pval${sortBy === 'mem' ? ' active' : ''}">${memText(p.mem)}</b>
            </div>`;
        }).join(''));
      }

      async function tick() {
        timer = null;
        if (!ctx.client || !ctx.client.processes) {
          error = 'Not available';
        } else {
          try {
            data = await ctx.client.processes();
            error = null;
          } catch (e) {
            data = null;
            // an older plugin (OctoPrint not restarted since the update) has no /processes yet
            error = e && e.status === 403 ? 'No permission'
              : e && e.status === 404 ? 'Restart OctoPrint to finish updating Layer1.' : 'Not available';
          }
        }
        polls += 1;
        if (closed) return;
        render();
        timer = setTimeout(tick, polls === 1 ? FIRST_GAP_MS : POLL_MS);
      }

      sheet.head.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sort]');
        if (!b) return;
        sortBy = b.dataset.sort;
        render();
      });
      render();
      tick();
      return () => {
        closed = true;
        clearTimeout(timer);
      };
    },
  });
}
