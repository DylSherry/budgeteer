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
{#snippet tab([id, name, I]: [Tab, string, typeof Wallet])}<button aria-current={app.tab === id ? 'page' : undefined} onclick={() => { if (app.tab === id) window.scrollTo({ top: 0, behavior: 'smooth' }); else if (id === 'budget') app.viewing = app.now; app.tab = id; }}><I size={22} />{name}</button>{/snippet}
<div inert={app.sheets.length > 0}>
  {#if app.screen === 'welcome'}<Welcome />{:else if app.screen === 'locked'}<Locked />{:else if app.screen === 'open' && app.data}
    {#if app.demo}<div class="demo"><span>Sample data, nothing is saved</span><button onclick={leaveDemo}>Set up mine</button></div>{/if}
    {#if app.tab === 'budget'}<Budget />{:else if app.tab === 'spending'}<Spending />{:else if app.tab === 'plan'}<Plan />{:else}<Accounts />{/if}
    <nav>{@render tab(TABS[0]!)}{@render tab(TABS[1]!)}<button class="plus" aria-label="Add spending" onclick={() => open({ is: 'add' })}><span><Plus size={28} /></span></button>{@render tab(TABS[2]!)}{@render tab(TABS[3]!)}</nav>
  {/if}
</div>
{#each app.sheets as s, i (s.key)}<Sheets {s} top={i === app.sheets.length - 1} />{/each}
{#if app.toast}<div class="toast" role="status" transition:fly={{ y: 24, duration: 220 }}><span>{app.toast.text}</span>{#if app.toast.undo}<button onclick={app.toast.undo}>Undo</button>{/if}</div>{/if}
{#if app.covered}<div class="cover"><Wallet size={40} /></div>{/if}
<style>
  nav { position: fixed; inset: auto 0 0; z-index: 10; display: grid; grid-template-columns: repeat(5, 1fr); align-items: center; max-width: 560px; margin: 0 auto; padding: 6px 8px calc(env(safe-area-inset-bottom) + 6px); background: var(--card); border-top: 1px solid var(--line); } nav button { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 0; min-height: 52px; font-size: 12px; font-weight: 550; color: var(--soft); transition: color .15s; } nav [aria-current] { color: var(--brand); } .plus span { width: 52px; height: 52px; border-radius: 18px; background: var(--brand); color: var(--on-brand); display: grid; place-items: center; transition: transform .15s var(--ease); } .plus { padding: 0; } .plus:active span { transform: scale(.92); }
  .toast { position: fixed; z-index: 40; left: 50%; translate: -50% 0; bottom: calc(env(safe-area-inset-bottom) + 86px); display: flex; align-items: center; gap: 18px; max-width: calc(100vw - 32px); width: max-content; padding: 13px 18px; border-radius: 14px; background: var(--ink); color: var(--bg); font-weight: 500; } .toast button { color: light-dark(#8FE3C3, #0B5D46); font-weight: 650; padding: 10px; margin: -10px; }
  .demo { display: flex; justify-content: center; align-items: center; gap: 14px; padding: calc(env(safe-area-inset-top) + 4px) 16px 4px; background: var(--tint); font-size: 14px; } .demo button { color: var(--brand); font-weight: 650; min-height: 36px; } .cover { position: fixed; inset: 0; z-index: 60; background: var(--bg); color: var(--brand); display: grid; place-items: center; }
</style>
