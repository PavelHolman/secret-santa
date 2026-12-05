<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const buttonVariants = tv({
		base: 'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius)] font-semibold whitespace-nowrap transition-all select-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0',
		variants: {
			variant: {
				default:
					'bg-gradient-to-b from-gold-300 to-gold-500 text-wine-950 shadow-[0_1px_0_#fff6_inset,0_6px_20px_-6px_#e8b54a88] hover:brightness-110',
				secondary: 'bg-secondary text-secondary-foreground hover:bg-wine-600',
				outline: 'border border-input bg-transparent hover:bg-wine-800',
				ghost: 'hover:bg-wine-800',
				destructive: 'bg-destructive/90 text-white hover:bg-destructive'
			},
			size: {
				default: 'h-10 px-4 text-sm',
				sm: 'h-8 px-3 text-xs',
				lg: 'h-12 px-6 text-base',
				icon: 'size-9'
			}
		},
		defaultVariants: { variant: 'default', size: 'default' }
	});

	export type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];
	export type ButtonSize = VariantProps<typeof buttonVariants>['size'];
</script>

<script lang="ts">
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';

	type Props = HTMLButtonAttributes &
		Pick<HTMLAnchorAttributes, 'href'> & { variant?: ButtonVariant; size?: ButtonSize };

	let { class: className, variant, size, href, children, type = 'button', ...rest }: Props = $props();
</script>

{#if href}
	<a {href} class={cn(buttonVariants({ variant, size }), className)}>{@render children?.()}</a>
{:else}
	<button {type} class={cn(buttonVariants({ variant, size }), className)} {...rest}>
		{@render children?.()}
	</button>
{/if}
