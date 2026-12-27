import { type RecipeName, recipes } from './recipes';

/** Collects the buffers inside any nested result, to hand them over instead of copying them. */
function buffers(value: unknown, found = new Set<ArrayBuffer>()) {
	if (ArrayBuffer.isView(value)) {
		found.add(value.buffer as ArrayBuffer);
	} else if (value && typeof value === 'object') {
		for (const inner of Object.values(value)) {
			buffers(inner, found);
		}
	}
	return found;
}

self.onmessage = ({ data }: MessageEvent<{ id: number; name: RecipeName; quality: number }>) => {
	const result = recipes[data.name](data.quality);
	self.postMessage({ id: data.id, result }, { transfer: [...buffers(result)] });
};
