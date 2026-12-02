// Change Filament: swap the filament partway through a print. It starts from a colour change
// the slicer put in the file (M600), from a runout sensor, or from Change Filament (Home while
// paused, Tune, or More → Filament while printing).
//
// The page shows the same four steps either way (Unload, Insert, Purge, Resume), but who does
// the work depends on the firmware:
//
// Printer-led. Firmware that knows M600 (Marlin with ADVANCED_PAUSE_FEATURE) parks, unloads,
//   waits, loads and purges by itself. Its questions ("Nozzle Parked", then "Purge More" or
//   "Continue") reach us through OctoPrint's bundled Action Command Prompt plugin, and are
//   answered through it (M876, which OctoPrint sends past its queue). Firmware without host
//   prompts says "Insert filament and send M108" in the log instead; Continue then sends M108,
//   which OctoPrint also sends at once.
//
// Screen-led. Firmware without M600 answers 'Unknown command: "M600"', and an OctoPrint set to
//   block M600 logs that it didn't send it. Then this page does the change: pause the print,
//   ask where the nozzle is (M114), lift and park it, run the Filament page's unload, load and
//   purge, then put the nozzle back, set E back to where the print left it, and resume. Each
//   extrusion starts from G92 E0, so it is the same length whether the print uses absolute
//   or relative E (M82 / M83), and the print's own mode is never touched.

import { icon } from '../icons.js';
import { refs, setText, setData, show, esc, fmtTemp } from '../util.js';
import { ACTIVE, phaseOf } from '../model.js';
import { openSheet, attempt, toast, confirmDialog, scrim, numberPad } from '../ui.js';
import { wake } from '../sleep.js';
import { loadMoves, unloadMoves, purgeMoves, moveSeconds } from './filament.js';

const STEPS = [['unload', 'Unload'], ['insert', 'Insert'], ['purge', 'Purge'], ['resume', 'Resume']];

const RETRACT = 2;          // mm pulled back before the nozzle travels, and pushed back after
const RETRACT_FEED = 1800;  // mm/min
const PARK_INSET = 10;      // mm in from the front edge of the bed
const LOCATE_MS = 20000;    // screen-led: how long to wait for M114's answer
const RESUME_MS = 15000;    // printer-led: how long to wait for the print to carry on
const QUIET_MS = 60000;     // printer-led: after this long with nothing from the printer, say so
const ECHO_GRACE_MS = 4000; // log lines arrive late: ignore "insert filament" this soon after answering
const NUDGE = 10;           // mm for Extrude / Retract on the Insert step (screen-led)

// Lines in OctoPrint's terminal log. OctoPrint 2 marks sent lines ">>>" and received ones "<<<";
// older versions "Send:" and "Recv:".
const SENT_M600 = /^(?:Send:|>>>)\s*(?:N\d+\s+)?M600\b/i;
const UNKNOWN_M600 = /^(?:Recv:|<<<).*unknown command.*M600/i;
const BLOCKED_M600 = /not sending M600\b/i;                  // "...as it's configured as a blocked command"
const ACTION = /^(?:Recv:|<<<)\s*\/\/\s*action:\s*(\w+)(.*)$/i; // "//action:paused filament_runout 0"
const INSERT = /^(?:Recv:|<<<)\s*echo:\s*insert filament/i;     // "Insert filament and send M108"
const HEAT = /^(?:Recv:|<<<)\s*echo:.*heat nozzle/i;            // "Send M108 to heat nozzle" (heater timed out)
const POSITION = /^(?:Recv:|<<<)\s*X:(-?[\d.]+)\s*Y:(-?[\d.]+)\s*Z:(-?[\d.]+)(?:\s*E:(-?[\d.]+))?/;
const FEED = /^(?:Send:|>>>)\s*(?:N\d+\s+)?G[01]\b[^;*]*?\bF(\d+(?:\.\d+)?)/i;

// What Marlin's M600 questions mean. starts: the question alone shows a change is under way.
// The "is the new colour through?" question is the one with a Purge choice (see classify).
const PROMPTS = [
  { re: /filament\s*runout/i, step: 'unload', runout: true, starts: true },
  { re: /heater timeout/i, step: 'insert', reheat: true, starts: true },
  { re: /nozzle parked|load filament|insert filament|reheat/i, step: 'insert', starts: true },
  { re: /^pause$/i, step: 'unload' },
  { re: /^resuming/i, step: 'resume' },
];
const DISMISS = /^dismiss$/i; // the only choice on a question that is really just news

