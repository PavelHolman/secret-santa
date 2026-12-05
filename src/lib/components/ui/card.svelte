<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.ts';

	let {
		class: className,
		title,
		description,
		actions,
		children
	}: {
		class?: string;
		title?: string;
		description?: string;
		actions?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<section
	class={cn(
		'rounded-[calc(var(--radius)*1.4)] border border-border bg-card p-5 shadow-[0_20px_60px_-30px_#000] backdrop-blur-sm sm:p-6',
		className
	)}
>
	{#if title || actions}
		<header class="mb-4 flex items-start justify-between gap-4">
			<div>
				{#if title}<h2 class="font-display text-xl font-semibold text-gold-200">{title}</h2>{/if}
				{#if description}<p class="mt-1 text-sm text-muted-foreground">{description}</p>{/if}
			</div>
			{@render actions?.()}
		</header>
	{/if}
	{@render children?.()}
</section>
