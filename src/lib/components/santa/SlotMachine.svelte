<script lang="ts">
	import Reel from './Reel.svelte';
	import * as sfx from './sound';

	const SYMBOLS = ['🎁', '⭐', '🎄', '🔔', '❄️', '🦌', '🍪', '🧦'];

	let {
		names,
		result,
		sound = false,
		disabled = false,
		onPull,
		onLanded
	}: {
		/** Names to fill the reel with while spinning. */
		names: readonly string[];
		/** The giftee if already known (shown while idle). */
		result: string | undefined;
		sound?: boolean;
		disabled?: boolean;
		/** Called when the lever is pulled; resolves with the giftee. */
		onPull: () => Promise<string>;
		onLanded?: (receiver: string) => void;
	} = $props();

	let left: Reel | undefined = $state();
	let middle: Reel | undefined = $state();
	let right: Reel | undefined = $state();

	let busy = $state(false);
	let leverPull = $state(0); // 0..1
	let dragging = $state(false);
	let win = $state(false);
	let leftValue = $state('🎁');
	let rightValue = $state('🎁');

	const shown = $derived(result ?? '?');
	const fillerNames = $derived(names.length ? names : ['?']);

	const ROW = 76;
	const SIDE_ROW = ROW;

	export async function pull() {
		if (busy || disabled) return;
		busy = true;
		win = false;
		if (sound) {
			sfx.unlockAudio();
			sfx.lever();
		}
		// Spring the lever down and back.
		leverPull = 1;
		setTimeout(() => (leverPull = 0), 260);

		const receiverPromise = onPull();
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		try {
			// Start the side reels straight away; the name reel waits for the server.
			const sides = Promise.all([
				left?.spin('🎁', { duration: reduced ? 0 : 2300, length: 18 }),
				right?.spin('🎁', { duration: reduced ? 0 : 3100, length: 24 })
			]);
			const receiver = await receiverPromise;
			await Promise.all([
				sides,
				middle?.spin(receiver, { duration: reduced ? 0 : 4600, length: 34 })
			]);
			win = true;
			if (sound) sfx.chime();
			onLanded?.(receiver);
		} finally {
			busy = false;
		}
	}

	function onTick() {
		if (sound) sfx.tick();
	}

	// --- Lever dragging -------------------------------------------------------
	let startY = 0;
	const TRAVEL = 110;

	function down(e: PointerEvent) {
		if (busy || disabled) return;
		dragging = true;
		startY = e.clientY;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e: PointerEvent) {
		if (!dragging) return;
		leverPull = Math.min(Math.max((e.clientY - startY) / TRAVEL, 0), 1);
	}
	function up(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		const tapped = Math.abs(e.clientY - startY) < 6;
		if (tapped || leverPull > 0.55) void pull();
		else leverPull = 0;
	}
	function key(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			void pull();
		}
	}
</script>

