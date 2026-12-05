<script lang="ts">
	/** Full-screen confetti canvas. Call burst() to fire. */
	let canvas: HTMLCanvasElement | undefined = $state();

	interface Particle {
		x: number;
		y: number;
		vx: number;
		vy: number;
		r: number;
		vr: number;
		w: number;
		h: number;
		color: string;
		shape: 'rect' | 'circle' | 'star';
		life: number;
	}

	const COLORS = ['#f0cf7a', '#e8b54a', '#fff3cf', '#c0283a', '#e2574c', '#2f7a5a', '#fbf3e4'];
	let particles: Particle[] = [];
	let raf = 0;

	export function burst(originX = 0.5, originY = 0.45, count = 180) {
		if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const { innerWidth: w, innerHeight: h } = window;
		for (let i = 0; i < count; i++) {
			const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
			const speed = 6 + Math.random() * 11;
			particles.push({
				x: originX * w,
				y: originY * h,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				r: Math.random() * Math.PI,
				vr: (Math.random() - 0.5) * 0.3,
				w: 6 + Math.random() * 6,
				h: 8 + Math.random() * 8,
				color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
				shape: Math.random() < 0.15 ? 'star' : Math.random() < 0.4 ? 'circle' : 'rect',
				life: 1
			});
		}
		if (!raf) raf = requestAnimationFrame(frame);
	}

	function star(ctx: CanvasRenderingContext2D, size: number) {
		ctx.beginPath();
		for (let i = 0; i < 10; i++) {
			const rad = i % 2 ? size * 0.45 : size;
			const a = (i * Math.PI) / 5;
			ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
		}
		ctx.closePath();
		ctx.fill();
	}

	function frame() {
		if (!canvas) return;
		const dpr = devicePixelRatio || 1;
		const { innerWidth: w, innerHeight: h } = window;
		if (canvas.width !== w * dpr) {
			canvas.width = w * dpr;
			canvas.height = h * dpr;
		}
		const ctx = canvas.getContext('2d')!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);
		for (const p of particles) {
			p.vy += 0.28;
			p.vx *= 0.985;
			p.vy *= 0.985;
			p.x += p.vx + Math.sin(p.y / 40) * 0.6;
			p.y += p.vy;
			p.r += p.vr;
			if (p.y > h * 0.6) p.life -= 0.012;
			ctx.save();
			ctx.globalAlpha = Math.max(p.life, 0);
			ctx.translate(p.x, p.y);
			ctx.rotate(p.r);
			ctx.fillStyle = p.color;
			if (p.shape === 'rect') {
				// Fake 3D flutter by squashing one axis.
				ctx.scale(1, Math.cos(p.r * 3));
				ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
			} else if (p.shape === 'circle') {
				ctx.beginPath();
				ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
				ctx.fill();
			} else star(ctx, p.w);
			ctx.restore();
		}
		particles = particles.filter((p) => p.life > 0 && p.y < h + 40);
		raf = particles.length ? requestAnimationFrame(frame) : 0;
		if (!raf) ctx.clearRect(0, 0, w, h);
	}
</script>

<canvas bind:this={canvas} class="pointer-events-none fixed inset-0 z-50 h-full w-full"></canvas>
