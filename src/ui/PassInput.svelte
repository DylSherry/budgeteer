<script lang="ts">
  /** A passcode box with a button to see what's been typed. */
  import { Eye, EyeOff } from '@lucide/svelte';
  let { value = $bindable(''), label, placeholder = '' }: { value: string; label: string; placeholder?: string } = $props();
  let show = $state(false);
</script>
<div class="pass"><input class="input" type={show ? 'text' : 'password'} aria-label={label} {placeholder} autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" bind:value /><button type="button" class="icon-btn" aria-label={show ? 'Hide what you typed' : 'Show what you typed'} onclick={() => { show = !show; }}>{#if show}<EyeOff size={20} />{:else}<Eye size={20} />{/if}</button></div>
<style>.pass { position: relative; } input { padding-right: 52px !important; } button { position: absolute; right: 4px; top: 3px; }</style>
