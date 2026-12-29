import * as THREE from 'three';
import { sight } from '../lib/sight';
import { studio } from '../three/studio';
import { onFrame } from '../motion/frame';

/**
 * A single WebGL renderer for every small 3D picture on the page. Each one is a plain 2D canvas that moves with its
 * card, and gets a copy of what the workshop renders for it, only while it is on screen.
 */
export interface View {
	canvas: HTMLCanvasElement;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	/** Return false when there is nothing new to paint. */
	update: (dt: number, time: number) => boolean | void;
	/** Drawn with the 2D context, behind the 3D. */
	under?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
	resized?: (w: number, h: number) => void;
	/** For those that need more than one pass. The part of the canvas it can use is already set. */
	paint?: (renderer: THREE.WebGLRenderer, w: number, h: number) => void;
	/** Whether it is only wire. */
	bare?: boolean;
	/** The most pixels it can take. */
	limit?: number;
}

interface Slot {
	view: View;
	ctx: CanvasRenderingContext2D;
	visible: boolean;
	w: number;
	h: number;
	fresh: boolean;
}

/** How many frames in a row it looks at before deciding anything. */
const SAMPLE = 40;

class Workshop {
	readonly renderer: THREE.WebGLRenderer;
	readonly environment: THREE.Texture;
	private readonly slots = new Set<Slot>();
	private readonly sight: IntersectionObserver;
	private readonly size: ResizeObserver;
	private stop: (() => void) | null = null;
	private W = 0;
	private H = 0;
	private lynx = false;
	private time = 0;
	private only: ((view: View) => boolean) | null = null;
	/** How sharp everything is. It only goes down if the machine cannot keep up. */
	private quality = 1;
	private readonly pace = { last: 0, sum: 0, count: 0, before: 0, settled: false };

	constructor() {
		this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.toneMapping = THREE.NeutralToneMapping;
		this.renderer.setClearColor(0, 0);
		this.renderer.setPixelRatio(1);
		this.environment = studio(this.renderer);
		this.sight = sight((entries) => {
			for (const entry of entries) {
				const slot = this.find(entry.target);
				if (slot) {
					slot.visible = entry.isIntersecting;
				}
			}
			this.wake();
		}, '60px');
		this.size = new ResizeObserver((entries) => {
			for (const entry of entries) {
				const slot = this.find(entry.target);
				if (slot) {
					this.fit(slot);
				}
			}
		});
	}

	/** Lynx eyes: everything becomes a wire frame. */
	setLynx(on: boolean) {
		this.lynx = on;
		for (const { view } of this.slots) {
			this.strip(view);
		}
	}

	private strip(view: View) {
		wire(view.scene, this.lynx);
		view.bare = this.lynx;
	}

	private find(canvas: Element) {
		return [...this.slots].find(s => s.ctx.canvas === canvas);
	}

