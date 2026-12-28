import * as THREE from 'three';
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
}

interface Slot {
	view: View;
	ctx: CanvasRenderingContext2D;
	visible: boolean;
	w: number;
	h: number;
	fresh: boolean;
}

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

	constructor() {
		this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
		this.renderer.toneMapping = THREE.NeutralToneMapping;
		this.renderer.setClearColor(0, 0);
		this.renderer.setPixelRatio(1);
		this.environment = studio(this.renderer);
		this.sight = new IntersectionObserver((entries) => {
			for (const entry of entries) {
				const slot = this.find(entry.target);
				if (slot) {
					slot.visible = entry.isIntersecting;
				}
			}
			this.wake();
		}, { rootMargin: '60px' });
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
			wire(view.scene, on);
		}
	}

	private find(canvas: Element) {
		return [...this.slots].find(s => s.view.canvas === canvas);
	}

	private fit(slot: Slot) {
		const { canvas, camera } = slot.view;
		const ratio = Math.min(devicePixelRatio || 1, 2);
		const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
		const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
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

	/** A still picture of a scene, to print it somewhere else. */
	shoot(scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number) {
		if (w > this.W || h > this.H) {
			this.W = Math.max(this.W, w);
			this.H = Math.max(this.H, h);
			this.renderer.setSize(this.W, this.H, false);
		}
		scene.environment = this.environment;
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		this.renderer.setViewport(0, 0, w, h);
		this.renderer.setScissor(0, 0, w, h);
		this.renderer.setScissorTest(true);
		this.renderer.render(scene, camera);
		const picture = document.createElement('canvas');
		picture.width = w;
		picture.height = h;
		picture.getContext('2d')!.drawImage(this.renderer.domElement, 0, this.H - h, w, h, 0, 0, w, h);
		return picture;
	}

	add(view: View) {
		view.scene.environment = this.environment;
		const slot: Slot = { view, ctx: view.canvas.getContext('2d')!, visible: false, w: 0, h: 0, fresh: true };
		this.slots.add(slot);
		if (this.lynx) {
			wire(view.scene, true);
		}
		this.fit(slot);
		this.sight.observe(view.canvas);
		this.size.observe(view.canvas);
		return () => {
			this.slots.delete(slot);
			this.sight.unobserve(view.canvas);
			this.size.unobserve(view.canvas);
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

	frame(dt: number, time: number, all = false) {
		for (const slot of this.slots) {
			if (!slot.visible && !all) {
				continue;
			}
			const { view, ctx, w, h } = slot;
			if (view.update(dt, time) === false && !slot.fresh) {
				continue;
			}
			slot.fresh = false;
			this.renderer.setViewport(0, 0, w, h);
			this.renderer.setScissor(0, 0, w, h);
			this.renderer.setScissorTest(true);
			this.renderer.render(view.scene, view.camera);
			ctx.clearRect(0, 0, w, h);
			view.under?.(ctx, w, h);
			ctx.drawImage(this.renderer.domElement, 0, this.H - h, w, h, 0, 0, w, h);
		}
	}
}

export function wire(scene: THREE.Object3D, on: boolean) {
	scene.traverse((o) => {
		if (o instanceof THREE.Mesh) {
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
