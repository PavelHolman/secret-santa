/** Tiny Web Audio sound effects; no audio files needed. */
let ctx: AudioContext | undefined;

const audio = () => (ctx ??= new AudioContext());

export function unlockAudio() {
	void audio().resume();
}

export function tick(pitch = 1) {
	const c = audio();
	const osc = c.createOscillator();
	const gain = c.createGain();
	osc.type = 'triangle';
	osc.frequency.value = 900 * pitch + Math.random() * 120;
	gain.gain.setValueAtTime(0.05, c.currentTime);
	gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.04);
	osc.connect(gain).connect(c.destination);
	osc.start();
	osc.stop(c.currentTime + 0.05);
}

export function lever() {
	const c = audio();
	const osc = c.createOscillator();
	const gain = c.createGain();
	osc.type = 'sawtooth';
	osc.frequency.setValueAtTime(180, c.currentTime);
	osc.frequency.exponentialRampToValueAtTime(60, c.currentTime + 0.18);
	gain.gain.setValueAtTime(0.06, c.currentTime);
	gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.2);
	osc.connect(gain).connect(c.destination);
	osc.start();
	osc.stop(c.currentTime + 0.22);
}

export function chime() {
	const c = audio();
	[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
		const osc = c.createOscillator();
		const gain = c.createGain();
		const t = c.currentTime + i * 0.09;
		osc.type = 'sine';
		osc.frequency.value = freq;
		gain.gain.setValueAtTime(0, t);
		gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
		osc.connect(gain).connect(c.destination);
		osc.start(t);
		osc.stop(t + 1);
	});
}
