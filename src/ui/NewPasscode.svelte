<script module lang="ts">
  const COMMON = /^(.)\1+$|^(0?123456789?0?|87654321|password\d*|qwerty\w*|budgeteer\d*|abc12345)$/i;
  export const problem = (a: string) => (a.length < 8 ? 'Use at least 8 characters.' : COMMON.test(a) ? 'Too easy to guess. Try a few random words.' : /^\d+$/.test(a) && a.length < 12 ? 'Add some letters, or use 12 or more digits.' : '');
</script>
<script lang="ts">
  let { value = $bindable(''), ok = $bindable(false) }: { value: string; ok: boolean } = $props();
  let again = $state(''), show = $state(false), touched = $state(false);
  $effect(() => { ok = !problem(value) && value === again; });
</script>
<label class="field"><span>Passcode</span><input type={show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="none" bind:value onblur={() => { touched = true; }} /><small class:bad={touched && problem(value)}>{problem(value) && (touched || value) ? problem(value) : 'Three or four random words work well.'}</small></label>
<label class="field"><span>Passcode again</span><input type={show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="none" bind:value={again} />{#if again && again !== value}<small>These don't match yet.</small>{/if}</label>
<label class="show"><input type="checkbox" bind:checked={show} /> Show passcode</label>
<style>.show { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-bottom: 10px; } .show input { width: 22px; height: 22px; accent-color: var(--brand); } small.bad { color: var(--bad); }</style>