// screen-led: which step each state belongs to
const SCREEN_STEP = {
  pausing: 'unload', locating: 'unload', parking: 'unload', parked: 'unload', unloading: 'unload',
  unloaded: 'insert', loading: 'purge', purging: 'purge', loaded: 'purge', returning: 'resume',
};
const VERB = { unload: 'Unloading', load: 'Loading', purge: 'Purging', extrude: 'Extruding', retract: 'Retracting' };

let app = null;      // the app's ctx, from watchFilamentChange
let fc = null;       // the change under way, or null
let view = null;     // the open page (a sheet), or null
let asked = null;    // closes the printer question on screen that isn't about filament
let lastFeed = null; // the print's last G0/G1 feed rate, set again after a screen-led change
let noM600 = false;  // the firmware said it doesn't know M600 (remembered until the page reloads)
let started = false;

// ~~ G-code for the screen-led change (exported for tests)

/** Extrusions that come out the same in absolute or relative E: each starts from G92 E0. */
export function eMoves(moves) {
  return moves.flatMap(([mm, feed]) => ['G92 E0', `G1 E${mm} F${feed}`]);
}

/** Where the nozzle waits: filament.park if set, else the middle of the front edge. */
export function parkPoint(cfg) {
  const park = cfg.filament.park;
  if (Array.isArray(park) && park.length === 2 && park.every(Number.isFinite)) return { x: park[0], y: park[1] };
  const [w, d] = cfg.printer.buildVolume;
  return cfg.printer.origin === 'center' ? { x: 0, y: -d / 2 + PARK_INSET } : { x: w / 2, y: PARK_INSET };
}

/** Pull back a little, lift, and move to the park point. Feeds are the Level Bed ones. */
export function parkSequence(cfg) {
  const p = parkPoint(cfg);
  return [
    ...eMoves([[-RETRACT, RETRACT_FEED]]),
    'G91', `G1 Z${cfg.filament.parkLift} F${cfg.level.zFeed}`, 'G90',
    `G1 X${p.x} Y${p.y} F${cfg.level.travelFeed}`,
  ];
}

/**
 * Back to pos (from M114) and ready to carry on: over the spot, down, push the filament
 * back to the nozzle, then E and the feed rate as the print left them.
 */
export function returnSequence(pos, { retracted, feed }, cfg) {
  return [
    ...(retracted ? [] : eMoves([[-RETRACT, RETRACT_FEED]])),
    'G90',
    `G1 X${pos.x} Y${pos.y} F${cfg.level.travelFeed}`,
    `G1 Z${pos.z} F${cfg.level.zFeed}`,
    ...eMoves([[RETRACT, RETRACT_FEED]]),
    ...(pos.e != null ? [`G92 E${pos.e}`] : []),
    ...(feed ? [`G1 F${feed}`] : []),
  ];
}

// ~~ the change's life

const state = () => app.store.get();
const printing = () => ACTIVE.has(phaseOf(state()));

/** Tell the rest of the app (Home's buttons) what is going on. */
function update() {
  app.store.set({ change: fc && { mode: fc.mode, step: fc.step, state: fc.state || null } });
}

function begin(mode, extra = {}) {
  if (fc) clearTimeout(fc.timer);
  fc = {
    mode, step: 'unload', since: Date.now(), runout: false,
    prompt: null, said: '', waiting: '', heard: false, usesPrompts: false, m108: false, reheat: false, answeredAt: 0,
    ...extra,
  };
  update();
  wake(app);
  openChange(app);
}

function finish(message, tone = 'ok') {
  if (!fc) return;
  clearTimeout(fc.timer);
  fc = null;
  update();
  if (view) view.close();
  if (message) toast(message, tone, 5000, 'spool');
}

// screen-led: backed out before loading anything (Resume Print while parked)
const doneText = () => (fc.mode === 'screen' && !fc.loaded ? 'Print Resumed' : 'Filament Changed');

function errorText(e) {
  if (e && e.status === 409) return 'The printer is busy or not connected.';
  return (e && e.message) || String(e);
}

