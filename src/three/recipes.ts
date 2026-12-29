import type { MeshData } from './mesher';
import { buildCartridge } from './models/cartridge';
import { buildCat, buildCurl } from './models/cat';
import { buildHead } from './models/head';
import { balloon, camp, cap, lis, scarf } from './models/props';
import { bricks, calendar, coins, flats, lynx, mail, mic, nobody, stand, tent, tram } from './models/toys';

/** Everything that can be sculpted. It runs in a worker, or in the page itself if there are no workers. */
export const recipes = {
	head: (quality: number) => buildHead(quality),
	/** The same head with fewer triangles, for when it is small or drawn as a wire frame. */
	headLight: () => buildHead(0.46),
	orange: (quality: number) => buildCat(quality, 'orange'),
	calico: (quality: number) => buildCat(quality, 'calico'),
	curl: (quality: number) => buildCurl(quality),
	lynx,
	mail,
	calendar,
	flats,
	nobody,
	tram,
	mic,
	coins,
	bricks,
	tent,
	stand,
	scarf,
	lis,
	cap,
	balloon,
	camp,
	cartridge: (quality: number) => buildCartridge(quality),
} satisfies Record<string, (quality: number) => unknown>;

export type Recipes = typeof recipes;
export type RecipeName = keyof Recipes;
export type { MeshData };
