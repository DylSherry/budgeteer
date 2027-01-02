<script lang="ts">
  /** A field hockey stick and ball, drawn to match the other icons. */
  let { size = 24, strokeWidth = 2, ...rest }: { size?: number; strokeWidth?: number; 'aria-hidden'?: 'true' } = $props();
</script>
<svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={strokeWidth} stroke-linecap="round" stroke-linejoin="round" {...rest}><path d="M17.2 2.2 9.9 14.6c-.9 1.5-2.9 1.6-3.7.1l-.3-.5a1.7 1.7 0 0 0-3 1.6l.5 1.2c1.7 3.9 7 4.2 9.2.5L20.6 4.2z" /><circle cx="18.3" cy="19" r="2.2" /></svg>