	private fit(slot: Slot) {
		const { canvas, camera, limit = Infinity } = slot.view;
		if (!canvas.clientWidth || !canvas.clientHeight) {
			/* It is hidden, but it will come back */
			return;
		}
		const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(limit / (canvas.clientWidth * canvas.clientHeight))) * this.quality;
		const w = Math.round(canvas.clientWidth * ratio);
		const h = Math.round(canvas.clientHeight * ratio);
		if (w === slot.w && h === slot.h) {
			return;
		}
		slot.w = canvas.width = w;
		slot.h = canvas.height = h;
		slot.fresh = true;
		camera.aspect = w / h;
		slot.view.resized?.(canvas.clientWidth, canvas.clientHeight);
		camera.updateProjectionMatrix();
		if (w > this.W || h > this.H) {
			this.W = Math.max(this.W, w);
			this.H = Math.max(this.H, h);
			this.renderer.setSize(this.W, this.H, false);
		}
	}

	/** While something covers the page, only what is in front gets painted. */
	focus(only: ((view: View) => boolean) | null) {
		this.only = only;
	}

	/** One frame right now, so that nothing is blank when it appears. */
	paint(view: View) {
		const slot = [...this.slots].find(s => s.view === view);
		if (slot) {
			this.fit(slot);
			view.update(0, this.time);
			this.draw(slot);
		}
	}

	/** Gets everything in a scene ready, so that the first time it is seen nothing stops. */
	async warm(scene: THREE.Scene, camera: THREE.Camera) {
		scene.environment = this.environment;
		if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
			await this.renderer.compileAsync(scene, camera);
		} else {
			this.renderer.compile(scene, camera);
		}
	}

	/** Back to the size it needs. */
	trim() {
		const slots = [...this.slots];
		const w = Math.max(1, ...slots.map(s => s.w));
		const h = Math.max(1, ...slots.map(s => s.h));
		if (w < this.W || h < this.H) {
			this.W = w;
			this.H = h;
			this.renderer.setSize(w, h, false);
		}
	}

	/** A still picture of a scene, to print it somewhere else. */
	shoot(scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number) {
		scene.environment = this.environment;
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		return this.expose(w, h, () => this.renderer.render(scene, camera));
	}

	/** The same with something that knows how to paint itself, as big as it is asked to be. */
	print(view: Required<Pick<View, 'paint'>>, w: number, h: number) {
		return this.expose(w, h, () => view.paint(this.renderer, w, h));
	}

	private expose(w: number, h: number, paint: () => void) {
		if (w > this.W || h > this.H) {
			this.W = Math.max(this.W, w);
			this.H = Math.max(this.H, h);
			this.renderer.setSize(this.W, this.H, false);
		}
		this.renderer.setViewport(0, 0, w, h);
		this.renderer.setScissor(0, 0, w, h);
		this.renderer.setScissorTest(true);
		paint();
		const picture = document.createElement('canvas');
		picture.width = w;
		picture.height = h;
		picture.getContext('2d')!.drawImage(this.renderer.domElement, 0, this.H - h, w, h, 0, 0, w, h);
		return picture;
	}

	add(view: View) {
		view.scene.environment = this.environment;
		const slot: Slot = { view, ctx: view.canvas.getContext('2d')!, visible: false, w: 0, h: 0, fresh: true };
		const { canvas } = view;
		this.slots.add(slot);
		if (this.lynx || view.bare) {
			this.strip(view);
		}
		this.fit(slot);
		this.sight.observe(canvas);
		this.size.observe(canvas);
		return () => {
			this.slots.delete(slot);
			this.sight.unobserve(canvas);
			this.size.unobserve(canvas);
			this.wake();
		};
	}

	private wake() {
		const needed = [...this.slots].some(s => s.visible);
		if (needed && !this.stop) {
			this.stop = onFrame((dt, time) => this.frame(dt, time));
		} else if (!needed && this.stop) {
			this.stop();
			this.stop = null;
		}
	}

	/** Smooth comes before sharp. If less detail does not help, the slow one is something else and the detail comes back. */
	private keepUp() {
		const { pace } = this;
		const now = performance.now();
		const took = now - pace.last;
		pace.last = now;
		if (pace.settled || took > 600) {
			return;
		}
		pace.sum += took;
		if (++pace.count < SAMPLE) {
			return;
		}
		const mean = pace.sum / SAMPLE;
		const { before } = pace;
		pace.sum = pace.count = pace.before = 0;
		if (before && mean > before * 0.88) {
			this.quality /= 0.72;
			pace.settled = true;
		} else if (mean > 24) {
			this.quality *= 0.72;
			pace.before = mean;
			pace.settled = this.quality < 0.4;
		} else {
			return;
		}
		for (const slot of this.slots) {
			this.fit(slot);
		}
	}

	frame(dt: number, time: number, all = false) {
		this.time = time;
		this.keepUp();
		for (const slot of this.slots) {
			const { view, fresh } = slot;
			if (!all && (!slot.visible || (this.only && !this.only(view)))) {
				continue;
			}
			if (view.update(dt, time) !== false || fresh) {
				this.draw(slot);
			}
		}
	}

	private draw(slot: Slot) {
		const { view, ctx, w, h } = slot;
		slot.fresh = false;
		this.renderer.setViewport(0, 0, w, h);
		this.renderer.setScissor(0, 0, w, h);
		this.renderer.setScissorTest(true);
		if (view.paint) {
			view.paint(this.renderer, w, h);
		} else {
			this.renderer.render(view.scene, view.camera);
		}
		ctx.clearRect(0, 0, w, h);
		view.under?.(ctx, w, h);
		ctx.drawImage(this.renderer.domElement, 0, this.H - h, w, h, 0, 0, w, h);
	}
}

export function wire(scene: THREE.Object3D, on: boolean) {
	scene.traverse((o) => {
		if (o instanceof THREE.Mesh && !o.userData.solid) {
			(o.material as THREE.MeshPhysicalMaterial).wireframe = on;
		}
	});
}

let shared: Workshop | null | undefined;

/** Null when the browser cannot do WebGL. */
export function workshop() {
	if (shared === undefined) {
		try {
			shared = new Workshop();
			if (document.documentElement.classList.contains('lynx')) {
				shared.setLynx(true);
			}
			addEventListener('lynx', e => shared?.setLynx((e as CustomEvent<boolean>).detail));
		} catch {
			shared = null;
		}
	}
	return shared;
}

export function lamps(scene: THREE.Scene, rims = 1) {
	const key = new THREE.DirectionalLight('#fff4e8', 2);
	key.position.set(-3, 6, 7);
	const blue = new THREE.DirectionalLight('#5ebaff', 2 * rims);
	blue.position.set(7, 3, -5);
	const pink = new THREE.DirectionalLight('#ff5ed6', 1.8 * rims);
	pink.position.set(-7, 2, -5);
	scene.add(key, blue, pink);
	return { key, blue, pink };
}
