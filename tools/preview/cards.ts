import '../../src/styles/main.scss';
import { createApp, h, ref } from 'vue';
import TradingCard from '../../src/components/cards/TradingCard.vue';
import { cards } from '../../src/data/cards';
import { LANG, type Lang } from '../../src/i18n';
import { CardView } from '../../src/stage/cards/arts';
import { workshop } from '../../src/stage/workshop';

/*
 * ?names=vue,nuxt&w=300&x=0.4&y=-0.3&lang=en&held&shiny&pause&cols=3 : the cards on their own,
 * leaning as told
 */
const params = new URLSearchParams(location.search);
const names = params.get('names')?.split(',') ?? cards.map((card) => card.id);
const some = cards.filter((card) => names.includes(card.id));
const items: InstanceType<typeof TradingCard>[] = [];
const width = Number(params.get('w') ?? 300);
const app = createApp({
	setup: () => () =>
		h(
			'ul',
			{
				class: 'table__cards',
				style: {
					gridTemplateColumns: `repeat(${params.get('cols') ?? 4}, ${width}px)`,
				},
			},
			some.map((card, i) =>
				h(TradingCard, {
					card,
					shiny: params.has('shiny'),
					pickable: true,
					ref: (el: unknown) => {
						items[i] = el as never;
					},
				}),
			),
		),
});
app.provide(LANG, ref((params.get('lang') ?? 'es') as Lang));
app.mount('#app');
await document.fonts.ready;
const shop = workshop()!;
await Promise.all(
	items.map(async (item, i) => {
		const view = await CardView.make(item.canvas!, some[i]!, cards.indexOf(some[i]!));
		item.show(view);
		shop.add(view);
		item.hold(params.has('held'));
		item.lean(Number(params.get('x') ?? 0), Number(params.get('y') ?? 0));
	}),
);
if (params.has('pause')) {
	const time = Number(params.get('t') ?? 2);
	(shop as unknown as { stop: () => void }).stop?.();
	for (let i = 0; i < 40; i++) {
		items.forEach((item) => item.view()!.update(1 / 30, time + i / 30));
	}
	shop.frame(1 / 30, time + 1.4, true);
}
Object.assign(window, { items, shop });
document.title = 'ready';
