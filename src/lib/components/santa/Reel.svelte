<script lang="ts">
	/**
	 * One slot-machine reel. The result is decided before the spin; the reel is
	 * choreographed to land on it with a wind-up, motion blur, deceleration and
	 * a small overshoot-and-settle.
	 */
	import { cn } from '#lib/utils.ts';

	let {
		items,
		value,
		rowHeight = 72,
		rows = 3,
		class: className = '',
		itemClass = '',
		idleFiller,
		onTick
	}: {
		/** Filler entries shown while spinning. */
		items: readonly string[];
		/** What the reel shows while idle. */
		value: string;
		rowHeight?: number;
		rows?: number;
		class?: string;
		itemClass?: string;
		/** Shown above and below the value while idle; random fillers if unset. */
		idleFiller?: string;
		onTick?: () => void;
	} = $props();

	let stripEl: HTMLDivElement | undefined = $state();
	let strip: string[] = $state([]);
	let spinning = $state(false);
	let landed = $state(false);
	/** What the win line shows after the last spin. */
	let lastTarget: string | undefined;

	const pick = (...exclude: string[]) => {
		const pool = items.filter((i) => !exclude.includes(i));
		return pool.length ? pool[Math.floor(Math.random() * pool.length)]! : (items[0] ?? '');
	};

	// Idle strip: one filler above and below the value.
	$effect(() => {
		if (!spinning) strip = [idleFiller ?? pick(value), value, idleFiller ?? pick(value)];
	});

	const offsetFor = (centerIndex: number) => -(centerIndex - Math.floor(rows / 2)) * rowHeight;

	export async function spin(
		target: string,
		{ duration = 4200, delay = 0, length = 28 }: { duration?: number; delay?: number; length?: number } = {}
	): Promise<void> {
		if (!stripEl) return;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		landed = false;
		if (stripEl) stripEl.style.transform = `translateY(${offsetFor(1)}px)`;

		const from = lastTarget ?? value;
		const fillers: string[] = [];
		let prev = from;
		for (let i = 0; i < length; i++)
			fillers.push((prev = i === length - 1 ? pick(prev, target) : pick(prev)));
		const next = [strip[0] ?? pick(from), from, ...fillers, target, pick(target, fillers.at(-1) ?? '')];
		lastTarget = target;
		const startIndex = 1;
		const endIndex = next.length - 2;

		spinning = true;
		strip = next;
		await new Promise(requestAnimationFrame);

		const start = offsetFor(startIndex);
		const end = offsetFor(endIndex);
		if (reduced) {
			stripEl.style.transform = `translateY(${end}px)`;
			landed = true;
			return;
		}

		const overshoot = rowHeight * 0.22;
		const wind = rowHeight * 0.35;
		const animation = stripEl.animate(
			[
				{ transform: `translateY(${start}px)`, easing: 'cubic-bezier(.45,0,.55,1)' },
				{ transform: `translateY(${start + wind}px)`, offset: 0.05, easing: 'cubic-bezier(.12,.55,.08,1)' },
				{ transform: `translateY(${end - overshoot}px)`, offset: 0.9, easing: 'cubic-bezier(.3,0,.3,1)' },
				{ transform: `translateY(${end}px)` }
			],
			{ duration, delay, fill: 'forwards' }
		);
		stripEl.animate(
			[
				{ filter: 'blur(0px)' },
				{ filter: 'blur(0px)', offset: 0.05 },
				{ filter: 'blur(3.5px)', offset: 0.14 },
				{ filter: 'blur(1.5px)', offset: 0.55 },
				{ filter: 'blur(0px)', offset: 0.78 },
				{ filter: 'blur(0px)' }
			],
			{ duration, delay }
		);

		// Tick each time a row passes the win line.
		let lastRow = startIndex;
		let raf = 0;
		const watch = () => {
			if (!stripEl) return;
			const m = new DOMMatrixReadOnly(getComputedStyle(stripEl).transform);
			const row = Math.round(-m.m42 / rowHeight);
			if (row !== lastRow) {
				lastRow = row;
				onTick?.();
			}
			raf = requestAnimationFrame(watch);
		};
		raf = requestAnimationFrame(watch);

		await animation.finished;
		cancelAnimationFrame(raf);
		stripEl.style.transform = `translateY(${end}px)`;
		animation.cancel();
		landed = true;
	}

	/** Called after a spin to settle back to an idle strip showing `value`. */
	export function settle() {
		spinning = false;
		if (stripEl) stripEl.style.transform = '';
	}
</script>

<div
	class={cn('relative overflow-hidden', className)}
	style:height="{rowHeight * rows}px"
	aria-live="polite"
>
	<div
		bind:this={stripEl}
		class="will-change-transform"
		style:transform={spinning ? undefined : `translateY(${offsetFor(1)}px)`}
	>
		{#each strip as item, i (i)}
			<div
				class={cn(
					'flex items-center justify-center text-center leading-none',
					itemClass,
					landed && i === strip.length - 2 && 'reel-landed'
				)}
				style:height="{rowHeight}px"
				aria-hidden={i !== (spinning ? strip.length - 2 : 1)}
			>
				{item}
			</div>
		{/each}
	</div>
</div>

<style>
	.reel-landed {
		animation: land 900ms cubic-bezier(0.2, 0.9, 0.2, 1) both;
	}
	@keyframes land {
		0% {
			transform: scale(1);
			text-shadow: 0 0 0 transparent;
		}
		35% {
			transform: scale(1.12);
			text-shadow: 0 0 24px #f0cf7a;
		}
		100% {
			transform: scale(1);
			text-shadow: 0 0 12px #f0cf7a88;
		}
	}
</style>
