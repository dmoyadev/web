import type { MeshData } from './mesher';
import { buildCartridge } from './models/cartridge';
import { buildCat } from './models/cat';
import { buildHead } from './models/head';
import { flats, lynx, mail, nobody, shop, stand, tram } from './models/toys';

/** Everything that can be sculpted. It runs in a worker, or in the page itself if there are no workers. */
export const recipes = {
	head: (quality: number) => buildHead(quality),
	/** The same head with fewer triangles, for when it is small or drawn as a wire frame. */
	headLight: () => buildHead(0.46),
	cat: (quality: number) => buildCat(quality),
	lynx,
	mail,
	flats,
	nobody,
	tram,
	shop,
	stand,
	cartridge: (quality: number) => buildCartridge(quality),
} satisfies Record<string, (quality: number) => unknown>;

export type Recipes = typeof recipes;
export type RecipeName = keyof Recipes;
export type { MeshData };
