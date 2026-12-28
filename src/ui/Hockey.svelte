<script lang="ts">
  /** A field hockey stick and ball, drawn to match the other icons. */
  let { size = 24, strokeWidth = 2, ...rest }: { size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' } = $props();
</script>
<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" {...rest}><path d="M19 2.5 11.6 17.3a4.4 4.4 0 0 1-7.9.1 2.2 2.2 0 0 1 3.9-1.9" /><path d="m16.2 8.1 2.6 1.3" /><circle cx="18.5" cy="19" r="2" /></svg>
