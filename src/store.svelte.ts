/** The open budget, what's on screen, and saving. */
import { isHistory, isWaiting, periodAt, summarise, today, win, type Data, type Kind, type Tx } from './lib/budget';
import { describe, planEffect } from './lib/effect';
import * as vault from './lib/vault';
import { sample } from './lib/sample';
import { openedByShare, takeShared } from './shared';

export type Tab = 'budget' | 'spending' | 'plan' | 'accounts';
export type Sheet =
  | { is: 'add'; tx?: Tx; categoryId?: string; date?: string } | { is: 'todo' } | { is: 'compare' } | { is: 'choose'; item: () => { title: string; note: string; value: string | null; more: number } | undefined; pick: (id: string | null) => void; skip: () => void } | { is: 'category'; id: string } | { is: 'editCategory'; id?: string; kind?: Kind; more?: boolean; parentId?: string; made?: (id: string) => void }
  | { is: 'amount'; title: string; hint?: string; value: number; save: (c: number) => void } | { is: 'account'; id: string } | { is: 'editAccount'; id?: string }
  | { is: 'alloc'; id: string; order: string[] } | { is: 'leftover' } | { is: 'pay' } | { is: 'entry'; accountId: string } | { is: 'move'; accountId: string } | { is: 'balances' } | { is: 'flow' } | { is: 'payday' } | { is: 'cover'; id: string } | { is: 'taxfree' } | { is: 'bring' } | { is: 'place'; id: string } | { is: 'bank' } | { is: 'bankcheck' } | { is: 'changes' } | { is: 'import' } | { is: 'settings' } | { is: 'passcode' }
  | { is: 'confirm'; title: string; body: string; action: string; danger?: boolean; run: () => void };

export const app = $state({
  screen: 'loading' as 'loading' | 'welcome' | 'locked' | 'open', data: null as Data | null, demo: false, bio: false,
  tab: 'budget' as Tab, sheets: [] as (Sheet & { key: number })[], now: today(), viewing: today(),
  toast: null as { text: string; undo?: () => void; more?: { label: string; run: () => void }; good?: boolean } | null, /** Counts up with each celebration. */ cheers: 0, /** A newer version that's ready to get. */ update: null as string | null, /** Locked in the middle of an import, so open it again afterwards. */ resume: false, /** A statement shared from another app. */ shared: null as File | null, covered: false, /** What Spending should show when it opens. */ only: 'all' as string | null, /** Past months stay as they are until this is on. */ editPast: false, saving: 0, askBio: true,
});
/** Worked out once for every change, however many places ask. */
const sum = $derived(app.data ? summarise(app.data, periodAt(app.data, app.viewing), app.now) : null);
export const view = {
  get d() { return app.data!; },
  get period() { return periodAt(app.data!, app.viewing); },
  get current() { return periodAt(app.data!, app.now); },
  /** Before the first pay, and looking at the stretch before it. */
  get waiting() { return this.isNow && isWaiting(app.data!, app.now); },
  get history() { return isHistory(app.data!, this.period); },
  get isNow() { return this.period.start === this.current.start; },
  /** An earlier month that hasn't been opened for changes. */
  get fixed() { return this.period.end < app.now && !app.editPast; },
  get sum() { return sum!; },
};

let toastTimer = 0;
/** A soft glow and a light buzz. */
export function cheer() { app.cheers++; try { navigator.vibrate?.([14, 70, 28]); } catch { /* not every phone can */ } }
export function toast(text: string, undo?: () => void) { clearTimeout(toastTimer); app.toast = { text, undo }; toastTimer = window.setTimeout(() => { app.toast = null; }, undo ? 6000 : 3500); }

/** Changes what the message says and keeps its Undo. */
export function say(text: string, more?: { label: string; run: () => void }) { if (app.toast?.good) return; if (app.toast) { app.toast.text = text; app.toast.more = more; } else toast(text); }

