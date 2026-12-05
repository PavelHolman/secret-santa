<script lang="ts">
	import type { HTMLLabelAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	let { class: className, children, ...rest }: HTMLLabelAttributes = $props();
</script>

<label class={cn('text-xs font-semibold tracking-wide text-muted-foreground uppercase', className)} {...rest}>
	{@render children?.()}
</label>
