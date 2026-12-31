<script lang="ts">
  import { fly } from 'svelte/transition';
  import { ChartPie, Landmark, Plus, ReceiptText, Wallet } from '@lucide/svelte';
  import { app, leaveDemo, open, type Tab } from './store.svelte';
  import Accounts from './ui/Accounts.svelte';
  import Budget from './ui/Budget.svelte';
  import Locked from './ui/Locked.svelte';
  import Plan from './ui/Plan.svelte';
  import Sheets from './ui/Sheets.svelte';
  import Spending from './ui/Spending.svelte';
  import Welcome from './ui/Welcome.svelte';
  const TABS: [Tab, string, typeof Wallet][] = [['budget', 'Budget', Wallet], ['spending', 'Spending', ReceiptText], ['plan', 'Plan', ChartPie], ['accounts', 'Accounts', Landmark]];
  $effect(() => { void app.tab; window.scrollTo(0, 0); });
  $effect(() => { document.documentElement.style.overflow = app.sheets.length ? 'hidden' : ''; });
</script>
{#snippet tab([id, name, I]: [Tab, string, typeof Wallet])}<button aria-label={name} aria-current={app.tab === id ? 'page' : undefined} onclick={() => { if (app.tab === id) window.scrollTo({ top: 0, behavior: 'smooth' }); else if (id === 'budget') app.viewing = app.now; app.tab = id; }}><I size={23} strokeWidth={1.9} /></button>{/snippet}
<div inert={app.sheets.length > 0}>
  {#if app.screen === 'welcome'}<Welcome />{:else if app.screen === 'locked'}<Locked />{:else if app.screen === 'open' && app.data}
    {#if app.demo}<div class="demo"><span>Sample data, nothing is saved</span><button onclick={leaveDemo}>Set up mine</button></div>{/if}
    {#if app.tab === 'budget'}<Budget />{:else if app.tab === 'spending'}<Spending />{:else if app.tab === 'plan'}<Plan />{:else}<Accounts />{/if}
    <nav class="mat"><span class="pill" style:translate="{TABS.findIndex((t) => t[0] === app.tab) * 100}% 0"></span>{#each TABS as t (t[0])}{@render tab(t)}{/each}</nav>
    <button class="plus mat" aria-label="Add spending" onclick={() => open({ is: 'add' })}><Plus size={27} /></button>
  {/if}
</div>
{#each app.sheets as s, i (s.key)}<Sheets {s} top={i === app.sheets.length - 1} />{/each}
{#if app.toast}<div class="toast mat" class:high={['choose', 'import'].includes(app.sheets.at(-1)?.is ?? '')} role="status" transition:fly={{ y: 24, duration: 220 }}><span>{app.toast.text}</span>{#if app.toast.more}<button onclick={app.toast.more.run}>{app.toast.more.label}</button>{/if}{#if app.toast.undo}<button onclick={app.toast.undo}>Undo</button>{/if}</div>{/if}
{#if app.covered}<div class="cover"><Wallet size={40} /></div>{/if}
<style>
  nav, .plus { position: fixed; z-index: 10; bottom: calc(env(safe-area-inset-bottom) + 16px); height: 60px; } nav { left: max(16px, 50vw - 264px); width: calc(min(100vw, 560px) - 108px); display: grid; grid-template-columns: repeat(4, 1fr); padding: 4px; border-radius: 30px; }
  nav button { display: grid; place-items: center; position: relative; border-radius: 26px; color: var(--soft); transition: color .2s; } nav [aria-current] { color: var(--brand); } .pill { position: absolute; inset: 4px auto 4px 4px; width: calc((100% - 8px) / 4); border-radius: 26px; background: light-dark(rgb(0 0 0 / .06), rgb(255 255 255 / .12)); transition: translate .45s cubic-bezier(.3, 1.3, .5, 1); }
  .plus { right: max(16px, 50vw - 264px); width: 60px; border-radius: 50%; display: grid; place-items: center; color: var(--brand); transition: scale .2s var(--ease); } .plus:active { scale: .92; }
  .toast { position: fixed; z-index: 40; left: 50%; translate: -50% 0; bottom: calc(env(safe-area-inset-bottom) + 90px); display: flex; align-items: center; gap: 18px; max-width: calc(100vw - 32px); width: max-content; padding: 13px 18px; border-radius: 26px; font-weight: 500; } .toast.high { bottom: auto; top: calc(env(safe-area-inset-top) + 92px); } .toast button { color: var(--brand); font-weight: 650; padding: 10px; margin: -10px; }
  .demo { display: flex; justify-content: center; align-items: center; gap: 14px; padding: calc(env(safe-area-inset-top) + 4px) 16px 4px; background: var(--tint); font-size: 14px; } .demo button { color: var(--brand); font-weight: 650; min-height: 36px; } .cover { position: fixed; inset: 0; z-index: 60; background: var(--bg); color: var(--brand); display: grid; place-items: center; }
</style>
