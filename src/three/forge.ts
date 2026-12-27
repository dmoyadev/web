import type { RecipeName, Recipes } from './recipes';

/**
 * The 3D models are not downloaded: they are formulas, and this turns them into triangles on your device.
 * In a worker, so the page never stops while it sculpts.
 */
let worker: Worker | null | undefined;
let count = 0;
const waiting = new Map<number, { resolve: (v: unknown) => void; name: RecipeName; quality: number }>();

async function here(name: RecipeName, quality: number) {
	const { recipes } = await import('./recipes');
	return recipes[name](quality);
}

function giveUp() {
	worker?.terminate();
	worker = null;
	for (const [id, job] of waiting) {
		waiting.delete(id);
		void here(job.name, job.quality * 0.8).then(job.resolve);
	}
}

export function forge<N extends RecipeName>(name: N, quality = 1): Promise<ReturnType<Recipes[N]>> {
	if (worker === undefined) {
		try {
			worker = new Worker(new URL('./forge.worker.ts', import.meta.url), { type: 'module' });
			worker.onmessage = ({ data }: MessageEvent<{ id: number; result: unknown }>) => {
				waiting.get(data.id)?.resolve(data.result);
				waiting.delete(data.id);
			};
			worker.onerror = giveUp;
			worker.onmessageerror = giveUp;
		} catch {
			worker = null;
		}
	}
	return new Promise((resolve) => {
		if (!worker) {
			void here(name, quality * 0.8).then(v => resolve(v as ReturnType<Recipes[N]>));
			return;
		}
		const id = ++count;
		waiting.set(id, { resolve: resolve as (v: unknown) => void, name, quality });
		worker.postMessage({ id, name, quality });
	});
}
