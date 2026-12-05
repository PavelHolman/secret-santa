<script lang="ts">
	import { enhance } from '$app/forms';
	import { Temporal } from 'temporal-polyfill';
	import Badge from '#lib/components/ui/badge.svelte';
	import Button from '#lib/components/ui/button.svelte';
	import Card from '#lib/components/ui/card.svelte';
	import Input from '#lib/components/ui/input.svelte';
	import Label from '#lib/components/ui/label.svelte';
	import Textarea from '#lib/components/ui/textarea.svelte';
	import { formatEventDate, formatInstant } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const drawn = $derived(Boolean(data.event.drawnAt));
	const nameOf = $derived(new Map(data.people.map((p) => [p.id, p.name])));
	const pulledCount = $derived(data.people.filter((p) => p.pulledAt).length);
	const openedCount = $derived(data.people.filter((p) => p.firstOpenedAt).length);

	let copied = $state<string | null>(null);
	let exclusionA = $state('');
	let exclusionB = $state('');

	async function copy(text: string, key: string) {
		await navigator.clipboard.writeText(text);
		copied = key;
		setTimeout(() => copied === key && (copied = null), 1600);
	}

	const messageFor = (name: string, link: string) =>
		`Ahoj ${name}! 🎅 Tady je tvůj osobní odkaz na Secret Santa losování: ${link}\nNeposílej ho nikomu dalšímu.`;

	const allMessages = $derived(
		data.people
			.filter((p) => p.link)
			.map((p) => `${p.name}: ${p.link}`)
			.join('\n')
	);

	const relative = (iso: string | undefined) => {
		if (!iso) return '';
		const mins = Math.round(
			Temporal.Instant.from(iso).until(Temporal.Now.instant()).total({ unit: 'minutes' })
		);
		if (mins < 1) return 'právě teď';
		if (mins < 60) return `před ${mins} min`;
		if (mins < 60 * 24) return `před ${Math.round(mins / 60)} h`;
		return formatInstant(iso);
	};

	const confirmSubmit = (message: string) => (e: SubmitEvent) => {
		if (!confirm(message)) e.preventDefault();
	};
</script>

<svelte:head><title>Správa · Secret Santa</title></svelte:head>

