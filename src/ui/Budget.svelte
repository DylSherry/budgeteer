<script lang="ts">
  import { Check, ChevronRight, Settings } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import { dayDiff, hasPot, inPot, leftover, money, pace, rands, showDate, toggleDone, type Line } from '../lib/budget';
  import { app, commit, open, view } from '../store.svelte';
  import { makeBackup } from '../backup.svelte';
  import Icon, { hue } from './Icon.svelte';
  import Months from './Months.svelte';
  import Runway from './Runway.svelte';
  const p = $derived(view.period), s = $derived(view.sum), past = $derived(view.history);
  const of = (...kinds: string[]) => s.lines.filter((l) => kinds.includes(l.cat.kind) && (past ? l.spent : l.alloc || l.spent || (hasPot(l.cat) && !l.cat.archived)));
  const groups = $derived([{ id: 'aside', title: 'Set aside', lines: of('save', 'goal', 'yearly') }, { id: 'bills', title: 'Bills', lines: of('bill') }]);
  const everyday = $derived(of('everyday')), month = $derived(s.daysLeft ? Math.min(100, (s.elapsed + 1) / p.days * 100) : 100);
  const pool = $derived(s.everydayPlan + s.back + s.carried), used = $derived(pool > 0 ? Math.min(100, Math.max(0, (1 - s.left / pool) * 100)) : s.left < 0 ? 100 : 0);
  const hot = $derived(!past && (s.left < 0 || (s.daysLeft > 0 && s.elapsed >= 3 && used > month * 1.15)));
  const started = $derived(view.d.txs.length > 0 || Object.values(view.d.plans).some((x) => Object.values(x.alloc).some((n) => n > 0)));
  const stale = $derived(!app.demo && (view.d.lastBackup ? !!view.d.backupDue || dayDiff(view.d.lastBackup, app.now) >= 30 : started));
  const over = $derived(view.isNow ? leftover(view.d, app.now) : 0), draft = $derived(view.d.draft?.filter((r) => r.include).length ?? 0);
  /** Rows leave out the R, since everything here is money. */
  const plain = (c: number) => rands(c).replace('R\u00a0', '');
  const due = (l: Line) => !!l.cat.fund?.by && view.isNow && dayDiff(app.now, l.cat.fund.by) <= 30;
  const word = (l: Line) => (l.cat.kind === 'save' ? 'moved' : hasPot(l.cat) ? 'set aside' : 'paid');
  const rest = (lines: Line[]) => lines.reduce((n, l) => n + Math.max(0, l.left), 0);
  let days = $state(false);
  function tick(l: Line) { let ok = true; const done = l.left <= 0; commit((d) => { ok = toggleDone(d, l.cat.id, p, app.now); }, `${l.cat.name} ${done ? 'unticked' : word(l)}`); if (!ok) { app.toast = null; open({ is: 'category', id: l.cat.id }); } }