/** Change Filament, from a button: ask first, then let the printer's own M600 do it if it can. */
export async function startChange(ctx) {
  app = app || ctx;
  if (fc) { openChange(ctx); return; }
  const ok = await confirmDialog({
    title: 'Change filament now?',
    body: 'The nozzle parks and the old filament comes out. Load the new one, and the print carries on where it stopped.',
    confirm: 'Change Filament',
  });
  const ph = phaseOf(state());
  if (!ok || fc || !ACTIVE.has(ph) || ph === 'cancelling') return;
  if (noM600) { startScreen(); return; }
  begin('printer', { waiting: 'Asking the printer to park…' });
  const me = fc;
  const sent = await attempt(async () => { await ctx.client.gcode('M600'); return true; });
  if (!sent && fc === me) finish(null);
}

/** The change is ours to do: pause, then locate (see onStore). */
function startScreen(runout = false) {
  const was = fc;
  // printTemp: the print's nozzle temperature, set again before it resumes. temp: what the
  // change heats to (unload, load, purge, nudges), which the header's chip can change.
  const temp = printTempNow();
  begin('screen', {
    state: 'pausing', runout: runout || !!(was && was.runout), printTemp: temp, temp,
    pos: null, feed: null, op: null, retracted: false, loaded: false, error: '', retry: null,
  });
  const ph = phaseOf(state());
  if (ph === 'printing' || ph === 'resuming') attempt(() => app.client.pause());
  else if (ph === 'paused') locate();
}

export function watchFilamentChange(ctx, client) {
  app = ctx;
  client.on('logs', onLogs);
  client.on('prompt', onPrompt);
  client.on('event', onEvent);
  client.on('link', (link) => { if (link === 'online') fetchPrompt(client); });
  if (started) return;
  started = true;
  ctx.store.subscribe(onStore);
  setInterval(tickOp, 1000);
}

/** A question already open when the screen connects (OctoPrint only pushes new ones). */
function fetchPrompt(client) {
  if (!client.prompt) return;
  client.prompt()
    .then((p) => { if (p && p.text) onPrompt({ action: 'show', text: p.text, choices: p.choices }); })
    .catch(() => { /* plugin off, or no permission: the printer's questions just don't show here */ });
}

function onStore(s) {
  if (!fc || s.link !== 'online') return;
  const ph = phaseOf(s);
  // the print ended, or the printer went away
  if (!ACTIVE.has(ph)) { setTimeout(() => finish(null), 0); return; }
  if (fc.mode !== 'screen') return;
  if (fc.state === 'pausing' && ph === 'paused') setTimeout(() => { if (fc && fc.state === 'pausing') locate(); }, 0);
  if (fc.state === 'returning' && ph === 'printing') setTimeout(() => { if (fc && fc.state === 'returning') finish(doneText()); }, 0);
}

function onEvent(type) {
  if (!fc) return;
  if (type === 'PrintResumed') {
    if (fc.mode === 'printer' || fc.state === 'returning') finish(doneText());
    // resumed from somewhere else (OctoPrint's own page) with the nozzle still parked
    else finish('Print Resumed Elsewhere · Check the Print', 'danger');
  } else if (['PrintDone', 'PrintFailed', 'PrintCancelled', 'Disconnected'].includes(type)) {
    finish(null);
  }
}

function onLogs(lines) {
  const ph = phaseOf(state());
  const track = ph === 'printing' || ph === 'pausing'; // the print's own moves, not a pause script's or ours
  for (const raw of lines) {
    const line = String(raw);
    let m;
    if (track && (m = FEED.exec(line))) lastFeed = +m[1];
    if (line.includes('M600')) {
      if (SENT_M600.test(line)) onM600Sent();
      else if (UNKNOWN_M600.test(line)) onNoM600(false);
      else if (BLOCKED_M600.test(line)) onNoM600(true);
    } else if ((m = ACTION.exec(line))) {
      onAction(m[1].toLowerCase(), m[2] || '');
    } else if (INSERT.test(line) || HEAT.test(line)) {
      onFirmwareWaits(HEAT.test(line));
    } else if (fc && fc.state === 'locating' && (m = POSITION.exec(line))) {
      onPosition(m);
    }
  }
}

// ~~ printer-led

function onM600Sent() {
  if (fc) {
    if (fc.mode === 'printer' && !fc.heard) { fc.waiting = 'Parking and unloading…'; update(); }
    return;
  }
  if (!printing()) return;
  // a later colour change on firmware that already said no: straight to the screen-led change
  if (noM600) startScreen();
  else begin('printer', { waiting: 'Parking and unloading…' });
}

