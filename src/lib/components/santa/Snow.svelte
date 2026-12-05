<script lang="ts">
	import { onMount } from 'svelte';

	let { count = 70 }: { count?: number } = $props();
	let canvas: HTMLCanvasElement | undefined = $state();

	onMount(() => {
		if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const ctx = canvas.getContext('2d')!;
		const flakes = Array.from({ length: count }, () => ({
			x: Math.random(),
			y: Math.random(),
			r: 0.6 + Math.random() * 2.2,
			s: 0.15 + Math.random() * 0.45,
			d: Math.random() * Math.PI * 2
		}));
		let raf = 0;
		const frame = (t: number) => {
			const dpr = devicePixelRatio || 1;
			const { innerWidth: w, innerHeight: h } = window;
			if (canvas!.width !== w * dpr) {
				canvas!.width = w * dpr;
				canvas!.height = h * dpr;
			}
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, w, h);
			for (const f of flakes) {
				f.y += (f.s * f.r) / h;
				f.x += Math.sin(t / 2000 + f.d) * 0.0002;
				if (f.y > 1.02) {
					f.y = -0.02;
					f.x = Math.random();
				}
				ctx.beginPath();
				ctx.fillStyle = `rgba(255, 248, 235, ${0.25 + f.r / 5})`;
				ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
				ctx.fill();
			}
			raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);
		return () => cancelAnimationFrame(raf);
	});
</script>

<canvas bind:this={canvas} class="pointer-events-none fixed inset-0 -z-0 h-full w-full" aria-hidden="true"
></canvas>
