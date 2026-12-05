<script lang="ts">
	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	let { class: className, value = $bindable(), ...rest }: HTMLTextareaAttributes = $props();
</script>

<textarea
	bind:value
	class={cn(
		'min-h-24 w-full rounded-[var(--radius)] border border-input bg-wine-950/40 px-3 py-2 text-sm text-cream placeholder:text-muted-foreground focus-visible:border-gold-300 focus-visible:outline-none',
		className
	)}
	{...rest}
></textarea>
