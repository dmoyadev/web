import { forge } from '../../three/forge';
import type { RecipeName, Recipes } from '../../three/recipes';

/** Each model is built once. */
const kept = new Map<RecipeName, Promise<unknown>>();

export function model<N extends RecipeName>(name: N): Promise<ReturnType<Recipes[N]>> {
	let job = kept.get(name);
	if (!job) {
		job = forge(name, innerWidth < 700 ? 0.85 : 1);
		kept.set(name, job);
	}
	return job as Promise<ReturnType<Recipes[N]>>;
}
