/**
 * Every sound on the page, made on the spot: no audio files. They only play when somebody touches something,
 * and they are quiet on purpose.
 */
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
		/* private mode: it just will not be remembered */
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

/** Browsers keep audio locked until the first touch, so this is called from every handler. */
function studio() {
	if (!on || typeof AudioContext === 'undefined') {
		return null;
	}
	if (!context) {
		if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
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
	/* Suspended, or interrupted if a phone call came in */
	if (context.state !== 'running') {
		void context.resume();
	}
	return { ac: context, out: master!, now: context.currentTime + 0.004 };
}

function tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0, attack = 0.004) {
	const s = studio();
	if (!s) {
		return null;
	}
	const at = s.now + delay;
	const osc = s.ac.createOscillator();
	const gain = s.ac.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(from, at);
	if (to !== from) {
		osc.frequency.exponentialRampToValueAtTime(to, at + length);
	}
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + attack);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	osc.connect(gain).connect(s.out);
	osc.start(at);
	osc.stop(at + length + 0.03);
	return { osc, gain, at, ac: s.ac };
}

function hiss(length: number, volume: number, from: number, to: number, q = 0.8, delay = 0) {
	const s = studio();
	if (!s) {
		return;
	}
	if (!noise) {
		noise = s.ac.createBuffer(1, s.ac.sampleRate, s.ac.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) {
			data[i] = Math.random() * 2 - 1;
		}
	}
	const at = s.now + delay;
	const source = s.ac.createBufferSource();
	source.buffer = noise;
	source.loop = true;
	const filter = s.ac.createBiquadFilter();
	filter.type = 'bandpass';
	filter.Q.value = q;
	filter.frequency.setValueAtTime(from, at);
	filter.frequency.exponentialRampToValueAtTime(to, at + length);
	const gain = s.ac.createGain();
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + length * 0.25);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
	source.connect(filter).connect(gain).connect(s.out);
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
	/** A button going down, and coming back up. */
	press: () => {
		tone('sine', 210, 150, 0.07, 0.5);
		hiss(0.02, 0.12, 1800, 900);
	},
	release: () => {
		tone('sine', 300, 520, 0.08, 0.38);
	},
	/** Passing over something. Barely there. */
	hover: (step = 5) => {
		tone('sine', note(step, 523.2), note(step, 523.2), 0.09, 0.07);
	},
	tick: (step = 0) => {
		tone('triangle', 900 + step * 40, 700 + step * 30, 0.022, 0.12);
	},
	/** Spring notes, somewhere between a kalimba and a biro. */
	pluck: (step: number, volume = 0.42, delay = 0) => {
		const f = note(step);
		tone('sine', f, f, 0.55, volume, delay);
		tone('sine', f * 2.76, f * 2.74, 0.16, volume * 0.28, delay);
		tone('triangle', f * 2, f * 2, 0.22, volume * 0.14, delay);
	},
	/** The classic. The more it was stretched, the lower and longer it goes. */
	boing: (stretch = 0.5, base = 150) => {
		const s = studio();
		if (!s) {
			return;
		}
		const power = Math.max(0.15, Math.min(1, stretch));
		const length = 0.35 + power * 0.65;
		const f = base * (1.5 - power * 0.45);
		const osc = s.ac.createOscillator();
		const over = s.ac.createOscillator();
		const wobble = s.ac.createOscillator();
		const depth = s.ac.createGain();
		const gain = s.ac.createGain();
		const quiet = s.ac.createGain();
		osc.type = 'triangle';
		over.type = 'sine';
		wobble.type = 'sine';
		osc.frequency.setValueAtTime(f * 1.25, s.now);
		osc.frequency.exponentialRampToValueAtTime(f, s.now + length);
		over.frequency.setValueAtTime(f * 3.1, s.now);
		over.frequency.exponentialRampToValueAtTime(f * 2.6, s.now + length);
		wobble.frequency.setValueAtTime(11 + power * 9, s.now);
		wobble.frequency.linearRampToValueAtTime(24, s.now + length);
		depth.gain.setValueAtTime(f * 0.42 * power, s.now);
		depth.gain.exponentialRampToValueAtTime(1, s.now + length);
		quiet.gain.value = 0.12;
		gain.gain.setValueAtTime(0.0001, s.now);
		gain.gain.exponentialRampToValueAtTime(0.32 + power * 0.22, s.now + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.0001, s.now + length);
		wobble.connect(depth);
		depth.connect(osc.frequency);
		depth.connect(over.frequency);
		osc.connect(gain);
		over.connect(quiet).connect(gain);
		gain.connect(s.out);
		for (const o of [osc, over, wobble]) {
			o.start(s.now);
			o.stop(s.now + length + 0.05);
		}
	},
	pop: (step = 2) => {
		tone('sine', note(step, 330), note(step, 330) * 1.9, 0.09, 0.32);
	},
	/** Talking, the way toys talk. */
	mumble: (syllables = 4) => {
		for (let i = 0; i < Math.min(9, syllables); i++) {
			const f = 190 + Math.random() * 130;
			tone('triangle', f, f * (0.8 + Math.random() * 0.5), 0.07, 0.16, i * 0.085, 0.012);
		}
	},
	meow: () => {
		const s = studio();
		if (!s) {
			return;
		}
		const osc = s.ac.createOscillator();
		const mouth = s.ac.createBiquadFilter();
		const gain = s.ac.createGain();
		const f = 560 + Math.random() * 90;
		osc.type = 'sawtooth';
		osc.frequency.setValueAtTime(f, s.now);
		osc.frequency.linearRampToValueAtTime(f * 1.32, s.now + 0.12);
		osc.frequency.exponentialRampToValueAtTime(f * 0.72, s.now + 0.42);
		mouth.type = 'bandpass';
		mouth.Q.value = 3.2;
		mouth.frequency.setValueAtTime(700, s.now);
		mouth.frequency.linearRampToValueAtTime(1900, s.now + 0.14);
		mouth.frequency.linearRampToValueAtTime(620, s.now + 0.42);
		gain.gain.setValueAtTime(0.0001, s.now);
		gain.gain.exponentialRampToValueAtTime(0.42, s.now + 0.06);
		gain.gain.exponentialRampToValueAtTime(0.0001, s.now + 0.45);
		osc.connect(mouth).connect(gain).connect(s.out);
		osc.start(s.now);
		osc.stop(s.now + 0.5);
	},
	/** A cat that likes it. */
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
	/** Something that should have loaded, and has not. Low, so that it does not scare anybody. */
	fault: () => [0, 0.16, 0.32].forEach(d => tone('square', 98, 92, 0.09, 0.05, d)),
	bell: () => {
		for (const [f, v] of [[1318, 0.12], [2637, 0.045], [3951, 0.02]] as const) {
			tone('sine', f, f, 0.9, v);
			tone('sine', f, f, 0.9, v * 0.9, 0.19);
		}
	},
	beep: () => tone('square', 1760, 1760, 0.09, 0.09),
	/** Paper: a sheet that turns, a card on the table and a wrapper that tears. */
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
			hiss(0.028, 0.13 + Math.random() * 0.12, 2400 + Math.random() * 1800, 1700, 1.4, i * 0.032 + Math.random() * 0.012);
		}
	},
	/** The tip of the cut: a crumb of light, higher the further it gets. */
	spark: (far = 0) => {
		const f = note(6 + Math.round(far * 9), 523.2);
		tone('sine', f, f, 0.24, 0.045);
	},
	/** Something is about to come out, and it is coming closer. */
	charge: (length = 0.6) => {
		hiss(length * 1.05, 0.34, 240, 3600, 0.8);
		tone('sine', 130, 540, length, 0.16, 0, length * 0.8);
		tone('triangle', 262, 1080, length, 0.05, 0, length * 0.8);
	},
	/** And here it is. */
	burst: () => {
		tone('sine', 150, 42, 0.42, 0.62);
		hiss(0.6, 0.42, 3800, 420, 0.6);
		[0, 2, 4, 5, 7, 9].forEach((s, i) => {
			const f = note(s, 523.2);
			tone('triangle', f, f, 0.7, 0.075, 0.03 + i * 0.04);
			tone('sine', f * 2, f * 2, 0.9, 0.035, 0.06 + i * 0.04);
		});
	},
	/** A card that leaves. */
	swish: () => hiss(0.17, 0.26, 900, 3200, 0.8),
	/** Something shiny. */
	shine: () => [4, 6, 7, 9, 11].forEach((s, i) => {
		const f = note(s, 523.2);
		tone('sine', f, f, 0.5, 0.07, i * 0.055);
	}),
	/** A log that cracks. */
	crackle: () => {
		for (let i = 0; i < 7; i++) {
			hiss(0.02 + Math.random() * 0.03, 0.12 + Math.random() * 0.2, 900 + Math.random() * 2200, 600, 1.6, Math.random() * 0.7);
		}
		hiss(0.9, 0.16, 300, 900, 0.5);
	},
	/** A slinky going down one step. */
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
	tada: () => [0, 2, 4, 5].forEach((s, i) => {
		const f = note(s, 392);
		tone('triangle', f, f, 0.3, 0.13, i * 0.075);
	}),
	lynx: (into: boolean) => {
		tone('sine', into ? 320 : 880, into ? 880 : 320, 0.22, 0.2);
		tone('triangle', into ? 640 : 1760, into ? 1760 : 640, 0.22, 0.05);
	},
};
