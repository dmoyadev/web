import * as THREE from 'three';
import { sight } from '../lib/loading/sight';
import { onFrame } from '../motion/frame';
import { studio } from '../three/studio';

/**
 * One WebGL renderer for all the small 3D pictures. Each one is a 2D canvas that gets a copy of its
 * render, only while it's on screen.
 */
export interface View {
	canvas: HTMLCanvasElement;
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	/** Return false when there's nothing new to paint. */
	update: (dt: number, time: number) => boolean | void;
	/** 2D drawing behind the 3D. */
	under?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
	resized?: (width: number, height: number) => void;
	/** For more than one pass. The viewport is already set. */
	paint?: (renderer: THREE.WebGLRenderer, width: number, height: number) => void;
	/** Wireframe. */
	bare?: boolean;
	/** Maximum number of pixels. */
	limit?: number;
}

interface Slot {
	view: View;
	ctx: CanvasRenderingContext2D;
	visible: boolean;
	width: number;
	height: number;
	fresh: boolean;
}

/** Frames to measure before deciding anything. */
const SAMPLE = 40;

class Workshop {
	readonly renderer: THREE.WebGLRenderer;
	readonly environment: THREE.Texture;
	private readonly slots = new Set<Slot>();
	private readonly sight: IntersectionObserver;
	private readonly size: ResizeObserver;
	private stop: (() => void) | null = null;
	private width = 0;
	private height = 0;
	private lynx = false;
	private time = 0;
	private only: ((view: View) => boolean) | null = null;
	/** Resolution factor. It only goes down if the device can't keep up. */
	private quality = 1;
	private readonly pace = {
		last: 0,
		sum: 0,
		count: 0,
		before: 0,
		settled: false,
	};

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
		return [...this.slots].find((slot) => slot.ctx.canvas === canvas);
	}

	private fit(slot: Slot) {
		const { canvas, camera, limit = Infinity } = slot.view;
		if (!canvas.clientWidth || !canvas.clientHeight) {
			return;
		}
		const ratio =
			Math.min(
				devicePixelRatio || 1,
				2,
				Math.sqrt(limit / (canvas.clientWidth * canvas.clientHeight)),
			) * this.quality;
		const width = Math.round(canvas.clientWidth * ratio);
		const height = Math.round(canvas.clientHeight * ratio);
		if (width === slot.width && height === slot.height) {
			return;
		}
		slot.width = canvas.width = width;
		slot.height = canvas.height = height;
		slot.fresh = true;
		camera.aspect = width / height;
		slot.view.resized?.(canvas.clientWidth, canvas.clientHeight);
		camera.updateProjectionMatrix();
		if (width > this.width || height > this.height) {
			this.width = Math.max(this.width, width);
			this.height = Math.max(this.height, height);
			this.renderer.setSize(this.width, this.height, false);
		}
	}

	/** Paints only these while something covers the page. */
	focus(only: ((view: View) => boolean) | null) {
		this.only = only;
	}

	/** Paints one frame right now, so it isn't blank when it appears. */
	paint(view: View) {
		const slot = [...this.slots].find((candidate) => candidate.view === view);
		if (slot) {
			this.fit(slot);
			view.update(0, this.time);
			this.draw(slot);
		}
	}

	/** Compiles the shaders ahead of time. */
	async warm(scene: THREE.Scene, camera: THREE.Camera) {
		scene.environment = this.environment;
		if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
			await this.renderer.compileAsync(scene, camera);
		} else {
			this.renderer.compile(scene, camera);
		}
	}

	trim() {
		const slots = [...this.slots];
		const width = Math.max(1, ...slots.map((slot) => slot.width));
		const height = Math.max(1, ...slots.map((slot) => slot.height));
		if (width < this.width || height < this.height) {
			this.width = width;
			this.height = height;
			this.renderer.setSize(width, height, false);
		}
	}

	/** Still picture of a scene. */
	shoot(scene: THREE.Scene, camera: THREE.PerspectiveCamera, width: number, height: number) {
		scene.environment = this.environment;
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		return this.expose(width, height, () => this.renderer.render(scene, camera));
	}

	/** Same for views with their own `paint`, at any size. */
	print(view: Required<Pick<View, 'paint'>>, width: number, height: number) {
		return this.expose(width, height, () => view.paint(this.renderer, width, height));
	}

	private expose(width: number, height: number, paint: () => void) {
		if (width > this.width || height > this.height) {
			this.width = Math.max(this.width, width);
			this.height = Math.max(this.height, height);
			this.renderer.setSize(this.width, this.height, false);
		}
		this.renderer.setViewport(0, 0, width, height);
		this.renderer.setScissor(0, 0, width, height);
		this.renderer.setScissorTest(true);
		paint();
		const picture = document.createElement('canvas');
		picture.width = width;
		picture.height = height;
		picture
			.getContext('2d')!
			.drawImage(
				this.renderer.domElement,
				0,
				this.height - height,
				width,
				height,
				0,
				0,
				width,
				height,
			);
		return picture;
	}

	add(view: View) {
		view.scene.environment = this.environment;
		const slot: Slot = {
			view,
			ctx: view.canvas.getContext('2d')!,
			visible: false,
			width: 0,
			height: 0,
			fresh: true,
		};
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
		const needed = [...this.slots].some((slot) => slot.visible);
		if (needed && !this.stop) {
			this.stop = onFrame((dt, time) => this.frame(dt, time));
		} else if (!needed && this.stop) {
			this.stop();
			this.stop = null;
		}
	}

	/**
	 * Lowers the resolution when it's slow. If that doesn't help, something else is slow, so it goes
	 * back up.
	 */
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
		const {
			view,
			ctx,
			width,
			height,
		} = slot;
		slot.fresh = false;
		this.renderer.setViewport(0, 0, width, height);
		this.renderer.setScissor(0, 0, width, height);
		this.renderer.setScissorTest(true);
		if (view.paint) {
			view.paint(this.renderer, width, height);
		} else {
			this.renderer.render(view.scene, view.camera);
		}
		ctx.clearRect(0, 0, width, height);
		view.under?.(ctx, width, height);
		ctx.drawImage(
			this.renderer.domElement,
			0,
			this.height - height,
			width,
			height,
			0,
			0,
			width,
			height,
		);
	}
}

export function wire(scene: THREE.Object3D, on: boolean) {
	scene.traverse((object) => {
		if (object instanceof THREE.Mesh && !object.userData.solid) {
			(object.material as THREE.MeshPhysicalMaterial).wireframe = on;
		}
	});
}

let shared: Workshop | null | undefined;

/** Null without WebGL. */
export function workshop() {
	if (shared === undefined) {
		try {
			shared = new Workshop();
			if (document.documentElement.classList.contains('lynx')) {
				shared.setLynx(true);
			}
			addEventListener('lynx', (event) => shared?.setLynx((event as CustomEvent<boolean>).detail));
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