function onNoM600(blocked) {
  if (!blocked) noM600 = true;
  if (fc && fc.mode === 'screen') return;
  if (!printing()) { finish(null); return; }
  toast(blocked ? 'Changing Filament from the Screen' : 'Printer Can’t Do M600 · Changing from the Screen', blocked ? 'muted' : 'warn', 6000, 'spool');
  startScreen();
}

function onAction(name, rest) {
  const runout = name === 'out_of_filament' || /filament_runout/i.test(rest);
  if (fc) {
    if (fc.mode === 'printer') fc.heard = true;
    if (runout) fc.runout = true;
    update();
    return;
  }
  if (!runout || !printing()) return;
  // "paused": the firmware runs its own M600; "pause": it asks OctoPrint to pause, and the rest is ours
  if (name === 'paused') begin('printer', { runout: true, heard: true, waiting: 'Parking and unloading…' });
  else startScreen(true);
}

/** "Insert filament and send M108": firmware without host prompts is waiting. */
function onFirmwareWaits(heat) {
  if (fc && (fc.mode !== 'printer' || fc.usesPrompts || Date.now() - fc.answeredAt < ECHO_GRACE_MS)) return;
  if (!fc) {
    if (!printing()) return;
    begin('printer');
  }
  Object.assign(fc, { heard: true, m108: true, reheat: heat, step: 'insert', waiting: '' });
  update();
}

function classify(p) {
  if (p.choices.some((c) => /purge/i.test(c))) return { step: 'purge', starts: true };
  return PROMPTS.find((k) => k.re.test(p.text)) || null;
}

function onPrompt(data) {
  if (!data) return;
  if (data.action === 'close') {
    closeAsked();
    if (fc && fc.prompt) { fc.prompt = null; update(); }
    return;
  }
  if (data.action !== 'show') return;
  const p = { text: String(data.text || '').trim(), choices: (Array.isArray(data.choices) ? data.choices : []).map(String) };
  const kind = classify(p);
  if (!fc && kind && kind.starts && printing()) begin('printer');
  if (fc && fc.mode === 'printer') applyPrompt(p, kind);
  else showAsked(p);
}

function applyPrompt(p, kind) {
  Object.assign(fc, { heard: true, usesPrompts: true, said: p.text, m108: false });
  if (kind) {
    fc.step = kind.step;
    fc.reheat = !!kind.reheat;
    if (kind.runout) fc.runout = true;
  }
  fc.prompt = p.choices.some((c) => !DISMISS.test(c)) ? p : null;
  if (fc.prompt) fc.waiting = '';
  if (fc.step === 'resume') waitForResume();
  update();
}

/** What happens next, once a question is answered (choice: what was picked). */
function afterAnswer(choice) {
  fc.prompt = null;
  fc.answeredAt = Date.now();
  if (/reheat/i.test(choice)) {
    fc.waiting = 'Heating the nozzle back up…';
  } else if (/purge/i.test(choice)) {
    fc.waiting = 'Purging some more…';
  } else if (fc.step === 'insert') {
    fc.step = 'purge';
    fc.waiting = 'Loading the new filament…';
  } else if (fc.step === 'purge') {
    fc.step = 'resume';
    fc.waiting = 'Putting the nozzle back…';
    waitForResume();
  }
  update();
}

async function answer(i) {
  const me = fc;
  const choice = fc.prompt && fc.prompt.choices[i];
  if (choice == null) return;
  try {
    await app.client.promptSelect(i);
  } catch (e) {
    if (fc === me && e && e.status === 409) { fc.prompt = null; update(); } // the question is gone already
    toast(errorText(e), 'danger', 5000);
    return;
  }
  if (fc === me) afterAnswer(choice);
}

async function continueM108() {
  const me = fc;
  await app.client.gcode('M108'); // OctoPrint sends M108 at once, past the queue
  if (fc !== me) return;
  fc.m108 = false;
  afterAnswer(fc.reheat ? 'Reheat' : 'Continue');
}

/** The printer is putting the nozzle back: done when the print carries on, or after a while. */
function waitForResume() {
  const me = fc;
  clearTimeout(fc.timer);
  fc.timer = setTimeout(() => {
    if (fc !== me) return;
    const paused = phaseOf(state()) === 'paused';
    finish(paused ? 'Filament Changed · Resume the Print on Home' : 'Filament Changed', paused ? 'warn' : 'ok');
  }, RESUME_MS);
}

