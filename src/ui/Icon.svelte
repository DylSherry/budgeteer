<script module lang="ts">
  import { House, ShoppingCart, Car, Utensils, Smartphone, Zap, ShieldCheck, HeartPulse, Shirt, Gift, Plane, GraduationCap, Dumbbell, Clapperboard, Repeat, PiggyBank, TrendingUp, Landmark, PawPrint, Wrench, Wifi, Coffee, Wallet, CircleDot, CircleHelp, Scissors, Mountain, Trophy } from '@lucide/svelte';
  import Hockey from './Hockey.svelte';
  export const ICONS = { home: House, cart: ShoppingCart, car: Car, food: Utensils, phone: Smartphone, power: Zap, shield: ShieldCheck, repeat: Repeat, health: HeartPulse, fun: Clapperboard, clothes: Shirt, gift: Gift, gym: Dumbbell, sport: Trophy, hockey: Hockey, climbing: Mountain, selfcare: Scissors, coffee: Coffee, travel: Plane, study: GraduationCap, pet: PawPrint, repair: Wrench, wifi: Wifi, piggy: PiggyBank, growth: TrendingUp, bank: Landmark, wallet: Wallet, dot: CircleDot, none: CircleHelp };
</script>
<script lang="ts">
  let { name, size = 19 }: { name: string; size?: number } = $props();
  const I = $derived(ICONS[name as keyof typeof ICONS] ?? CircleDot);
</script>
<I {size} strokeWidth={2} aria-hidden="true" />
