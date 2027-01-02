<script module lang="ts">
  import { Beer, House, ShoppingCart, Car, Utensils, Smartphone, Zap, ShieldCheck, HeartPulse, Shirt, Gift, Plane, GraduationCap, Dumbbell, Clapperboard, Repeat, PiggyBank, TrendingUp, Landmark, PawPrint, Wrench, Wifi, Coffee, Wallet, CircleDot, CircleHelp, Scissors, Mountain, Trophy, Heart, Flower2 } from '@lucide/svelte';
  import Hockey from './Hockey.svelte';
  import Pouches from './Pouches.svelte';
  export const ICONS = { home: House, cart: ShoppingCart, car: Car, food: Utensils, phone: Smartphone, power: Zap, shield: ShieldCheck, repeat: Repeat, health: HeartPulse, fun: Clapperboard, beer: Beer, pouches: Pouches, clothes: Shirt, gift: Gift, flowers: Flower2, heart: Heart, gym: Dumbbell, sport: Trophy, hockey: Hockey, climbing: Mountain, selfcare: Scissors, coffee: Coffee, travel: Plane, study: GraduationCap, pet: PawPrint, repair: Wrench, wifi: Wifi, piggy: PiggyBank, growth: TrendingUp, bank: Landmark, wallet: Wallet, dot: CircleDot, none: CircleHelp };
  const HUES: Record<string, string> = { green: 'cart piggy growth gym', blue: 'car home phone wifi bank pouches', orange: 'food coffee hockey repair', violet: 'fun repeat study climbing', pink: 'health clothes gift flowers heart selfcare pet', amber: 'beer power travel sport shield' };
  /** Each icon keeps one colour everywhere, so a category is quick to spot. */
  export const hue = (name: string) => { const h = Object.keys(HUES).find((k) => HUES[k]!.split(' ').includes(name)); return h ? `var(--${h})` : 'var(--soft)'; };
</script>
<script lang="ts">
  let { name, size = 19 }: { name: string; size?: number } = $props();
  const I = $derived(ICONS[name as keyof typeof ICONS] ?? CircleDot);
</script>
<I {size} strokeWidth={2} aria-hidden="true" />
