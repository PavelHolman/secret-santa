<script lang="ts">
	import Snow from '#lib/components/santa/Snow.svelte';
</script>

<svelte:head><title>Secret Santa</title></svelte:head>

<Snow />
<main class="relative z-10 grid min-h-dvh place-items-center p-6 text-center">
	<div class="max-w-md">
		<div class="text-7xl drop-shadow-[0_10px_30px_#000]">🎁</div>
		<h1 class="mt-6 font-display text-5xl font-semibold text-gold-gradient">Secret Santa</h1>
		<p class="mt-4 text-balance text-cream/75">
			Svůj osobní odkaz dostaneš od organizátora do zpráv. Otevři ho a zatoč si.
		</p>
	</div>
</main>