<div class="relative mx-auto flex w-full max-w-[480px] items-center justify-center gap-1 select-none">
	<!-- Cabinet -->
	<div class="cabinet relative w-[86%] rounded-[34px] p-[10px]" class:win>
		<div class="rounded-[26px] bg-gradient-to-b from-wine-600 via-wine-700 to-wine-900 p-4 pb-5 shadow-inner">
			<!-- Marquee -->
			<div class="marquee relative mb-4 rounded-2xl px-4 py-2.5 text-center">
				<div class="bulbs" aria-hidden="true">
					{#each Array.from({ length: 14 }) as _, i (i)}
						<span style:animation-delay="{(i % 2) * 0.45}s"></span>
					{/each}
				</div>
				<p class="font-display text-[clamp(1.05rem,4.6vw,1.45rem)] font-bold tracking-wide text-gold-gradient">
					Ježíškova mašina
				</p>
			</div>

			<!-- Reels window -->
			<div class="window relative grid grid-cols-[1fr_3.2fr_1fr] gap-1.5 rounded-2xl p-1.5">
				<div class="reel-bg rounded-xl">
					<Reel
						bind:this={left}
						items={SYMBOLS}
						value={leftValue}
						rowHeight={SIDE_ROW}
						class="h-full"
						itemClass="text-[clamp(1.5rem,7vw,2.2rem)]"
						{onTick}
					/>
				</div>
				<div class="reel-bg flex items-center rounded-xl">
					<Reel
						bind:this={middle}
						items={fillerNames}
						value={shown}
						idleFiller="✦"
						rowHeight={ROW}
						class="w-full"
						itemClass="px-2 font-display font-semibold text-wine-900 text-[clamp(1.05rem,5.4vw,1.75rem)] [overflow-wrap:anywhere]"
						{onTick}
					/>
				</div>
				<div class="reel-bg rounded-xl">
					<Reel
						bind:this={right}
						items={SYMBOLS}
						value={rightValue}
						rowHeight={SIDE_ROW}
						class="h-full"
						itemClass="text-[clamp(1.5rem,7vw,2.2rem)]"
					/>
				</div>
				<!-- Win line and glass -->
				<div
					class="winline pointer-events-none absolute inset-x-0.5 top-1/2 -translate-y-1/2 rounded-lg"
					style:height="{ROW}px"
				></div>
				<div class="glass pointer-events-none absolute inset-0 rounded-2xl"></div>
			</div>

			<!-- Coin tray -->
			<div class="mx-auto mt-4 h-3 w-2/3 rounded-full bg-wine-950/70 shadow-[inset_0_2px_6px_#000]"></div>
		</div>
	</div>

	<!-- Lever -->
	<div
		class="lever relative h-[230px] w-[12%] min-w-10 touch-none outline-none"
		role="button"
		tabindex={disabled ? -1 : 0}
		aria-label="Zatáhnout za páku"
		aria-disabled={busy || disabled}
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onkeydown={key}
	>
		<div class="absolute bottom-6 left-1/2 h-10 w-5 -translate-x-1/2 rounded-md bg-gradient-to-r from-gold-700 via-gold-400 to-gold-700"></div>
		<div
			class="rod absolute bottom-12 left-1/2 w-[7px] -translate-x-1/2 rounded-full"
			class:springy={!dragging}
			style:height="{150 - leverPull * 112}px"
		>
			<div
				class="knob absolute -top-6 left-1/2 size-11 -translate-x-1/2 rounded-full"
				class:pulse={!busy && !disabled && !result && leverPull === 0}
			></div>
		</div>
	</div>
</div>

<style>
	.cabinet {
		background: linear-gradient(145deg, #fff3cf, #e8b54a 30%, #9b6c1c 55%, #f0cf7a 75%, #7a5414);
		box-shadow:
			0 30px 80px -20px #000c,
			0 0 0 1px #0006,
			inset 0 2px 0 #fff8;
		transition: box-shadow 400ms;
	}
	.cabinet.win {
		box-shadow:
			0 30px 80px -20px #000c,
			0 0 60px 6px #f0cf7a66,
			inset 0 2px 0 #fff8;
	}
	.marquee {
		background: radial-gradient(120% 140% at 50% 0%, #4a1220, #1a0609);
		box-shadow: inset 0 0 0 2px #c9922b, inset 0 0 20px #000;
	}
	.bulbs {
		position: absolute;
		inset: 4px 10px auto;
		display: flex;
		justify-content: space-between;
	}
	.bulbs span {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: #fff3cf;
		box-shadow: 0 0 8px 2px #f0cf7a;
		animation: chase 0.9s steps(1) infinite;
	}
	.win .bulbs span {
		animation-duration: 0.25s;
	}
	@keyframes chase {
		50% {
			background: #7a5414;
			box-shadow: none;
		}
	}
	.window {
		background: linear-gradient(#1a0609, #2a0d12);
		box-shadow:
			inset 0 0 0 2px #c9922b,
			inset 0 6px 16px #000;
	}
	.reel-bg {
		overflow: hidden;
		background: linear-gradient(180deg, #d8c9ab 0%, #fffaf0 22%, #fffaf0 78%, #d8c9ab 100%);
		box-shadow: inset 0 10px 14px -8px #0008, inset 0 -10px 14px -8px #0008;
	}
	.winline {
		border-block: 2px solid #c0283acc;
		box-shadow:
			0 0 10px #e2574c66,
			inset 0 0 12px #e2574c33;
		opacity: 0.7;
	}
	.win .winline {
		opacity: 1;
		animation: flash 0.35s 4;
	}
	@keyframes flash {
		50% {
			opacity: 0.2;
		}
	}
	.glass {
		background: linear-gradient(165deg, #ffffff40 0%, #ffffff10 30%, transparent 45%);
		box-shadow: inset 0 0 30px #0005;
	}
	.rod {
		background: linear-gradient(90deg, #8a8f99, #f3f5f8 45%, #8a8f99);
		box-shadow: 0 2px 4px #0008;
	}
	.rod.springy {
		transition: height 520ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.knob {
		background: radial-gradient(circle at 35% 30%, #ff8a8a, #c0283a 45%, #6d0f1c);
		box-shadow:
			0 6px 14px #000a,
			inset 0 -3px 6px #0006;
		cursor: grab;
	}
	.lever:active .knob {
		cursor: grabbing;
	}
	.lever:focus-visible .knob {
		outline: 3px solid #f0cf7a;
		outline-offset: 3px;
	}
	.knob.pulse {
		animation: pulse 1.8s ease-in-out infinite;
	}
	@keyframes pulse {
		0%,
		100% {
			box-shadow:
				0 6px 14px #000a,
				0 0 0 0 #e2574c88;
		}
		50% {
			box-shadow:
				0 6px 14px #000a,
				0 0 0 12px #e2574c00;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bulbs span,
		.knob.pulse,
		.win .winline {
			animation: none;
		}
	}
</style>
