<script lang="ts">
  import { ArrowDownToLine, ChevronDown, FileUp, Plus, Sparkles } from '@lucide/svelte';
  import { onDestroy, untrack } from 'svelte';
  import { slide } from 'svelte/transition';
  import { addDays, editPlan, inPot, isWaiting, money, monthlyNeed, periodAt, rands, setBalance, showDate, suggestPlan, type Kind } from '../lib/budget';
  import { app, commit, keep, open, view } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  const s = $derived(view.sum), lines = $derived(s.lines.filter((l) => !l.cat.archived));
  // What's fixed comes first, then saving, then whatever that leaves.
  const groups: { kind: Kind; kinds: Kind[]; title: string; add: string }[] = [{ kind: 'bill', kinds: ['bill'], title: 'Bills', add: 'Add a bill' }, { kind: 'yearly', kinds: ['yearly'], title: 'Yearly expenses', add: 'Add a yearly expense' }, { kind: 'everyday', kinds: ['everyday'], title: 'Everyday', add: 'Add a category' }, { kind: 'save', kinds: ['save', 'goal'], title: 'Saving', add: 'Add saving' }];
  const of = (g: { kinds: Kind[] }) => lines.filter((l) => g.kinds.includes(l.cat.kind) && !l.auto), sumOf = (l: typeof lines) => l.reduce((n, x) => n + x.alloc, 0), total = (...kinds: Kind[]) => sumOf(of({ kinds }));
  const autos = $derived(lines.filter((l) => l.auto).sort((a, b) => s.plan.flow!.indexOf(a.cat.id) - s.plan.flow!.indexOf(b.cat.id)));
  // Yearly expenses are bills too, so the bar counts them together.
  const parts = $derived([{ kind: 'bill', name: 'Bills', amount: total('bill', 'yearly') }, { kind: 'everyday', name: 'Everyday', amount: total('everyday') }, { kind: 'save', name: 'Saving', amount: total('save', 'goal') }, { kind: 'left', name: 'Left over', amount: sumOf(autos) }].filter((x) => x.amount));
  const width = (c: number) => (c / Math.max(1, s.plan.income, s.planned)) * 100, share = (c: number) => (s.plan.income ? Math.round((c / s.plan.income) * 100) : 0);
  const isFolded = (k: Kind) => !!view.d.folded?.includes(k);
  const fold = (k: Kind) => keep((d) => { d.folded = isFolded(k) ? d.folded!.filter((x) => x !== k) : [...(d.folded ?? []), k]; });
  // Rows in the order they're on screen, so Next goes down the page.
  const order = $derived(groups.filter((g) => !isFolded(g.kind)).flatMap((g) => of(g).map((l) => l.cat.id)));
  const flowing = $derived(autos.length > 0), canFlow = $derived(!view.waiting && lines.some((l) => l.cat.kind === 'save' || l.cat.kind === 'goal')), rest = $derived(sumOf(autos) + Math.max(0, s.unassigned));
  const ideas = $derived(s.unassigned > 0 && !flowing && lines.filter((l) => !l.alloc).length * 2 >= lines.length ? suggestPlan(view.d, view.period, app.now) : {});
  const suggest = () => { const add = ideas; commit((d) => editPlan(d, view.period, (p) => { Object.assign(p.alloc, add); }), 'Rough amounts to start from'); };
  // Before a first pay, the plan that matters is the one that starts with it.
  untrack(() => { app.viewing = view.waiting || isWaiting(view.d, app.now) ? addDays(periodAt(view.d, app.now).end, 1) : app.now; });
  onDestroy(() => { app.viewing = app.now; });
  const next = $derived(addDays(view.current.end, 1)), pay = $derived(showDate(next));
  /** How long the amounts on screen are used for. */
  const lasts = $derived(!view.isNow ? `Every month from ${pay}` : Object.keys(view.d.plans).some((k) => k > view.current.end) ? `Only until ${pay}` : `Also used after ${pay}`);
  const editHand = () => open({ is: 'amount', title: `Money until ${pay}`, hint: "What's in your account right now. Anything you've already spent is already out of it.", value: s.plan.income, save: (c) => commit((d) => setBalance(d, view.current, c, app.now)) });
