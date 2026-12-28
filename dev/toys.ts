import type { ToyName } from '../src/data/projects';
import { model } from '../src/lib/models';
import { Toy } from '../src/stage/toy';
import { workshop } from '../src/stage/workshop';
import type { Parts } from '../src/three/models/toys';

/* The toys as they are on their cards: ?names=mail&bg=%23fffbd1&at=0,0.3,1&w=420&h=420. `at` is how long ago somebody touched them. */
const q = new URLSearchParams(location.search);
const list = (name: string, or: string) => (q.get(name) ?? or).split(',');
const [w, h] = [Number(q.get('w') ?? 420), Number(q.get('h') ?? 420)];
const stand = await model('stand') as Parts;
for (const name of list('names', 'mail,lynx') as ToyName[]) {
	const parts = await model(name) as Parts;
	for (const at of list('at', '-1,0.25,1').map(Number)) {
		const button = document.createElement('button');
		button.style.cssText = `width:${w}px;height:${h}px;background:${q.get('bg') ?? '#fffbd1'}`;
		const canvas = document.createElement('canvas');
		button.append(canvas);
		document.body.append(button);
		const toy = new Toy({ canvas, button, name, parts, stand, coil: q.get('coil') ?? '#ff5ed6', notify: on => on && q.has('lit') && (button.style.background = q.get('lit')!) });
		const room = workshop()!;
		room.add(toy);
		let time = 0;
		const run = (seconds: number) => {
			for (let i = 0; i < seconds * 60; i++) {
				toy.update(1 / 60, time += 1 / 60);
			}
		};
		run(2);
		if (at >= 0) {
			toy.poke();
			run(at);
		}
		room.paint(toy);
	}
}
document.title = 'ready';