// Saving: one write at a time, always the newest data.
let queued = false, chain: Promise<void> = Promise.resolve();
function persist() {
  if (app.demo || queued) return;
  queued = true; app.saving++;
  chain = chain.then(async () => {
    queued = false;
    try { if (app.data && !app.demo) await vault.save($state.snapshot(app.data) as Data); }
    catch (e) {
      if (e instanceof vault.ChangedElsewhere) { lockNow(); toast('The budget was changed in another window. Unlock to load it.'); }
      else toast("That change couldn't be saved. Check your phone's free space.");
    } finally { app.saving--; }
  });
}
export const saved = () => chain;
/** What the budget was before each of the latest changes, while the app stays open. */
const past = $state.raw<{ at: number; data: Data }[]>([]);
export const canUndo = (at: number) => past.at(-1)?.at === at;
export function undoLast() { const x = past.pop(); if (x) { app.data = x.data; app.toast = null; persist(); } }
/** What a change would do to the plan, without making it. */
export function preview(change: (d: Data) => void, self?: string, once = false, p = view.period): string {
  const a = $state.snapshot(app.data) as Data, b = structuredClone(a);
  change(b); return planEffect(a, b, p, app.now, self, once);
}
/** Saves something half done, without touching the message on screen. */
export function keep(change: (d: Data) => void) { change(app.data!); persist(); }
export function commit(change: (d: Data) => void, note?: string) {
  const before = $state.snapshot(app.data) as Data, p = view.period;
  change(app.data!);
  const after = $state.snapshot(app.data) as Data, done = describe(before, after, p, app.now), at = Date.now();
  if (done) { app.data!.log = [{ at, ...done }, ...(after.log ?? [])].slice(0, 60); past.push({ at, data: before }); if (past.length > 15) past.shift(); }
  persist(); app.toast = null;
  if (!note) return;
  const good = win(before, after, app.now);
  toast(good ?? done?.effect ?? note, () => { if (past.at(-1)?.at === at) past.pop(); app.data = before; app.toast = null; persist(); });
  if (good) { app.toast!.good = true; cheer(); }
}

// Sheets sit in the browser history, so the phone's back button closes them.
let key = 0;
export function open(s: Sheet) { app.toast = null; app.sheets.push({ ...s, key: ++key }); history.pushState({ depth: app.sheets.length }, ''); }
export function close(then?: () => void) { after = then; if (app.sheets.length) history.back(); else { after = undefined; then?.(); } }
export function closeAll() { if (app.sheets.length) history.go(-app.sheets.length); }
/** Swaps the sheet on top for another. */
export function swap(s: Sheet) { app.sheets[app.sheets.length - 1] = { ...s, key: ++key }; }
let after: (() => void) | undefined;
// After a restart no sheet is open, whatever the browser's history still says.
history.replaceState({ depth: 0 }, '');
window.addEventListener('popstate', (e) => { const depth = (e.state as { depth?: number } | null)?.depth ?? 0; if (depth < app.sheets.length) app.sheets.length = depth; else if (depth > app.sheets.length) history.go(app.sheets.length - depth); const run = after; after = undefined; run?.(); });

let fromShare = openedByShare();
export function enter(d: Data) { app.data = d; app.demo = false; app.now = app.viewing = today(); app.tab = 'budget'; app.screen = 'open'; app.covered = false; if (app.resume && d.draft?.length) { app.tab = 'spending'; open({ is: 'import' }); } app.resume = false; if (fromShare) { fromShare = false; void takeShared().then((f) => { if (!f || !app.data) return; app.shared = f; app.tab = 'spending'; if (app.sheets.at(-1)?.is !== 'import') open({ is: 'import' }); }); } }
export function startDemo() { enter(sample(today())); app.demo = true; }
export async function leaveDemo() { closeAll(); app.data = null; app.demo = false; await start(); }
export async function start() { const s = await vault.status(); app.bio = s.bio; app.screen = s.exists ? 'locked' : 'welcome'; }
/** byHand: the user locked it, so don't ask for a fingerprint straight away. */
export function lockNow(byHand = false) {
  if (app.demo || app.screen !== 'open') return;
  app.resume = app.sheets.some((s) => s.is === 'import');
  closeAll(); app.sheets.length = 0; app.bio = vault.isBioOn(); app.data = null; past.length = 0; app.askBio = !byHand; app.screen = 'locked'; app.covered = false;
  // Let a save that has already started finish before the key goes.
  void chain.then(() => { if (app.screen === 'locked') vault.lock(); });
}

// Auto-lock: after a while in the background, or a while untouched.
let lastTouch = Date.now(), timer = 0;
const limit = () => (app.data?.lockMinutes ?? 2) * 60_000;
const check = () => { clearTimeout(timer); if (app.screen !== 'open' || app.demo) return; const rest = lastTouch + limit() - Date.now(); if (rest <= 0) lockNow(); else timer = window.setTimeout(check, rest + 50); };
for (const e of ['pointerdown', 'keydown', 'scroll'] as const) window.addEventListener(e, () => { lastTouch = Date.now(); if (!timer) check(); }, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { lastTouch = Date.now(); app.covered = app.screen === 'open' && !app.demo; check(); }
  else {
    check(); app.covered = false;
    const t = today(); if (t !== app.now) { if (app.data && view.isNow) app.viewing = t; app.now = t; }
  }
});
setInterval(check, 30_000);
