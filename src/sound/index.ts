/** Everything is synthesised with Web Audio, no files. */
const KEY = 'dmoyadev:sound';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let on = true;
const listeners = new Set<(on: boolean) => void>();

export function initSound() {
	try {
		on = localStorage.getItem(KEY) !== 'off';
	} catch {
		/* private mode, it just won't be remembered */
	}
	return on;
}

export const isSoundOn = () => on;

export function onSound(run: (on: boolean) => void) {
	listeners.add(run);
	return () => listeners.delete(run);
}

export function setSound(next: boolean) {
	on = next;
	try {
		localStorage.setItem(KEY, on ? 'on' : 'off');
	} catch {
		/* same as above */
	}
	for (const run of listeners) {
		run(on);
	}
}

/** Browsers keep audio locked until the first touch, so every handler calls this. */
function studio() {
	if (!on || typeof AudioContext === 'undefined') {
		return null;
	}
	if (!context) {
		if (
			typeof navigator !== 'undefined' &&
			navigator.userActivation &&
			!navigator.userActivation.hasBeenActive
		) {
			return null;
		}
		context = new AudioContext({ latencyHint: 'interactive' });
		master = context.createGain();
		master.gain.value = 0.42;
		const soften = context.createBiquadFilter();
		soften.type = 'lowpass';
		soften.frequency.value = 5200;
		const limit = context.createDynamicsCompressor();
		limit.threshold.value = -18;
		limit.ratio.value = 8;
		master.connect(soften).connect(limit).connect(context.destination);
	}
	if (context.state === 'closed') {
		return null;
	}
	/* Suspended, or interrupted by a phone call */
	if (context.state !== 'running') {
		void context.resume();
	}
	return {
		ac: context,
		out: master!,
		now: context.currentTime + 0.004,
	};
}

function tone(
	type: OscillatorType,
	from: number,
	to: number,
	length: number,
	volume: number,
	delay = 0,
	attack = 0.004,
) {
	const audio = studio();
	if (!audio) {
		return null;
	}
	const at = audio.now + delay;
	const osc = audio.ac.createOscillator();
	const gain = audio.ac.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(from, at);
	if (to !== from) {
		osc.frequency.exponentialRampToValueAtTime(to, at + length);
	}
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + attack);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	osc.connect(gain).connect(audio.out);
	osc.start(at);
	osc.stop(at + length + 0.03);
	return {
		osc,
		gain,
		at,
		ac: audio.ac,
	};
}

function hiss(
	length: number,
	volume: number,
	from: number,
	to: number,
	resonance = 0.8,
	delay = 0,
) {
	const audio = studio();
	if (!audio) {
		return;
	}
	if (!noise) {
		noise = audio.ac.createBuffer(1, audio.ac.sampleRate, audio.ac.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) {
			data[i] = Math.random() * 2 - 1;
		}
	}
	const at = audio.now + delay;
	const source = audio.ac.createBufferSource();
	source.buffer = noise;
	source.loop = true;
	const filter = audio.ac.createBiquadFilter();
	filter.type = 'bandpass';
	filter.Q.value = resonance;
	filter.frequency.setValueAtTime(from, at);
	filter.frequency.exponentialRampToValueAtTime(to, at + length);
	const gain = audio.ac.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + length * 0.25);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	source.connect(filter).connect(gain).connect(audio.out);
	source.start(at, Math.random() * 0.5);
	source.stop(at + length + 0.02);
}

/** Pentatonic, so whatever you touch sounds in tune. */
const SCALE = [0, 2, 4, 7, 9];
export const note = (step: number, base = 261.6) => {
	const octave = Math.floor(step / SCALE.length);
	return base * 2 ** (octave + SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length]! / 12);
};

