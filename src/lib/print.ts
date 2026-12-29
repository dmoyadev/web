/**
 * Writes on a picture what the page writes on a card. The browser lays the card out, flat and out of sight, and here every
 * word and every little drawing is painted again in the same place, because a page cannot take a photo of itself.
 */
type Paint = CanvasRenderingContext2D;

/** How wide it is laid out. Big, so that nothing gets rounded. */
const WIDE = 900;

/** A copy of the card, flat and where nobody sees it. */
function lay(card: HTMLElement) {
	const press = document.createElement('div');
	press.className = 'press';
	press.inert = true;
	press.style.width = `${WIDE}px`;
	const copy = card.cloneNode(true) as HTMLElement;
	copy.removeAttribute('style');
	copy.classList.remove('is-held', 'is-away');
	press.append(copy);
	document.body.append(press);
	return { front: copy.querySelector<HTMLElement>('.tcg__front')!, done: () => press.remove() };
}

const px = (value: string) => Number.parseFloat(value) || 0;
const clear = (color: string) => color === 'transparent' || /^rgba\(.*, 0\)$|\/ 0\)$/.test(color);

/** One of the drawings of the page, with its circle behind if it has one. */
function draw(c: Paint, svg: SVGSVGElement, box: { x: number; y: number; w: number; h: number }, k: number) {
	const style = getComputedStyle(svg);
	if (!clear(style.backgroundColor)) {
		c.fillStyle = style.backgroundColor;
		c.beginPath();
		c.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2, 0, 0, Math.PI * 2);
		c.fill();
	}
	const pad = px(style.paddingLeft) * k;
	const view = svg.viewBox.baseVal;
	const size = Math.min((box.w - pad * 2) / view.width, (box.h - pad * 2) / view.height);
	c.save();
	c.translate(box.x + box.w / 2 - (view.width * size) / 2, box.y + box.h / 2 - (view.height * size) / 2);
	c.scale(size, size);
	c.translate(-view.x, -view.y);
	for (const path of svg.querySelectorAll('path')) {
		const look = getComputedStyle(path);
		const shape = new Path2D(path.getAttribute('d')!);
		if (look.fill !== 'none') {
			c.fillStyle = look.fill;
			c.fill(shape);
		}
		if (look.stroke !== 'none') {
			c.strokeStyle = look.stroke;
			c.lineWidth = px(look.strokeWidth);
			c.lineCap = look.strokeLinecap as CanvasLineCap;
			c.lineJoin = look.strokeLinejoin as CanvasLineJoin;
			c.stroke(shape);
		}
	}
	c.restore();
}

/** The ribbon under the drawing: silver, or gold in the best ones. */
function ribbon(c: Paint, x: number, y: number, w: number, h: number, notch: number, gold: boolean) {
	const shine = c.createLinearGradient(x, y, x + w, y + h);
	(gold ? ['#e2b13a', '#fff3c0', '#f0c95a', '#fff6cf', '#d9a42c'] : ['#cfd4dc', '#ffffff', '#dfe3e9', '#ffffff', '#c5cad3']).forEach((color, i) => shine.addColorStop([0, 0.3, 0.6, 0.8, 1][i]!, color));
	c.fillStyle = shine;
	c.beginPath();
	c.moveTo(x + notch, y);
	c.lineTo(x + w, y);
	c.lineTo(x + w - notch, y + h);
	c.lineTo(x, y + h);
	c.closePath();
	c.fill();
}

/** Every word where the browser has put it. */
function write(c: Paint, node: Text, from: DOMRect, k: number) {
	const style = getComputedStyle(node.parentElement!);
	c.font = `${style.fontStyle} ${style.fontWeight} ${px(style.fontSize) * k}px ${style.fontFamily}`;
	c.fillStyle = style.color;
	const range = document.createRange();
	for (const word of node.data.matchAll(/\S+/g)) {
		range.setStart(node, word.index);
		range.setEnd(node, word.index + word[0].length);
		const r = range.getBoundingClientRect();
		if (!r.width) {
			continue;
		}
		const { width, fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText(word[0]);
		c.save();
		c.translate((r.left - from.left) * k, (r.top - from.top) * k + (r.height * k - up - down) / 2 + up);
		c.scale((r.width * k) / width, 1);
		c.fillText(word[0], 0, 0);
		c.restore();
	}
}

/** `paint` is the card without a single word on it. It comes back with all of them. */
export async function printCard(card: HTMLElement, paint: HTMLCanvasElement) {
	const c = paint.getContext('2d')!;
	const { front, done } = lay(card);
	try {
		await document.fonts?.ready;
		const from = front.getBoundingClientRect();
		const k = paint.width / from.width;
		const unit = paint.width / 100;
		for (const el of front.querySelectorAll<HTMLElement | SVGSVGElement>('*')) {
			if (el.closest('.visually-hidden, .tcg__art, canvas, .tcg__gloss') || (el instanceof SVGElement && !(el instanceof SVGSVGElement))) {
				continue;
			}
			const r = el.getBoundingClientRect();
			const box = { x: (r.left - from.left) * k, y: (r.top - from.top) * k, w: r.width * k, h: r.height * k };
			if (el instanceof SVGSVGElement) {
				draw(c, el, box, k);
				continue;
			}
			const style = getComputedStyle(el);
			if (el.matches('.tcg__line span')) {
				ribbon(c, box.x, box.y, box.w, box.h, unit * 2.2, card.matches('.is-legend'));
			} else if (!el.matches('.tcg__panel') && !clear(style.backgroundColor)) {
				c.fillStyle = style.backgroundColor;
				c.beginPath();
				c.roundRect(box.x, box.y, box.w, box.h, px(style.borderTopLeftRadius) * k);
				c.fill();
			} else if (el.matches('i')) {
				c.strokeStyle = style.color;
				c.lineWidth = unit * 0.4;
				c.beginPath();
				c.arc(box.x + box.w / 2, box.y + box.h / 2, box.w / 2 - c.lineWidth / 2, 0, Math.PI * 2);
				c.stroke();
			}
			const line = px(style.borderTopWidth) * k;
			if (line) {
				c.fillStyle = style.borderTopColor;
				c.fillRect(box.x, box.y, box.w, line);
			}
		}
		const words = document.createTreeWalker(front, NodeFilter.SHOW_TEXT);
		while (words.nextNode()) {
			const node = words.currentNode as Text;
			if (node.data.trim() && !node.parentElement!.closest('.visually-hidden, svg')) {
				write(c, node, from, k);
			}
		}
	} finally {
		done();
	}
	return paint;
}
