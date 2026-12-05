<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Confetti from '#lib/components/santa/Confetti.svelte';
	import SlotMachine from '#lib/components/santa/SlotMachine.svelte';
	import Snow from '#lib/components/santa/Snow.svelte';
	import { daysUntil, formatEventDate, formatInstant, pluralDays } from '#lib/format.ts';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let receiver = $state(untrack(() => data.receiver));
	let pulledAt = $state(untrack(() => data.pulledAt));
	let showResult = $state(untrack(() => Boolean(data.receiver)));
	let sound = $state(false);
	let error = $state('');
	let confetti: Confetti | undefined = $state();
	let machine: SlotMachine | undefined = $state();

	const days = $derived(daysUntil(data.event.date));

	onMount(() => {
		sound = localStorage.getItem('santa-sound') === 'on';
	});

	function toggleSound() {
		sound = !sound;
		localStorage.setItem('santa-sound', sound ? 'on' : 'off');
	}

	async function onPull(): Promise<string> {
		error = '';
		showResult = false;
		const res = await fetch(`/s/${page.params.token}/pull`, { method: 'POST' });
		if (!res.ok) {
			error = 'Nepodařilo se spojit se serverem. Zkus to znovu.';
			throw new Error(await res.text());
		}
		const body: { receiver: string; pulledAt: string } = await res.json();
		pulledAt = body.pulledAt;
		return body.receiver;
	}

	function onLanded(name: string) {
		receiver = name;
		confetti?.burst(0.5, 0.42);
		setTimeout(() => (showResult = true), 450);
	}
</script>

<svelte:head>
	<title>Secret Santa · {data.name}</title>
</svelte:head>

<Snow />
<Confetti bind:this={confetti} />

<main class="relative z-10 mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-6 pb-12">
	<header class="flex items-center justify-between">
		<p class="text-sm text-muted-foreground">{data.event.title}</p>
		<button
			class="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-wine-800"
			onclick={toggleSound}
			aria-pressed={sound}
			aria-label={sound ? 'Vypnout zvuk' : 'Zapnout zvuk'}
		>
			{sound ? '🔊 Zvuk' : '🔇 Zvuk'}
		</button>
	</header>

	<section class="mt-6 text-center" in:fade={{ duration: 600 }}>
		<h1 class="font-display text-[clamp(2rem,9vw,3rem)] leading-tight font-semibold text-gold-gradient">
			Ahoj, {data.name}!
		</h1>
		<p class="mx-auto mt-2 max-w-sm text-balance text-cream/80">
			{#if receiver}
				Tvůj los je jasný. Zatočit si můžeš kdykoli znovu, padne pořád stejné jméno.
			{:else}
				Zatáhni za páku a zjisti, komu letos děláš Ježíška.
			{/if}
		</p>
	</section>

	<div class="mt-8" in:fly={{ y: 30, duration: 800, easing: cubicOut }}>
		<SlotMachine bind:this={machine} names={data.others} result={receiver} {sound} {onPull} {onLanded} />
	</div>

	{#if error}
		<p class="mt-4 text-center text-sm text-destructive">{error}</p>
	{/if}

	{#if showResult && receiver}
		<section
			class="mt-8 rounded-3xl border border-gold-400/30 bg-gradient-to-b from-wine-800/90 to-wine-900/90 p-6 text-center shadow-[0_30px_80px_-30px_#000] backdrop-blur"
			in:fly={{ y: 40, duration: 700, easing: cubicOut }}
		>
			<p class="text-xs font-semibold tracking-[0.2em] text-gold-300/80 uppercase">Obdarováváš</p>
			<p class="mt-2 font-display text-[clamp(2.2rem,11vw,3.4rem)] leading-none font-semibold text-gold-gradient">
				{receiver}
			</p>
			<p class="mt-3 text-sm text-cream/60">Psst! Nikomu to neříkej. 🤫</p>

			<dl class="mt-6 grid gap-3 text-left sm:grid-cols-3">
				{#if data.event.budget}
					<div class="rounded-2xl bg-wine-950/40 p-3">
						<dt class="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Rozpočet</dt>
						<dd class="mt-1 font-semibold">{data.event.budget}</dd>
					</div>
				{/if}
				<div class="rounded-2xl bg-wine-950/40 p-3">
					<dt class="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Kdy</dt>
					<dd class="mt-1 font-semibold first-letter:uppercase">
						{formatEventDate(data.event.date)}
						{#if days !== undefined}<span class="block text-xs font-normal text-gold-300">{pluralDays(days)}</span>{/if}
					</dd>
				</div>
				{#if data.event.place}
					<div class="rounded-2xl bg-wine-950/40 p-3">
						<dt class="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Kde</dt>
						<dd class="mt-1 font-semibold">{data.event.place}</dd>
					</div>
				{/if}
			</dl>

			<button
				class="mt-6 inline-flex items-center gap-2 rounded-full border border-gold-400/40 px-5 py-2.5 text-sm font-semibold text-gold-200 transition hover:bg-gold-400/10"
				onclick={() => {
					window.scrollTo({ top: 0, behavior: 'smooth' });
					void machine?.pull();
				}}
			>
				↻ Zatočit znovu
			</button>

			{#if pulledAt}
				<p class="mt-4 text-xs text-cream/45">Poprvé vylosováno {formatInstant(pulledAt)}</p>
			{/if}
		</section>
	{/if}
</main>