</script>
{#snippet line(value: number, mark: number | null, warn: boolean)}<span class="track" class:hot={warn}><i style:width="{Math.min(100, Math.max(0, value))}%"></i>{#if mark !== null}<u style:left="{mark}%"></u>{/if}</span>{/snippet}
<div class="glow" class:hot></div>
<div class="page">
  <header>
    <div class="when"><Months quiet title /></div>
    <button class="icon-btn" aria-label="Settings" onclick={() => open({ is: 'settings' })}><Settings size={21} strokeWidth={1.75} /></button>
  </header>

  <button class="hero" aria-expanded={days} aria-label="{past ? 'Spent' : 'Left to spend'}: {rands(past ? s.everydaySpent : s.left)}. Show each day" onclick={() => { days = !days; }}>
    <span class="big" class:bad={s.left < 0 && !past}>{rands(past ? s.everydaySpent : s.left)}</span>
    {#if !past}{@render line(used, s.daysLeft ? month : null, hot)}
      <span class="foot"><span>{s.daysLeft ? (s.left < 0 ? 'Over' : `${rands(s.perDay)} a day`) : 'Left over'}</span>{#if s.daysLeft}<span>{s.daysLeft} {s.daysLeft === 1 ? 'day' : 'days'}</span>{/if}</span>{:else}<span class="foot one">Before your budget</span>{/if}
  </button>
  {#if days}<div transition:slide={{ duration: 260 }}><Runway />{#if s.carried && view.isNow}<button class="carried" onclick={() => open({ is: 'leftover' })}>{rands(s.carried)} came from last month</button>{/if}</div>{/if}

  {#if over}<button class="note" onclick={() => open({ is: 'leftover' })}>{rands(over)} left from last month<ChevronRight size={18} /></button>{/if}
  {#if view.d.draft?.length}<button class="note" onclick={() => open({ is: 'import' })}>{draft ? `Finish importing ${draft}` : 'Finish importing'}<ChevronRight size={18} /></button>{/if}
  {#if view.waiting && !s.plan.income}<button class="note" onclick={() => { app.tab = 'plan'; }}>Add what you have to live on<ChevronRight size={18} /></button>{/if}
  {#if s.unassigned && view.isNow && s.plan.income}<button class="note" class:over={s.unassigned < 0} onclick={() => { app.tab = 'plan'; }}>{s.unassigned > 0 ? `${rands(s.unassigned)} unplanned` : `Plan is ${rands(-s.unassigned)} too much`}<ChevronRight size={18} /></button>{/if}
  {#if s.uncategorised && !past}<button class="note" onclick={() => { app.tab = 'spending'; }}>{money(s.uncategorised)} uncategorised<ChevronRight size={18} /></button>{/if}
  {#if stale}<button class="note" onclick={makeBackup}>Save a backup<ChevronRight size={18} /></button>{/if}

  <div class="sect first"><h2>Everyday</h2>{#if everyday.length}<span>{past ? 'spent' : 'left'}</span>{/if}</div>
  <div class="list">
    {#each everyday as l (l.cat.id)}{@const x = past ? 'none' : pace(l, s, p)}{@const warn = x === 'over' || x === 'fast'}
      <button class="row" onclick={() => open({ is: 'category', id: l.cat.id })} aria-label="{l.cat.name}: {past ? `${money(l.spent)} spent` : l.left < 0 ? `${money(-l.left)} over` : `${rands(l.left)} left`}{x === 'fast' ? ', ahead of the month' : ''}">
        <span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span>
        <span class="mid"><span class="top"><b>{l.cat.name}</b><span class="num" class:hot={warn}>{plain(past ? l.spent : l.left)}</span></span>{#if !past}{@render line(l.alloc ? l.spent / l.alloc * 100 : l.spent > 0 ? 100 : 0, s.daysLeft && s.elapsed ? month : null, warn)}{/if}</span>
      </button>
    {:else}<div class="empty">{#if past}Nothing here{:else}<button class="btn" onclick={() => { app.tab = 'plan'; }}>Plan your spending</button>{/if}</div>{/each}
  </div>

  {#each groups as g (g.id)}{#if g.lines.length}
    <div class="sect"><h2>{g.title}</h2>{#if !past && rest(g.lines)}<span>{rands(rest(g.lines))} {g.id === 'bills' ? 'to pay' : 'to go'}</span>{/if}</div>
    <div class="list">
      {#each g.lines as l (l.cat.id)}{@const done = l.left <= 0 && (l.alloc > 0 || l.spent > 0)}{@const f = l.cat.fund}
        <div class="row" class:done={done && !past}><button class="open" onclick={() => open({ is: 'category', id: l.cat.id })}><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span>
          <span class="mid"><span class="top"><b>{l.cat.name}</b>{#if l.alloc || l.spent}<span class="num">{plain(!past && l.left > 0 ? l.left : l.spent)}</span>{/if}</span>{#if f && !past}{@render line(inPot(view.d, l.cat) / f.target * 100, null, false)}{#if due(l)}<small class="hot">Due {showDate(f.by!)}</small>{/if}{/if}</span></button>
          {#if !past && (l.alloc || l.spent)}<button class="tick" class:done role="checkbox" aria-checked={done} aria-label="{l.cat.name} {word(l)}" onclick={() => tick(l)}><span><Check size={15} strokeWidth={3} /></span></button>{/if}</div>
      {/each}
    </div>
  {/if}{/each}
</div>
<style>
  .glow { position: absolute; inset: 0 0 auto; height: 440px; pointer-events: none; background: radial-gradient(80% 100% at 50% 0, color-mix(in srgb, var(--brand) 20%, transparent), transparent); transition: opacity .4s; } .glow.hot { background: radial-gradient(80% 100% at 50% 0, color-mix(in srgb, var(--hot) 22%, transparent), transparent); }
  .page { position: relative; } header { margin-bottom: 0 !important; } .when { display: flex; align-items: center; margin-left: -12px; } .carried { display: block; margin: 0 auto; min-height: 44px; color: var(--brand); font-size: 15px; font-weight: 550; } header > .icon-btn { margin-right: -10px; }
  .hero { display: block; width: 100%; padding: 26px 8px 10px; text-align: center; border-radius: 24px; } .big { display: block; font-size: clamp(52px, 16vw, 66px); font-weight: 600; letter-spacing: -.045em; line-height: 1; margin-bottom: 28px; } .hero .track { height: 8px; }
  .foot { display: flex; justify-content: space-between; color: var(--soft); font-size: 15px; margin-top: 12px; } .foot.one { justify-content: center; margin-top: -14px; }
  .track { display: block; position: relative; height: 4px; border-radius: 9px; background: var(--track); } .track i { position: absolute; inset: 0 auto 0 0; border-radius: 9px; background: var(--brand); transition: width .6s var(--ease), background .3s; } .track.hot i { background: var(--hot); } .track u { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--ink); box-shadow: 0 0 0 1.5px var(--card); } .hero .track u { top: -4px; bottom: -4px; box-shadow: none; } .row .track { margin-top: 9px; } .row .track u { background: var(--soft); }
  .note { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 48px; margin-top: 12px; padding: 0 12px 0 18px; border-radius: 24px; background: var(--tint); color: var(--brand); font-weight: 550; } .note.over { background: color-mix(in srgb, var(--hot) 14%, transparent); color: var(--hot); }
  .first { margin-top: 26px; } .top { display: flex; justify-content: space-between; gap: 10px; } .hot { color: var(--hot); } .track.hot, .glow.hot { color: inherit; } .row { min-height: 66px; } .row.done b, .row.done .num { color: var(--soft); } .row.done .ico { opacity: .55; } .row.done .track { opacity: .5; }
  .open { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; min-height: 44px; } .tick { width: 44px; height: 44px; margin: 0 -8px 0 -4px; display: grid; place-items: center; } .tick span { width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--soft); display: grid; place-items: center; color: transparent; transition: background .2s, border-color .2s, transform .25s var(--ease); } .tick.done span { background: var(--brand); border-color: var(--brand); color: var(--card); } .tick:active span { transform: scale(.85); }
</style>
