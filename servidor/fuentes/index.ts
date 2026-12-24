import { arbeitnow } from './arbeitnow.ts';
import type { Fuente } from './base.ts';
import { empresas } from './empresas.ts';
import { getonboard } from './getonboard.ts';
import { himalayas } from './himalayas.ts';
import { jobicy } from './jobicy.ts';
import { remoteok } from './remoteok.ts';
import { remotive } from './remotive.ts';
import { wwr } from './wwr.ts';

export const FUENTES: Fuente[] = [himalayas, getonboard, remoteok, remotive, jobicy, wwr, arbeitnow, ...empresas];
