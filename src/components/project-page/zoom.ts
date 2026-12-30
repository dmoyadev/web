import type { InjectionKey } from 'vue';
import type { ShotName } from '../../data/shots';

export const ZOOM: InjectionKey<(name: ShotName) => void> = Symbol('zoom');