// ~~ screen-led

function setState(st) {
  fc.state = st;
  if (SCREEN_STEP[st]) fc.step = SCREEN_STEP[st];
  update();
}

function fail(message, retry) {
  if (!fc) return;
  clearTimeout(fc.timer);
  Object.assign(fc, { op: null, error: message, retry: retry || null });
  setState('failed');
}

/** Send G-code for the change; a failure stops it with Try Again (retry). */
async function send(commands, retry) {
  const me = fc;
  try {
    await app.client.gcode(commands);
    return fc === me;
  } catch (e) {
    if (fc === me) fail(errorText(e), retry);
    return false;
  }
}

/** The nozzle temperature for the change: the print's, even if a pause script turned it off. */
function printTempNow() {
  const min = app.cfg.limits.minExtrudeTemp;
  const t = state().temps.tool0 || {};
  if (t.target >= min) return Math.round(t.target);
  const samples = app.temps.samples;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].tool0.target >= min) return Math.round(samples[i].tool0.target);
  }
  return app.cfg.presets[0].nozzle;
}

function locate() {
  fc.feed = lastFeed;
  setState('locating');
  const me = fc;
  clearTimeout(fc.timer);
  fc.timer = setTimeout(() => {
    if (fc === me && fc.state === 'locating') fail('The printer didn’t say where the nozzle is, so it wasn’t moved.', locate);
  }, LOCATE_MS);
  send(['M400', 'M114'], locate);
}

function onPosition(m) {
  clearTimeout(fc.timer);
  fc.pos = { x: +m[1], y: +m[2], z: +m[3], e: m[4] != null ? +m[4] : null };
  park();
}

async function park() {
  const { cfg } = app;
  const p = parkPoint(cfg);
  const me = fc;
  fc.retracted = true;
  setState('parking');
  if (!(await send(parkSequence(cfg), park))) return;
  // no reply marks the end of a move, so wait about as long as the moves take
  const dist = Math.hypot(p.x - me.pos.x, p.y - me.pos.y);
  const secs = cfg.filament.parkLift / (cfg.level.zFeed / 60) + dist / (cfg.level.travelFeed / 60) + 1;
  clearTimeout(fc.timer);
  fc.timer = setTimeout(() => { if (fc === me && fc.state === 'parking') setState('parked'); }, secs * 1000);
}

/** Within 3° of the target: M109 is about to let the moves run. */
function hotFor(temp) {
  const t = state().temps.tool0 || {};
  return t.actual != null && t.actual >= temp - 3;
}

/** The countdown starts straight away when the nozzle is already hot. */
function newOp(kind, temp, moves) {
  return { kind, temp, heatedAt: hotFor(temp) ? Date.now() : null, seconds: moveSeconds(moves) };
}

function runOp(kind) {
  const f = app.cfg.filament;
  const moves = kind === 'load' ? loadMoves(f) : kind === 'unload' ? unloadMoves(f) : purgeMoves(f);
  const { temp } = fc;
  fc.op = newOp(kind, temp, moves);
  if (kind !== 'unload') fc.retracted = false;
  setState({ unload: 'unloading', load: 'loading', purge: 'purging' }[kind]);
  return send([`M109 S${temp}`, ...eMoves(moves)], () => runOp(kind));
}

/** Insert step: a little filament in or out, slowly, e.g. so the gears catch the new filament. */
function nudge(mm) {
  const moves = [[mm, app.cfg.filament.purgeFeed]];
  const { temp } = fc;
  // stay: it doesn't move the change on a step
  fc.op = { ...newOp(mm > 0 ? 'extrude' : 'retract', temp, moves), stay: true };
  update();
  return send([`M109 S${temp}`, ...eMoves(moves)], () => nudge(mm));
}

/** The header's temperature chip: what the change heats to from now on (0 lets it cool meanwhile). */
async function setNozzle() {
  const { limits } = app.cfg;
  const v = await numberPad({
    title: 'Nozzle target', value: fc.temp, min: limits.minExtrudeTemp, max: limits.nozzleMax,
    hint: `${fc.printTemp}° again when the print resumes. 0 lets it cool for now.`,
  });
  if (v == null || !fc || fc.mode !== 'screen') return;
  await app.client.setToolTemp(v);
  if (v > 0) fc.temp = v;
  update();
}

