<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	let { class: className, value = $bindable(), ...rest }: HTMLInputAttributes = $props();
</script>

<input
	bind:value
	class={cn(
		'h-10 w-full rounded-[var(--radius)] border border-input bg-wine-950/40 px-3 text-sm text-cream placeholder:text-muted-foreground transition-colors focus-visible:border-gold-300 focus-visible:outline-none',
		className
	)}
	{...rest}
/>
