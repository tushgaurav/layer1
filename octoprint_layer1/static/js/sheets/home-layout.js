// The two columns mirror Home. Edit a draft so Back and rail navigation always cancel.
import { icon } from '../icons.js';
import { setHTML, toggle } from '../util.js';
import { openSheet } from '../ui.js';
import { saveHomeLayout } from '../session.js';
import { DEFAULT_HOME, PANELS, STATS } from '../home-layout.js';

function pickStat(stats, index, update) {
  openSheet({
    title: `Print Stat ${index + 1}`,
    render(body, sheet) {
      body.innerHTML = `<div class="stat-options">${Object.entries(STATS).map(([id, stat]) => {
        const slot = stats.indexOf(id);
        const swap = id !== 'none' && slot >= 0 && slot !== index;
        return `<button class="seg ${id === stats[index] ? 'active' : ''}" data-stat="${id}">
          ${icon(stat.icon)}${stat.label}${swap ? `<small>Swap with ${slot + 1}</small>` : ''}
        </button>`;
      }).join('')}</div>`;
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-stat]');
        if (!b) return;
        const id = b.dataset.stat;
        const other = stats.indexOf(id);
        if (id !== 'none' && other >= 0) stats[other] = stats[index];
        stats[index] = id;
        update();
        sheet.close();
      });
    },
  });
}

export function openHomeLayout(ctx) {
  const copy = (layout) => ({ ...layout, stats: [...layout.stats] });
  let draft = copy(ctx.store.get().homeLayout);
  openSheet({
    title: 'Customize Home',
    render(body, sheet) {
      sheet.head.insertAdjacentHTML('beforeend', `<button class="chipbtn" data-reset>${icon('again')}Reset</button>`);
      body.innerHTML = `
        <div class="home-editor">
          <div class="panel-pick">
            <div class="label">Main panel</div>
            ${Object.entries(PANELS).map(([id, panel]) => `
              <button class="seg" data-panel="${id}">${icon(panel.icon)}${panel.label}${icon('check')}</button>`).join('')}
          </div>
          <div class="stat-pick">
            <div class="label">Print stats</div>
            ${draft.stats.map((_, i) => `<button class="btn" data-slot="${i}"></button>`).join('')}
          </div>
          <div class="row-actions">
            <button class="btn" data-swap>${icon('move')}Swap Sides</button>
            <button class="btn primary" data-save>${icon('check')}Save Layout</button>
          </div>
        </div>`;
      const editor = body.firstElementChild;
      function update() {
        toggle(editor, 'panel-right', draft.right);
        for (const b of editor.querySelectorAll('[data-panel]')) {
          const selected = b.dataset.panel === draft.panel;
          toggle(b, 'active', selected);
          b.setAttribute('aria-pressed', selected);
        }
        for (const b of editor.querySelectorAll('[data-slot]')) {
          const i = +b.dataset.slot;
          const stat = STATS[draft.stats[i]];
          setHTML(b, `${icon(stat.icon)}${stat.label}${icon('right')}`);
          b.setAttribute('aria-label', `Print stat ${i + 1}, ${stat.label}`);
        }
      }
      sheet.head.querySelector('[data-reset]').onclick = () => { draft = copy(DEFAULT_HOME); update(); };
      editor.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-save')) {
          saveHomeLayout(ctx.store, draft);
          ctx.go('home');
          return;
        }
        if (b.dataset.slot != null) { pickStat(draft.stats, +b.dataset.slot, update); return; }
        if (b.dataset.panel) draft.panel = b.dataset.panel;
        if (b.hasAttribute('data-swap')) draft.right = !draft.right;
        update();
      });
      update();
    },
  });
}