/** Once a second: is the nozzle hot yet, and has the unload / load / purge had time to finish? */
function tickOp() {
  const op = fc && fc.op;
  if (!op) return;
  if (!op.heatedAt && hotFor(op.temp)) op.heatedAt = Date.now();
  if (op.heatedAt && Date.now() - op.heatedAt >= op.seconds * 1000) {
    fc.op = null;
    if (op.stay) { update(); return; }
    if (op.kind === 'load') fc.loaded = true;
    setState(op.kind === 'unload' ? 'unloaded' : 'loaded');
  }
}

async function resumePrint() {
  const me = fc;
  clearTimeout(fc.timer);
  fc.op = null;
  setState('returning');
  // the print's own temperature first (the chip may have changed it), then back to where it
  // stopped; nothing moved if the position never came back
  const back = fc.pos ? returnSequence(fc.pos, fc, app.cfg) : [];
  if (!(await send([`M109 S${fc.printTemp}`, ...back], resumePrint))) return;
  try {
    await app.client.resume();
  } catch (e) {
    if (fc === me) fail(errorText(e), resumePrint);
  }
}

// ~~ a printer question that isn't about filament (M0's "Click to resume", probing, ...)

function choiceLabel(c, step) {
  if (/^continue$/i.test(c) && step === 'purge') return 'Resume Print';
  return c.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}
const isGo = (c) => /^(continue|resume|yes|ok|reheat)/i.test(c);

function closeAsked() {
  if (asked) { asked(); asked = null; }
}

function showAsked(p) {
  closeAsked();
  const options = p.choices.map((c, i) => ({ c, i })).filter(({ c }) => !DISMISS.test(c));
  if (!options.length) return; // just news ("Pause", "Resuming"): OctoPrint's own events cover it
  const el = scrim(`<div class="modal asked"><div class="label">The printer asks</div><h3>${esc(p.text)}</h3>
    <div class="row-actions">${options.map(({ c, i }) => `<button class="btn ${options.length === 1 || isGo(c) ? 'primary' : ''}" data-i="${i}">${esc(choiceLabel(c))}</button>`).join('')}</div></div>`);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b && e.target !== el) return;
    closeAsked();
    if (b) attempt(() => app.client.promptSelect(+b.dataset.i));
  });
  asked = () => el.remove();
  wake(app);
}

// ~~ the page

function describePrinter() {
  const p = fc.prompt;
  const choices = p ? p.choices.map((c, i) => ({ c, i })).filter(({ c }) => !DISMISS.test(c)) : [];
  // the way on is the main button; on the colour question that's whichever isn't Purge More
  // (Continue, or Disable Runout after a runout)
  const main = (c) => (fc.step === 'purge' ? !/purge/i.test(c) : choices.length === 1 || isGo(c));
  const asks = choices.map(({ c, i }) => ({ label: choiceLabel(c, fc.step), tone: main(c) ? 'primary' : '', run: () => answer(i) }));
  const waiting = fc.waiting || (fc.said && !p ? `The printer says “${fc.said}”` : '');
  const quiet = !fc.heard && Date.now() - fc.since > QUIET_MS;
  switch (fc.step) {
    case 'unload':
      return {
        title: fc.runout ? 'Filament ran out' : 'Unloading',
        text: quiet
          ? 'Nothing from the printer yet. If its own screen is asking something, answer it there.'
          : 'The printer parks the nozzle and pulls the old filament back out. Have the new spool ready.',
        status: waiting || 'Waiting for the printer…', tone: 'accent', actions: asks,
      };
    case 'insert':
      if (fc.reheat) {
        return {
          title: 'Nozzle cooled down',
          text: 'The heater went off while the printer waited. Heat it back up, then carry on.',
          status: waiting || 'Heater off', tone: 'heat',
          actions: asks.length ? asks : fc.m108 ? [{ label: 'Reheat', icon: 'flame', tone: 'primary', run: continueM108 }] : [],
        };
      }
      return {
        title: 'Insert new filament',
        text: 'Pull out the old filament. Push the new one into the extruder until it stops, then tap Continue.',
        status: waiting || 'Waiting for you', tone: waiting ? 'accent' : 'ok',
        actions: asks.length ? asks : fc.m108 ? [{ label: 'Continue', tone: 'primary', run: continueM108 }] : [],
      };
    case 'purge':
      if (asks.length) {
        return {
          title: 'Check the colour',
          text: 'Is the new colour coming out of the nozzle yet? Purge More pushes more through. Resume Print carries on.',
          status: 'Waiting for you', tone: 'ok', actions: asks,
        };
      }
      return {
        title: /^purging/i.test(fc.waiting) ? 'Purging' : 'Loading',
        text: fc.usesPrompts
          ? 'The printer feeds the new filament through to the nozzle and purges the old colour out.'
          : 'The printer feeds the new filament through and purges. If it asks Purge More or Continue on its own screen, answer it there.',
        status: waiting || 'Loading…', tone: 'accent',
        actions: fc.usesPrompts ? [] : [{ label: 'Done', tone: 'ghost', run: () => finish('Filament Changed') }],
      };
    default:
      return {
        title: 'Resuming',
        text: 'The printer puts the nozzle back and the print carries on.',
        status: waiting || 'Resuming…', tone: 'accent', actions: [],
      };
  }
}

