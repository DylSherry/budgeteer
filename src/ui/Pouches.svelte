<script lang="ts">
  /** A flat round can of nicotine pouches, drawn to match the other icons. */
  let { size = 24, strokeWidth = 2, ...rest }: { size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' } = $props();
</script>
<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" {...rest}><ellipse cx="12" cy="9.5" rx="10" ry="6" /><path d="M2 9.5v5c0 3.3 4.5 6 10 6s10-2.7 10-6v-5" /><path d="M9.3 9.5h5.4" stroke-width={strokeWidth * 1.6} /></svg>