export const sound = {
	press: () => {
		tone('sine', 210, 150, 0.07, 0.5);
		hiss(0.02, 0.12, 1800, 900);
	},
	release: () => {
		tone('sine', 300, 520, 0.08, 0.38);
	},
	hover: (step = 5) => {
		tone('sine', note(step, 523.2), note(step, 523.2), 0.09, 0.07);
	},
	tick: (step = 0) => {
		tone('triangle', 900 + step * 40, 700 + step * 30, 0.022, 0.12);
	},
	/** Somewhere between a kalimba and a biro. */
	pluck: (step: number, volume = 0.42, delay = 0) => {
		const pitch = note(step);
		tone('sine', pitch, pitch, 0.55, volume, delay);
		tone('sine', pitch * 2.76, pitch * 2.74, 0.16, volume * 0.28, delay);
		tone('triangle', pitch * 2, pitch * 2, 0.22, volume * 0.14, delay);
	},
	boing: (stretch = 0.5, base = 150) => {
		const audio = studio();
		if (!audio) {
			return;
		}
		const power = Math.max(0.15, Math.min(1, stretch));
		const length = 0.35 + power * 0.65;
		const pitch = base * (1.5 - power * 0.45);
		const osc = audio.ac.createOscillator();
		const over = audio.ac.createOscillator();
		const wobble = audio.ac.createOscillator();
		const depth = audio.ac.createGain();
		const gain = audio.ac.createGain();
		const quiet = audio.ac.createGain();
		osc.type = 'triangle';
		over.type = 'sine';
		wobble.type = 'sine';
		osc.frequency.setValueAtTime(pitch * 1.25, audio.now);
		osc.frequency.exponentialRampToValueAtTime(pitch, audio.now + length);
		over.frequency.setValueAtTime(pitch * 3.1, audio.now);
		over.frequency.exponentialRampToValueAtTime(pitch * 2.6, audio.now + length);
		wobble.frequency.setValueAtTime(11 + power * 9, audio.now);
		wobble.frequency.linearRampToValueAtTime(24, audio.now + length);
		depth.gain.setValueAtTime(pitch * 0.42 * power, audio.now);
		depth.gain.exponentialRampToValueAtTime(1, audio.now + length);
		quiet.gain.value = 0.12;
		gain.gain.setValueAtTime(0.0001, audio.now);
		gain.gain.exponentialRampToValueAtTime(0.32 + power * 0.22, audio.now + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.0001, audio.now + length);
		wobble.connect(depth);
		depth.connect(osc.frequency);
		depth.connect(over.frequency);
		osc.connect(gain);
		over.connect(quiet).connect(gain);
		gain.connect(audio.out);
		for (const oscillator of [osc, over, wobble]) {
			oscillator.start(audio.now);
			oscillator.stop(audio.now + length + 0.05);
		}
	},
	pop: (step = 2) => {
		tone('sine', note(step, 330), note(step, 330) * 1.9, 0.09, 0.32);
	},
	mumble: (syllables = 4) => {
		for (let i = 0; i < Math.min(9, syllables); i++) {
			const pitch = 190 + Math.random() * 130;
			tone('triangle', pitch, pitch * (0.8 + Math.random() * 0.5), 0.07, 0.16, i * 0.085, 0.012);
		}
	},
	meow: () => {
		const audio = studio();
		if (!audio) {
			return;
		}
		const osc = audio.ac.createOscillator();
		const mouth = audio.ac.createBiquadFilter();
		const gain = audio.ac.createGain();
		const pitch = 560 + Math.random() * 90;
		osc.type = 'sawtooth';
		osc.frequency.setValueAtTime(pitch, audio.now);
		osc.frequency.linearRampToValueAtTime(pitch * 1.32, audio.now + 0.12);
		osc.frequency.exponentialRampToValueAtTime(pitch * 0.72, audio.now + 0.42);
		mouth.type = 'bandpass';
		mouth.Q.value = 3.2;
		mouth.frequency.setValueAtTime(700, audio.now);
		mouth.frequency.linearRampToValueAtTime(1900, audio.now + 0.14);
		mouth.frequency.linearRampToValueAtTime(620, audio.now + 0.42);
		gain.gain.setValueAtTime(0.0001, audio.now);
		gain.gain.exponentialRampToValueAtTime(0.42, audio.now + 0.06);
		gain.gain.exponentialRampToValueAtTime(0.0001, audio.now + 0.45);
		osc.connect(mouth).connect(gain).connect(audio.out);
		osc.start(audio.now);
		osc.stop(audio.now + 0.5);
	},
	purr: () => {
		for (let i = 0; i < 26; i++) {
			hiss(0.045, 0.13 * Math.sin((i / 26) * Math.PI) + 0.02, 130, 95, 0.9, i * 0.048);
		}
	},
	blow: () => hiss(0.55, 0.36, 700, 1900, 0.6),
	whoosh: () => hiss(1.1, 0.45, 260, 2400, 0.7),
	click: () => {
		hiss(0.018, 0.4, 3200, 1500, 1.2);
		tone('square', 180, 120, 0.03, 0.1);
	},
	fault: () => [0, 0.16, 0.32].forEach((delay) => tone('square', 98, 92, 0.09, 0.05, delay)),
	bell: () => {
		for (const [pitch, volume] of [
			[1318, 0.12],
			[2637, 0.045],
			[3951, 0.02],
		] as const) {
			tone('sine', pitch, pitch, 0.9, volume);
			tone('sine', pitch, pitch, 0.9, volume * 0.9, 0.19);
		}
	},
	beep: () => tone('square', 1760, 1760, 0.09, 0.09),
	page: () => {
		hiss(0.16, 0.2, 1400, 3600, 0.9);
		hiss(0.09, 0.16, 3000, 1300, 1.1, 0.24);
	},
	card: (delay = 0) => {
		hiss(0.05, 0.2, 2600, 1500, 1.1, delay);
		tone('sine', 240, 170, 0.05, 0.14, delay);
	},
	rip: (amount = 1) => {
		for (let i = 0; i < Math.round(3 + amount * 9); i++) {
			hiss(
				0.028,
				0.13 + Math.random() * 0.12,
				2400 + Math.random() * 1800,
				1700,
				1.4,
				i * 0.032 + Math.random() * 0.012,
			);
		}
	},
	spark: (far = 0) => {
		const pitch = note(6 + Math.round(far * 9), 523.2);
		tone('sine', pitch, pitch, 0.24, 0.045);
	},
	charge: (length = 0.6) => {
		hiss(length * 1.05, 0.34, 240, 3600, 0.8);
		tone('sine', 130, 540, length, 0.16, 0, length * 0.8);
		tone('triangle', 262, 1080, length, 0.05, 0, length * 0.8);
	},
	burst: () => {
		tone('sine', 150, 42, 0.42, 0.62);
		hiss(0.6, 0.42, 3800, 420, 0.6);
		[0, 2, 4, 5, 7, 9].forEach((step, i) => {
			const pitch = note(step, 523.2);
			tone('triangle', pitch, pitch, 0.7, 0.075, 0.03 + i * 0.04);
			tone('sine', pitch * 2, pitch * 2, 0.9, 0.035, 0.06 + i * 0.04);
		});
	},
	swish: () => hiss(0.17, 0.26, 900, 3200, 0.8),
	shine: () =>
		[4, 6, 7, 9, 11].forEach((step, i) => {
			const pitch = note(step, 523.2);
			tone('sine', pitch, pitch, 0.5, 0.07, i * 0.055);
		}),
	crackle: () => {
		for (let i = 0; i < 7; i++) {
			hiss(
				0.02 + Math.random() * 0.03,
				0.12 + Math.random() * 0.2,
				900 + Math.random() * 2200,
				600,
				1.6,
				Math.random() * 0.7,
			);
		}
		hiss(0.9, 0.16, 300, 900, 0.5);
	},
	slinky: (step = 0) => {
		for (let i = 0; i < 4; i++) {
			tone('triangle', 1500 - step * 90 - i * 60, 900 - step * 50, 0.03, 0.045, i * 0.022);
		}
		tone('sine', note(9 - step), note(9 - step), 0.22, 0.12, 0.07);
	},
	thud: () => {
		tone('sine', 120, 55, 0.16, 0.6);
		hiss(0.05, 0.16, 500, 200);
	},
	tada: () =>
		[0, 2, 4, 5].forEach((step, i) => {
			const pitch = note(step, 392);
			tone('triangle', pitch, pitch, 0.3, 0.13, i * 0.075);
		}),
	lynx: (into: boolean) => {
		tone('sine', into ? 320 : 880, into ? 880 : 320, 0.22, 0.2);
		tone('triangle', into ? 640 : 1760, into ? 1760 : 640, 0.22, 0.05);
	},
};
