<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>Ups · Secret Santa</title></svelte:head>

<main class="grid min-h-dvh place-items-center p-6 text-center">
	<div class="max-w-sm">
		<div class="text-6xl">{page.status === 404 ? '🧭' : '🎄'}</div>
		<h1 class="mt-4 font-display text-3xl font-semibold text-gold-gradient">
			{page.status === 404 ? 'Tady nic není' : 'Ups'}
		</h1>
		<p class="mt-3 text-cream/75">{page.error?.message}</p>
	</div>
</main>