<main class="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:py-12">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<p class="text-sm text-muted-foreground">Správa losování</p>
			<h1 class="font-display text-4xl font-semibold text-gold-gradient">{data.event.title}</h1>
			<p class="mt-1 text-sm text-cream/70 first-letter:uppercase">
				{formatEventDate(data.event.date)}{data.event.place ? ` · ${data.event.place}` : ''}
			</p>
		</div>
		<div class="flex gap-2">
			{#if drawn}
				<Button href="/admin/evening" variant="secondary">🎄 Večerní odhalení</Button>
			{/if}
			<form method="POST" action="/admin/login?/logout">
				<Button type="submit" variant="ghost">Odhlásit</Button>
			</form>
		</div>
	</header>

	{#if form && 'message' in form && form.message}
		<p class="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">{form.message}</p>
	{/if}

	{#if drawn}
		<div class="grid grid-cols-3 gap-3">
			<div class="rounded-2xl border border-border bg-card p-4 text-center">
				<p class="font-display text-3xl font-semibold text-gold-200">{data.people.length}</p>
				<p class="text-xs text-muted-foreground">účastníků</p>
			</div>
			<div class="rounded-2xl border border-border bg-card p-4 text-center">
				<p class="font-display text-3xl font-semibold text-gold-200">{openedCount}</p>
				<p class="text-xs text-muted-foreground">otevřelo odkaz</p>
			</div>
			<div class="rounded-2xl border border-border bg-card p-4 text-center">
				<p class="font-display text-3xl font-semibold text-gold-200">{pulledCount}</p>
				<p class="text-xs text-muted-foreground">zatočilo</p>
			</div>
		</div>
	{/if}

	<Card title="Událost" description="Tohle uvidí každý na kartě se svým losem.">
		<form method="POST" action="?/event" use:enhance={() => async ({ update }) => update({ reset: false })} class="grid gap-4 sm:grid-cols-2">
			<div class="space-y-1.5 sm:col-span-2">
				<Label for="title">Název</Label>
				<Input id="title" name="title" value={data.event.title} />
			</div>
			<div class="space-y-1.5">
				<Label for="budget">Rozpočet</Label>
				<Input id="budget" name="budget" value={data.event.budget} placeholder="např. 500 Kč" />
			</div>
			<div class="space-y-1.5">
				<Label for="date">Kdy</Label>
				<Input id="date" name="date" type="datetime-local" value={data.event.date} required />
			</div>
			<div class="space-y-1.5 sm:col-span-2">
				<Label for="place">Kde</Label>
				<Input id="place" name="place" value={data.event.place} placeholder="např. U Pavla, Vinohradská 12" />
			</div>
			<div class="flex items-center gap-3 sm:col-span-2">
				<Button type="submit">Uložit</Button>
				{#if form && 'saved' in form}<span class="text-sm text-emerald-300">Uloženo ✓</span>{/if}
			</div>
		</form>
	</Card>

	<Card
		title="Účastníci"
		description={drawn
			? 'Každému pošli jeho odkaz do soukromé zprávy. Páry tady nikdy neuvidíš.'
			: 'Přidej jména, jedno na řádek. Po losování už seznam nejde měnit.'}
	>
		{#snippet actions()}
			{#if drawn && allMessages}
				<Button size="sm" variant="outline" onclick={() => copy(allMessages, 'all')}>
					{copied === 'all' ? 'Zkopírováno ✓' : 'Kopírovat všechny odkazy'}
				</Button>
			{/if}
		{/snippet}

		{#if !drawn}
			<form method="POST" action="?/addPeople" use:enhance class="mb-5 space-y-3">
				<Textarea name="names" rows={4} placeholder={'Anna\nPetr\nTomáš'} />
				<Button type="submit" variant="secondary">Přidat</Button>
			</form>
		{/if}

		{#if data.people.length === 0}
			<p class="py-6 text-center text-sm text-muted-foreground">Zatím nikdo. Přidej první jména výše.</p>
		{:else}
			<ul class="divide-y divide-border">
				{#each data.people as person (person.id)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
						<span class="min-w-28 flex-1 font-semibold">{person.name}</span>
						{#if drawn}
							<div class="flex flex-wrap items-center gap-1.5">
								{#if person.pulledAt}
									<Badge tone="green">🎰 zatočeno {relative(person.pulledAt)}</Badge>
								{:else if person.firstOpenedAt}
									<Badge tone="gold">👀 otevřeno {relative(person.firstOpenedAt)}</Badge>
								{:else}
									<Badge>čeká</Badge>
								{/if}
								{#if person.replays}<Badge>↻ {person.replays}×</Badge>{/if}
							</div>
							{#if person.link}
								<div class="flex gap-1.5">
									<Button size="sm" variant="outline" onclick={() => copy(person.link!, `l-${person.id}`)}>
										{copied === `l-${person.id}` ? 'Zkopírováno ✓' : 'Odkaz'}
									</Button>
									<Button
										size="sm"
										variant="outline"
										onclick={() => copy(messageFor(person.name, person.link!), `m-${person.id}`)}
									>
										{copied === `m-${person.id}` ? 'Zkopírováno ✓' : 'Zpráva'}
									</Button>
								</div>
							{/if}
						{:else}
							<form method="POST" action="?/removePerson" use:enhance>
								<input type="hidden" name="id" value={person.id} />
								<Button type="submit" size="sm" variant="ghost" aria-label="Odebrat {person.name}">✕</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</Card>

	<Card title="Výjimky" description="Dvojice, které se nesmí vylosovat navzájem (třeba páry).">
		{#if !drawn && data.people.length >= 2}
			<form method="POST" action="?/addExclusion" use:enhance class="mb-4 flex flex-wrap items-end gap-2">
				<select name="a" bind:value={exclusionA} class="h-10 min-w-36 flex-1 rounded-[var(--radius)] border border-input bg-wine-950/40 px-3 text-sm">
					<option value="" disabled>Vyber…</option>
					{#each data.people as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
				</select>
				<span class="pb-2 text-muted-foreground">⇄</span>
				<select name="b" bind:value={exclusionB} class="h-10 min-w-36 flex-1 rounded-[var(--radius)] border border-input bg-wine-950/40 px-3 text-sm">
					<option value="" disabled>Vyber…</option>
					{#each data.people.filter((p) => p.id !== exclusionA) as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
				</select>
				<Button type="submit" variant="secondary" disabled={!exclusionA || !exclusionB}>Přidat</Button>
			</form>
		{/if}
		{#if data.exclusions.length === 0}
			<p class="text-sm text-muted-foreground">Žádné výjimky.</p>
		{:else}
			<ul class="flex flex-wrap gap-2">
				{#each data.exclusions as ex (ex.id)}
					<li class="flex items-center gap-1 rounded-full border border-border bg-wine-950/40 py-1 pr-1 pl-3 text-sm">
						{nameOf.get(ex.a)} ⇄ {nameOf.get(ex.b)}
						{#if !drawn}
							<form method="POST" action="?/removeExclusion" use:enhance>
								<input type="hidden" name="id" value={ex.id} />
								<button class="grid size-6 place-items-center rounded-full hover:bg-wine-700" aria-label="Odebrat">✕</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</Card>

	<Card title="Losování">
		{#if !drawn}
			<p class="mb-4 text-sm text-cream/75">
				Všichni utvoří jeden velký kruh: každý obdarovává dalšího v pořadí a poslední prvního. Losuje se
				jen jednou.
			</p>
			<form
				method="POST"
				action="?/draw"
				use:enhance
				onsubmit={confirmSubmit('Opravdu losovat? Potom už nepůjde měnit účastníky ani výjimky.')}
			>
				<Button type="submit" size="lg" disabled={data.people.length < 3}>🎲 Losovat</Button>
				{#if data.people.length < 3}<span class="ml-3 text-sm text-muted-foreground">Potřeba aspoň 3 lidé.</span>{/if}
			</form>
		{:else}
			<p class="text-sm text-cream/75">Vylosováno {formatInstant(data.event.drawnAt)}.</p>
			<details class="mt-4 rounded-xl border border-destructive/30 p-4">
				<summary class="cursor-pointer text-sm text-destructive">Zrušit losování…</summary>
				<p class="mt-3 text-sm text-cream/75">
					Všechny odeslané odkazy přestanou fungovat a sledování se smaže. Pro potvrzení napiš <b>znovu</b>.
				</p>
				<form method="POST" action="?/reset" use:enhance class="mt-3 flex gap-2">
					<Input name="confirm" placeholder="znovu" class="max-w-40" />
					<Button type="submit" variant="destructive">Zrušit losování</Button>
				</form>
			</details>
		{/if}
	</Card>
</main>
