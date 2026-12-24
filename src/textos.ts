import type { Falla } from '../comun/falla.ts';
import type { Idioma } from '../comun/perfil.ts';
import { EN } from './textos/en.ts';
import { ES, type Textos } from './textos/es.ts';

const CLAVE = 'criba-idioma';
const inicial = (): Idioma => {
  try { const g = localStorage.getItem(CLAVE); if (g === 'es' || g === 'en') return g; } catch { /* sin permiso: decide el navegador */ }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
};
export let idioma: Idioma = inicial();
export let t: Textos = idioma === 'es' ? ES : EN;
document.documentElement.lang = idioma;

export function ponerIdioma(i: Idioma) {
  idioma = i;
  t = i === 'es' ? ES : EN;
  document.documentElement.lang = i;
  try { localStorage.setItem(CLAVE, i); } catch { /* sin permiso: dura hasta cerrar */ }
}
export const decirFalla = (f: Falla): string => t.falla(f.codigo, f.dato);
