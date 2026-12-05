<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.ts';

	const tones = {
		neutral: 'bg-wine-700/60 text-cream/70',
		gold: 'bg-gold-400/15 text-gold-300 ring-1 ring-gold-400/30',
		green: 'bg-pine-500/20 text-emerald-300 ring-1 ring-pine-500/40'
	};

	let {
		tone = 'neutral',
		class: className,
		children
	}: { tone?: keyof typeof tones; class?: string; children?: Snippet } = $props();
</script>

<span
	class={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', tones[tone], className)}
>
	{@render children?.()}
</span>
