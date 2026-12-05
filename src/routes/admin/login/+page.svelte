<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '#lib/components/ui/button.svelte';
	import Input from '#lib/components/ui/input.svelte';
	import Label from '#lib/components/ui/label.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Přihlášení · Secret Santa</title></svelte:head>

<main class="grid min-h-dvh place-items-center p-6">
	<form
		method="POST"
		action="?/login"
		use:enhance
		class="w-full max-w-sm space-y-5 rounded-3xl border border-border bg-card p-8 shadow-2xl"
	>
		<div class="text-center">
			<div class="text-5xl">🎅</div>
			<h1 class="mt-3 font-display text-3xl font-semibold text-gold-gradient">Správa losování</h1>
		</div>
		<div class="space-y-2">
			<Label for="password">Heslo</Label>
			<Input id="password" name="password" type="password" autocomplete="current-password" required />
			{#if form?.wrong}<p class="text-sm text-destructive">Špatné heslo.</p>{/if}
		</div>
		<Button type="submit" size="lg" class="w-full">Přihlásit</Button>
	</form>
</main>