function opLine(t) {
  const op = fc.op;
  if (!op) return { status: '', tone: null };
  if (!op.heatedAt) return { status: `Heating the nozzle to ${op.temp}° · now ${fmtTemp(t.actual)}°`, tone: 'heat' };
  const left = Math.max(0, Math.ceil(op.seconds - (Date.now() - op.heatedAt) / 1000));
  return { status: `${VERB[op.kind]}… ≈ ${left} s`, tone: 'accent' };
}

function describeScreen(s) {
  const t = s.temps.tool0 || {};
  const resume = { label: 'Resume Print', icon: 'play', tone: 'primary', run: resumePrint };
  switch (fc.state) {
    case 'pausing':
      return { title: 'Pausing', text: 'The moves already sent finish first, then the nozzle parks out of the way.', status: 'Pausing the print…', tone: 'warn', actions: [] };
    case 'locating':
    case 'parking':
      return {
        title: 'Parking',
        text: `The nozzle lifts ${app.cfg.filament.parkLift} mm and moves to the front of the bed, so nothing drips on the print.`,
        status: fc.state === 'locating' ? 'Noting where the nozzle is…' : 'Parking the nozzle…', tone: 'accent', actions: [],
      };
    case 'parked':
      return {
        title: fc.runout ? 'Filament ran out' : 'Unload old filament',
        text: fc.runout
          ? 'Unload backs out whatever filament is left. Then you can feed in the new spool.'
          : 'The nozzle is parked. Unload pulls the old filament back out of the hot end.',
        status: 'Waiting for you', tone: 'ok',
        actions: [{ ...resume, icon: null, tone: 'ghost' }, { label: 'Unload', icon: 'retract', tone: 'primary', run: () => runOp('unload') }],
      };
    case 'unloading':
      return { title: 'Unloading', text: 'Wait for the extruder to stop, then pull the old filament out.', ...opLine(t), actions: [] };
    case 'unloaded': {
      const busy = !!fc.op; // a nudge is running
      return {
        title: 'Insert new filament',
        text: 'Push the new filament in until the gears catch it, then tap Load.',
        ...(busy ? opLine(t) : { status: 'Waiting for you', tone: 'ok' }),
        tools: [
          { label: `Retract ${NUDGE} mm`, icon: 'retract', run: () => nudge(-NUDGE), disabled: busy },
          { label: `Extrude ${NUDGE} mm`, icon: 'extrude', run: () => nudge(NUDGE), disabled: busy },
        ],
        actions: [
          { label: 'Unload Again', tone: 'ghost', run: () => runOp('unload'), disabled: busy },
          { label: 'Load', icon: 'extrude', tone: 'primary', run: () => runOp('load'), disabled: busy },
        ],
      };
    }
    case 'loading':
      return { title: 'Loading', text: 'The new filament feeds through to the nozzle, then purges the old colour out.', ...opLine(t), actions: [] };
    case 'purging':
      return { title: 'Purging', text: 'Pushing some more through the nozzle.', ...opLine(t), actions: [] };
    case 'loaded':
      return {
        title: 'Check the colour',
        text: 'Pull the purged plastic off the nozzle. Once the new colour comes out clean, tap Resume Print.',
        status: 'Waiting for you', tone: 'ok',
        actions: [{ label: 'Purge More', run: () => runOp('purge') }, resume],
      };
    case 'returning':
      return { title: 'Resuming', text: 'The nozzle goes back to where it stopped, and the print carries on.', status: 'Resuming the print…', tone: 'accent', actions: [] };
    default:
      return {
        title: 'Something went wrong',
        text: fc.error,
        status: fc.pos ? 'The nozzle is still parked' : 'The nozzle hasn’t moved', tone: 'danger',
        actions: [...(fc.retry ? [{ label: 'Try Again', run: fc.retry }] : []), resume],
      };
  }
}

