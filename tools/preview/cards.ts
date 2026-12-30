import { createApp, h, ref } from 'vue';
import '../../src/styles/main.scss';
import TradingCard from '../../src/components/cards/TradingCard.vue';
import { cards } from '../../src/data/cards';
import { LANG, type Lang } from '../../src/i18n';
import { CardView } from '../../src/stage/cards/arts';
import { workshop } from '../../src/stage/workshop';

/* ?names=vue,nuxt&w=300&x=0.4&y=-0.3&lang=en&held&shiny&pause&cols=3 : the cards on their own, leaning as told */
const q = new URLSearchParams(location.search);
const names = q.get('names')?.split(',') ?? cards.map(c => c.id);
const some = cards.filter(c => names.includes(c.id));
const items: InstanceType<typeof TradingCard>[] = [];
const w = Number(q.get('w') ?? 300);
const app = createApp({ setup: () => () => h('ul', { class: 'table__cards', style: { gridTemplateColumns: `repeat(${q.get('cols') ?? 4}, ${w}px)` } }, some.map((card, i) => h(TradingCard, { card, shiny: q.has('shiny'), pickable: true, ref: (el: unknown) => { items[i] = el as never; } }))) });
app.provide(LANG, ref((q.get('lang') ?? 'es') as Lang));
app.mount('#app');
await document.fonts.ready;
const shop = workshop()!;
await Promise.all(items.map(async (item, i) => {
	const view = await CardView.make(item.canvas!, some[i]!, cards.indexOf(some[i]!));
	item.show(view);
	shop.add(view);
	item.hold(q.has('held'));
	item.lean(Number(q.get('x') ?? 0), Number(q.get('y') ?? 0));
}));
if (q.has('pause')) {
	const t = Number(q.get('t') ?? 2);
	(shop as unknown as { stop: () => void }).stop?.();
	for (let i = 0; i < 40; i++) {
		items.forEach(item => item.view()!.update(1 / 30, t + i / 30));
	}
	shop.frame(1 / 30, t + 1.4, true);
}
Object.assign(window, { items, shop });
document.title = 'ready';
