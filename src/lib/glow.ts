import type { Card, Suit } from '../data/cards';

/** The two colours of the light behind each kind of card. */
const GLOW: Record<Suit, [string, string]> = {
	screen: ['#3fcf7a', '#fff05e'],
	code: ['#3f9dff', '#7a5cff'],
	server: ['#8a70ff', '#5ebaff'],
	pocket: ['#ff5ed6', '#ff9a4d'],
	street: ['#ff9a3d', '#ff5ed6'],
	spring: ['#ffcf2e', '#ff5ed6'],
};

/** The rarer it is, the more it lights up. */
export const glowOf = (card: Card, shiny = false): [string, string, number] => [...GLOW[card.suit], shiny ? 1 : { common: 0.3, uncommon: 0.42, rare: 0.85, legend: 1.15 }[card.rarity]];