/** The page for the change under way (it carries on if the page is closed: Home reopens it). */
export function openChange(ctx) {
  app = app || ctx;
  if (view || !fc) return;
  const { store } = ctx;
  let busy = false; // a button's command is on its way: every button waits
  view = openSheet({
    title: 'Change Filament',
    onClose: () => { view = null; },
    render(body, sheet) {
      // the nozzle, in the header: a chip that sets the change's temperature when the change
      // is ours (screen-led); just a reading while the printer's firmware runs it
      sheet.head.insertAdjacentHTML('beforeend', `
        <span class="note" data-r="noz"></span>
        <button class="chipbtn hidden" data-r="nozBtn">${icon('flame')}<span data-r="nozBtnText"></span></button>`);
      const head = refs(sheet.head);
      head.nozBtn.addEventListener('click', () => { if (fc && fc.mode === 'screen') attempt(setNozzle); });
      body.innerHTML = `
        <div class="change">
          <ol class="csteps">${STEPS.map(([id, name], i) => `<li data-step="${id}"><b>${i + 1}</b><span>${name}</span></li>`).join('')}</ol>
          <div class="cmain">
            <h3 data-r="title"></h3>
            <p data-r="text"></p>
            <div class="row-actions ctools hidden" data-r="tools"></div>
            <div class="statusline" data-r="status"><i></i><span data-r="stext"></span></div>
            <div class="row-actions" data-r="actions"></div>
          </div>
        </div>`;
      const r = refs(body);
      const items = [...body.querySelectorAll('[data-step]')];
      // two rows of buttons: the small manual ones (tools) and the way on (actions)
      const rows = [{ el: r.tools, field: 'tools', list: [], key: null }, { el: r.actions, field: 'actions', list: [], key: null }];

      rows.forEach((row) => row.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]');
        const a = b && !busy && row.list[+b.dataset.i];
        if (!a || a.disabled) return;
        busy = true;
        body.querySelectorAll('.cmain button').forEach((x) => { x.disabled = true; });
        attempt(a.run).finally(() => {
          busy = false;
          rows.forEach((x) => { x.key = null; });
          render();
        });
      }));

      function render() {
        if (!fc) return;
        const s = store.get();
        const v = fc.mode === 'printer' ? describePrinter() : describeScreen(s);
        const cur = STEPS.findIndex(([id]) => id === fc.step);
        items.forEach((li, i) => {
          const st = i < cur ? 'done' : i === cur ? 'current' : 'todo';
          if (li.dataset.state === st) return;
          li.dataset.state = st;
          li.querySelector('b').innerHTML = st === 'done' ? icon('check') : String(i + 1);
        });
        setText(r.title, v.title);
        setText(r.text, v.text);
        setText(r.stext, v.status);
        setData(r.status, 'tone', v.tone);
        const t = s.temps.tool0 || {};
        const reading = t.actual == null ? '—' : `${fmtTemp(t.actual)}°${t.target > 0 ? ` / ${Math.round(t.target)}°` : ' · off'}`;
        const ours = fc.mode === 'screen';
        show(head.noz, !ours);
        show(head.nozBtn, ours);
        setText(head.noz, t.actual == null ? '' : `Nozzle ${reading}`);
        setText(head.nozBtnText, reading);
        if (busy) return;
        for (const row of rows) {
          row.list = v[row.field] || [];
          const key = row.list.map((a) => a.label + (a.tone || '') + (a.disabled ? '!' : '')).join('|');
          if (key === row.key) continue;
          row.key = key;
          show(row.el, row.list.length > 0);
          row.el.innerHTML = row.list.map((a, i) => `<button class="btn ${a.tone || ''}" data-i="${i}" ${a.disabled ? 'disabled' : ''}>${a.icon ? icon(a.icon) : ''}${esc(a.label)}</button>`).join('');
        }
      }

      render();
      const unsub = store.subscribe(render);
      const timer = setInterval(render, 1000);
      return () => { unsub(); clearInterval(timer); };
    },
  });
}
