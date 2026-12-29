import type { InjectionKey } from 'vue';
import type { ShotName } from '../../data/shots';

/** How a screenshot asks to be seen from closer. */
export const ZOOM: InjectionKey<(name: ShotName) => void> = Symbol('zoom');
