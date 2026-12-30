/** One requestAnimationFrame for everybody. It stops when nobody needs it. */
type Run = (dt: number, time: number) => void;
const runs = new Set<Run>();
let handle = 0;
let last = 0;
let time = 0;

function loop(now: number) {
	const dt = last
		? Math.min(0.05, (now - last) / 1000)
		: 1 / 60;
	last = now;
	time += dt;
	for (const run of runs) {
		run(dt, time);
	}
	handle = runs.size ? requestAnimationFrame(loop) : 0;
	if (!handle) {
		last = 0;
	}
}

export function onFrame(run: Run) {
	runs.add(run);
	if (!handle) {
		last = 0;
		handle = requestAnimationFrame(loop);
	}
	return () => {
		runs.delete(run);
	};
}
