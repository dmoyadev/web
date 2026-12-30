/** Redraws the text and icons of a card on a canvas, where the browser has laid them out. */
type Paint = CanvasRenderingContext2D;

/** Laid out big, so nothing gets rounded. */
const WIDE = 900;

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
	return {
		front: copy.querySelector<HTMLElement>('.tcg__front')!,
		done: () => press.remove(),
	};
}

const px = (value: string) => Number.parseFloat(value) || 0;
const clear = (color: string) => color === 'transparent' || /^rgba\(.*, 0\)$|\/ 0\)$/.test(color);

function draw(
	ctx: Paint,
	svg: SVGSVGElement,
	box: {
		x: number;
		y: number;
		width: number;
		height: number;
	},
	scale: number,
) {
	const style = getComputedStyle(svg);
	if (!clear(style.backgroundColor)) {
		ctx.fillStyle = style.backgroundColor;
		ctx.beginPath();
		ctx.ellipse(
			box.x + box.width / 2,
			box.y + box.height / 2,
			box.width / 2,
			box.height / 2,
			0,
			0,
			Math.PI * 2,
		);
		ctx.fill();
	}
	const pad = px(style.paddingLeft) * scale;
	const view = svg.viewBox.baseVal;
	const size = Math.min((box.width - pad * 2) / view.width, (box.height - pad * 2) / view.height);
	ctx.save();
	ctx.translate(
		box.x + box.width / 2 - (view.width * size) / 2,
		box.y + box.height / 2 - (view.height * size) / 2,
	);
	ctx.scale(size, size);
	ctx.translate(-view.x, -view.y);
	for (const path of svg.querySelectorAll('path')) {
		const look = getComputedStyle(path);
		const shape = new Path2D(path.getAttribute('d')!);
		if (look.fill !== 'none') {
			ctx.fillStyle = look.fill;
			ctx.fill(shape);
		}
		if (look.stroke !== 'none') {
			ctx.strokeStyle = look.stroke;
			ctx.lineWidth = px(look.strokeWidth);
			ctx.lineCap = look.strokeLinecap as CanvasLineCap;
			ctx.lineJoin = look.strokeLinejoin as CanvasLineJoin;
			ctx.stroke(shape);
		}
	}
	ctx.restore();
}

function ribbon(
	ctx: Paint,
	x: number,
	y: number,
	width: number,
	height: number,
	notch: number,
	gold: boolean,
) {
	const shine = ctx.createLinearGradient(x, y, x + width, y + height);
	(gold
		? ['#e2b13a', '#fff3c0', '#f0c95a', '#fff6cf', '#d9a42c']
		: ['#cfd4dc', '#ffffff', '#dfe3e9', '#ffffff', '#c5cad3']
	).forEach((color, i) => shine.addColorStop([0, 0.3, 0.6, 0.8, 1][i]!, color));
	ctx.fillStyle = shine;
	ctx.beginPath();
	ctx.moveTo(x + notch, y);
	ctx.lineTo(x + width, y);
	ctx.lineTo(x + width - notch, y + height);
	ctx.lineTo(x, y + height);
	ctx.closePath();
	ctx.fill();
}

function write(ctx: Paint, node: Text, from: DOMRect, scale: number) {
	const style = getComputedStyle(node.parentElement!);
	ctx.font = `${style.fontStyle} ${style.fontWeight} ${px(style.fontSize) * scale}px ${style.fontFamily}`;
	ctx.fillStyle = style.color;
	const range = document.createRange();
	for (const word of node.data.matchAll(/\S+/g)) {
		range.setStart(node, word.index);
		range.setEnd(node, word.index + word[0].length);
		const rect = range.getBoundingClientRect();
		if (!rect.width) {
			continue;
		}
		const {
			width,
			fontBoundingBoxAscent: up,
			fontBoundingBoxDescent: down,
		} = ctx.measureText(word[0]);
		ctx.save();
		ctx.translate(
			(rect.left - from.left) * scale,
			(rect.top - from.top) * scale + (rect.height * scale - up - down) / 2 + up,
		);
		ctx.scale((rect.width * scale) / width, 1);
		ctx.fillText(word[0], 0, 0);
		ctx.restore();
	}
}

/** `paint` is the card without any text. */
export async function printCard(card: HTMLElement, paint: HTMLCanvasElement) {
	const ctx = paint.getContext('2d')!;
	const { front, done } = lay(card);
	try {
		await document.fonts?.ready;
		const from = front.getBoundingClientRect();
		const scale = paint.width / from.width;
		const unit = paint.width / 100;
		for (const el of front.querySelectorAll<HTMLElement | SVGSVGElement>('*')) {
			if (
				el.closest('.visually-hidden, .tcg__art, canvas, .tcg__gloss') ||
				(el instanceof SVGElement && !(el instanceof SVGSVGElement))
			) {
				continue;
			}
			const rect = el.getBoundingClientRect();
			const box = {
				x: (rect.left - from.left) * scale,
				y: (rect.top - from.top) * scale,
				width: rect.width * scale,
				height: rect.height * scale,
			};
			if (el instanceof SVGSVGElement) {
				draw(ctx, el, box, scale);
				continue;
			}
			const style = getComputedStyle(el);
			if (el.matches('.tcg__line span')) {
				ribbon(ctx, box.x, box.y, box.width, box.height, unit * 2.2, card.matches('.is-legend'));
			} else if (!el.matches('.tcg__panel') && !clear(style.backgroundColor)) {
				ctx.fillStyle = style.backgroundColor;
				ctx.beginPath();
				ctx.roundRect(box.x, box.y, box.width, box.height, px(style.borderTopLeftRadius) * scale);
				ctx.fill();
			} else if (el.matches('i')) {
				ctx.strokeStyle = style.color;
				ctx.lineWidth = unit * 0.4;
				ctx.beginPath();
				ctx.arc(
					box.x + box.width / 2,
					box.y + box.height / 2,
					box.width / 2 - ctx.lineWidth / 2,
					0,
					Math.PI * 2,
				);
				ctx.stroke();
			}
			const line = px(style.borderTopWidth) * scale;
			if (line) {
				ctx.fillStyle = style.borderTopColor;
				ctx.fillRect(box.x, box.y, box.width, line);
			}
		}
		const words = document.createTreeWalker(front, NodeFilter.SHOW_TEXT);
		while (words.nextNode()) {
			const node = words.currentNode as Text;
			if (node.data.trim() && !node.parentElement!.closest('.visually-hidden, svg')) {
				write(ctx, node, from, scale);
			}
		}
	} finally {
		done();
	}
	return paint;
}