</script>
<div class="page">
  <header><h1>Plan</h1><button class="link" onclick={() => open({ is: 'bring' })}><FileUp size={18} /> Import</button></header>
  <div class="seg" role="group" aria-label="Which plan"><button aria-pressed={view.isNow} onclick={() => { app.viewing = app.now; }}>Now</button><button aria-pressed={!view.isNow} onclick={() => { app.viewing = next; }}>From payday</button></div>
  <p class="lasts">{lasts}</p>
  <div class="top">
    <button class="pay" onclick={() => (view.waiting ? editHand() : open({ is: 'pay' }))}><span class="soft">{view.waiting ? `Money until ${pay}` : s.plan.pay ? `Take-home, from ${money(s.plan.pay.gross)}` : 'Take-home pay'}</span><b>{money(s.plan.income)}</b></button>
    <div class="bar" role="img" aria-label={parts.map((g) => `${g.name} ${share(g.amount)}%`).join(', ')}>{#each parts as g (g.kind)}<i class="k-{g.kind}" style:width="{width(g.amount)}%"></i>{/each}</div>
    <div class="keys">{#each parts as g (g.kind)}<span class="k-{g.kind}"><i></i>{g.name} {share(g.amount)}%</span>{/each}</div>
    <div aria-live="polite">{#if s.unassigned < 0}<p class="rest bad"><b>{money(-s.unassigned)}</b> more than you have</p>{/if}</div>
  </div>
  {#if Object.keys(ideas).length > 1}<button class="idea" onclick={suggest}><Sparkles size={18} /> Suggest amounts</button>{/if}
  {#each groups as g (g.kind)}
    <h2 class="head k-{g.kind}"><button aria-expanded={!isFolded(g.kind)} onclick={() => fold(g.kind)}><i></i><b>{g.title}</b><span>{money(sumOf(of(g)))}</span><span class="chev" class:shut={isFolded(g.kind)}><ChevronDown size={18} /></span></button></h2>
    {#if !isFolded(g.kind)}<div class="list" transition:slide={{ duration: 240 }}>
      {#each of(g) as l (l.cat.id)}
        <div class="row k-{g.kind}"><button class="name" onclick={() => open({ is: 'category', id: l.cat.id })}><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span><span class="mid"><b>{l.cat.name}</b>{#if l.cat.fund}{@const need = monthlyNeed(view.d, l.cat, view.period)}<small class:warn={!view.waiting && need !== null && l.alloc < need}>{need === null ? (l.cat.fund.target ? `${rands(inPot(view.d, l.cat))} of ${rands(l.cat.fund.target)}` : `${rands(inPot(view.d, l.cat))} saved`) : need ? `Needs ${rands(need)}` : 'All saved'}</small>{:else if l.parts.length}<small>{l.parts.filter((x) => !x.cat.archived).map((x) => x.cat.name).join(', ')}</small>{/if}</span></button>
          <button class="amt" aria-label="{l.cat.name} amount, {money(l.alloc)}" onclick={() => open({ is: 'alloc', id: l.cat.id, order })}>{money(l.alloc)}</button></div>
      {/each}
      <button class="row add" onclick={() => open({ is: 'editCategory', kind: g.kind === 'save' ? 'goal' : g.kind })}><span class="ico"><Plus size={19} /></span>{g.add}</button>
    </div>{/if}
  {/each}
  {#if s.plan.income && (rest || flowing) && !(view.waiting && !rest)}
    <h2 class="head k-left still"><i></i><b>Left over</b><span>{money(rest)}</span></h2>
    <div class="list after">
      {#each autos as l (l.cat.id)}<div class="row"><button class="name" onclick={() => open({ is: 'category', id: l.cat.id })}><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span><span class="mid"><b>{l.cat.name}</b><small>{l.cat.fund?.target ? `${rands(inPot(view.d, l.cat))} of ${rands(l.cat.fund.target)}` : 'Gets what is left'}</small></span></button><button class="amt auto" aria-label="{l.cat.name} amount, {money(l.alloc)}" onclick={() => open({ is: 'flow' })}>{money(l.alloc)}</button></div>{/each}
      {#if canFlow || s.unassigned > 0}<button class="row add" onclick={() => open({ is: 'flow' })}><span class="ico"><ArrowDownToLine size={19} /></span>{flowing ? (s.unassigned > 0 ? `Choose where ${money(s.unassigned)} goes` : 'Change where it goes') : 'Choose where it goes'}</button>{/if}
    </div>
  {/if}
</div>
<style>
  .k-left { --k: var(--violet); } .still { display: flex; align-items: center; min-height: 48px; padding: 0 16px; } .after { background: color-mix(in srgb, var(--tint) 60%, var(--card)); }
  .top { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--bg) 78%, transparent); -webkit-backdrop-filter: blur(20px) saturate(1.8); backdrop-filter: blur(20px) saturate(1.8); margin: 0 -16px; padding: calc(env(safe-area-inset-top) + 6px) 20px 12px; } .pay { display: flex; justify-content: space-between; align-items: baseline; width: 100%; min-height: 44px; } .pay b { font-size: 26px; letter-spacing: -.02em; }
  .bar { display: flex; gap: 2px; height: 10px; border-radius: 5px; overflow: hidden; background: var(--track); margin: 6px 0 10px; } .bar i { background: var(--k); transition: width .35s var(--ease); } .keys { display: flex; gap: 16px; font-size: 14px; color: var(--soft); flex-wrap: wrap; } .keys span { display: flex; align-items: center; gap: 6px; } .keys i { width: 9px; height: 9px; border-radius: 3px; background: var(--k); } .rest { margin-top: 8px; } .rest b { font-weight: 650; }
  .idea { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 48px; margin-top: 8px; border-radius: 24px; background: var(--tint); color: var(--brand); font-weight: 600; }
.auto { background: var(--tint); color: var(--brand); } .name .mid { min-width: 0; } .name small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; white-space: normal; line-height: 1.35; }
  .keys { row-gap: 4px; } .row { gap: 10px; padding-right: 12px; } .lasts { text-align: center; color: var(--soft); font-size: 14px; margin: -8px 0 4px; } .head { margin: 18px 0 4px; } .head button { display: flex; align-items: center; width: 100%; min-height: 48px; padding: 0 12px 0 16px; text-align: left; } .head b { flex: 1; font-size: 18px; font-weight: 600; letter-spacing: -.01em; } .head span { color: var(--soft); font-size: 16px; font-weight: 400; } .chev { display: grid; margin-left: 8px; transition: rotate .25s var(--ease); } .chev.shut { rotate: -90deg; }
  h2 i { flex: none; width: 9px; height: 9px; margin-right: 8px; border-radius: 3px; background: var(--k); } .name { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 44px; } .amt { min-width: 84px; min-height: 44px; padding: 0 14px; border-radius: 22px; background: var(--sunk); text-align: center; font-weight: 600; white-space: nowrap; } .add { gap: 12px; color: var(--brand); font-weight: 600; } .add .ico { color: var(--brand); background: var(--tint); }
</style>
