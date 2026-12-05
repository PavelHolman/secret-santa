<script lang="ts">
	import { untrack } from 'svelte';
	import { fade, fly, scale } from 'svelte/transition';
	import { backOut, cubicOut } from 'svelte/easing';
	import Confetti from '#lib/components/santa/Confetti.svelte';
	import Reel from '#lib/components/santa/Reel.svelte';
	import Snow from '#lib/components/santa/Snow.svelte';
	import * as sfx from '#lib/components/santa/sound.ts';
	import Button from '#lib/components/ui/button.svelte';
	import type { EveningState } from "#lib/server/santa.ts";
	import type { PageProps } from './$types';

	type State = EveningState;

	let { data }: PageProps = $props();
	let ev: State = $state(untrack(() => data.state));
	let reel: Reel | undefined = $state();
	let confetti: Confetti | undefined = $state();
	let busy = $state(false);
	/** The pair currently on screen after a reveal. */
	let current = $state<{ giver: string; receiver: string } | undefined>(
		untrack(() => data.state.revealed.at(-1))
	);
	let phase = $state<'giver' | 'spinning' | 'revealed'>(
		untrack(() => (data.state.revealed.length ? 'revealed' : 'giver'))
	);
	let sound = $state(true);

	const done = $derived(ev.started && ev.step >= ev.total);

	async function post(body: object): Promise<State> {
		const res = await fetch('/admin/evening', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		if (!res.ok) throw new Error(await res.text());
		return res.json();
	}

	async function start() {
		busy = true;
		try {
			ev = await post({ action: 'start' });
			phase = 'giver';
			current = undefined;
		} finally {
			busy = false;
		}
	}

	async function reveal() {
		if (busy || done || !ev.nextGiver) return;
		busy = true;
		const giver = ev.nextGiver;
		try {
			if (sound) sfx.unlockAudio();
			const next = await post({ action: 'step', step: ev.step + 1 });
			const pair = next.revealed.at(-1)!;
			phase = 'spinning';
			current = { giver, receiver: '?' };
			await new Promise(requestAnimationFrame);
			await reel?.spin(pair.receiver, { duration: 5200, length: 40 });
			current = pair;
			ev = next;
			phase = 'revealed';
			if (sound) sfx.chime();
			confetti?.burst(0.5, 0.5, 260);
		} finally {
			busy = false;
		}
	}

	function nextGiver() {
		if (busy || done) return;
		phase = 'giver';
	}

	async function back() {
		if (busy || ev.step === 0) return;
		busy = true;
		try {
			ev = await post({ action: 'step', step: ev.step - 1 });
			current = ev.revealed.at(-1);
			phase = current ? 'revealed' : 'giver';
		} finally {
			busy = false;
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if (!ev.started) return;
		if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
			e.preventDefault();
			if (phase === 'giver') void reveal();
			else if (phase === 'revealed') nextGiver();
		} else if (e.key === 'ArrowLeft') void back();
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>Večerní odhalení · {data.event.title}</title></svelte:head>

<Snow count={120} />
<Confetti bind:this={confetti} />

<main class="relative z-10 flex min-h-dvh flex-col items-center px-6 py-8">
	<header class="flex w-full max-w-6xl items-center justify-between text-sm text-cream/60">
		<a href="/admin" class="hover:text-cream">← Správa</a>
		<p class="font-display text-lg text-gold-200">{data.event.title}</p>
		<div class="flex items-center gap-3">
			{#if ev.started}<span>{ev.step} / {ev.total}</span>{/if}
			<button onclick={() => (sound = !sound)} aria-pressed={sound}>{sound ? '🔊' : '🔇'}</button>
		</div>
	</header>

	<section class="flex w-full max-w-5xl flex-1 flex-col items-center justify-center text-center">
		{#if !ev.started}
			<div in:fade>
				<div class="text-8xl">🎄</div>
				<h1 class="mt-6 font-display text-[clamp(3rem,8vw,6rem)] leading-none font-semibold text-gold-gradient">
					Večerní odhalení
				</h1>
				<p class="mx-auto mt-6 max-w-xl text-xl text-cream/75">
					Půjdeme dokola. Kdo předává dárek, toho odhalíme, a obdarovaný pak pokračuje dál.
				</p>
				<Button size="lg" class="mt-10 h-16 px-10 text-xl" onclick={start} disabled={busy}>
					✨ Spustit odhalení
				</Button>
			</div>
		{:else if done && phase !== 'spinning' && !current}
			<div in:scale={{ duration: 700, easing: backOut }}>
				<h1 class="font-display text-7xl font-semibold text-gold-gradient">Kruh je uzavřený! 🎉</h1>
			</div>
		{:else if phase === 'giver'}
			{#key ev.step}
				<div in:fly={{ y: 40, duration: 600, easing: cubicOut }}>
					<p class="text-2xl tracking-[0.2em] text-gold-300/80 uppercase">Dárek předává</p>
					<p class="mt-4 font-display text-[clamp(4rem,12vw,9rem)] leading-none font-semibold text-gold-gradient">
						{ev.nextGiver}
					</p>
					<Button size="lg" class="mt-12 h-16 px-10 text-xl" onclick={reveal} disabled={busy}>
						🎰 Komu?
					</Button>
					<p class="mt-4 text-sm text-cream/40">mezerník</p>
				</div>
			{/key}
		{:else if current}
			<div class="w-full" in:fade>
				<p class="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-semibold text-cream">
					{current.giver} <span class="text-gold-300">obdarovává</span>
				</p>
				<div
					class="mx-auto mt-8 w-full max-w-3xl overflow-hidden rounded-[2rem] border-4 border-gold-400 bg-gradient-to-b from-[#d8c9ab] via-[#fffaf0] to-[#d8c9ab] shadow-[0_0_80px_-10px_#f0cf7a88,inset_0_10px_20px_#0006]"
				>
					<div class="relative [mask-image:linear-gradient(transparent,#000_30%,#000_70%,transparent)]">
					<Reel
						bind:this={reel}
						items={ev.names.filter((n) => n !== current?.giver)}
						value={current.receiver}
						idleFiller="✦"
						rowHeight={140}
						itemClass="font-display font-semibold text-wine-900 text-[clamp(3rem,8vw,6rem)]"
						onTick={() => sound && sfx.tick(0.8)}
					/>
					</div>
				</div>
				{#if phase === 'revealed'}
					<div class="mt-10" in:fade={{ delay: 300 }}>
						{#if done}
							<p class="font-display text-4xl text-gold-200">A kruh je uzavřený! 🎉</p>
						{:else}
							<Button size="lg" class="h-14 px-8 text-lg" onclick={nextGiver}>
								Pokračuje {current.receiver} →
							</Button>
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</section>

	{#if ev.revealed.length}
		<footer class="mt-8 w-full max-w-6xl">
			<ol class="flex flex-wrap items-center justify-center gap-2 text-sm">
				{#each ev.revealed as pair, i (i)}
					<li
						class="rounded-full border border-gold-400/30 bg-wine-800/70 px-3 py-1.5"
						in:scale={{ duration: 400, easing: backOut }}
					>
						{pair.giver} <span class="text-gold-300">→</span> {pair.receiver}
					</li>
				{/each}
			</ol>
			<p class="mt-4 text-center text-xs text-cream/35">← zpět · mezerník / → dál</p>
		</footer>
	{/if}
</main>
