import type { Persona } from './evaluar.ts';
import { esGrupo, habilidadesEn, nombreHabilidad } from './habilidades.ts';
import type { Bloque, CV, Idioma } from './perfil.ts';
import type { Analisis } from './requisitos.ts';

const PESO = { titulo: 3, pide: 2, menciona: 1, suma: 1 };
export const pesosDe = (a: Analisis) => { const r = new Map<string, number>(); for (const q of a.requisitos) for (const id of q.ids) r.set(id, Math.max(r.get(id) ?? 0, PESO[q.peso])); return r; };
const puntosDe = (s: string, pesos: Map<string, number>) => [...new Set(habilidadesEn(s).map((h) => h.id))].reduce((n, id) => n + (pesos.get(id) ?? 0), 0);
const textoDe = (b: Bloque) => [b.titulo, b.lado, b.sub, ...b.puntos].join('\n');
// Ordena de más a menos y respeta el orden original en los empates
const porPuntos = <T>(lista: T[], leer: (x: T) => number): T[] => lista.map((x, i) => ({ x, i, n: leer(x) })).sort((a, b) => b.n - a.n || a.i - b.i).map((y) => y.x);

// Nombre que se puede escribir en un CV; vacío si solo se conoce el grupo
const exacto = (id: string, z: Persona, i: Idioma) => z.p.habilidades.find((h) => h.id === id)?.como ?? (esGrupo(id) ? '' : nombreHabilidad(id, i));

export interface Adaptado { cv: CV; resaltar: string[]; subio: string[]; agregadas: string[]; igual: boolean }

// Reordena y resalta lo que ya está en el CV; solo agrega habilidades confirmadas en el perfil
export function adaptar(cv: CV, a: Analisis, z: Persona): Adaptado {
  const pesos = pesosDe(a);
  const partes = (s: string) => { const sep = s.includes(' · ') ? ' · ' : ', '; return { sep, lista: s.split(sep === ', ' ? /,\s*(?![^()]*\))/ : ' · ') }; };
  const habilidades = porPuntos(cv.habilidades.map((h) => { const { sep, lista } = partes(h.texto); return { grupo: h.grupo, texto: porPuntos(lista, (x) => puntosDe(x, pesos)).join(sep) }; }), (h) => puntosDe(h.texto, pesos));
  const bloque = (b: Bloque): Bloque => ({ ...b, puntos: porPuntos(b.puntos, (p) => puntosDe(p, pesos)) });
  const proyectos = porPuntos(cv.proyectos.map(bloque), (b) => (b.titulo ? puntosDe(textoDe(b), pesos) : -1));
  const visibles = z.visibles?.[cv.idioma] ?? new Set<string>();
  const nuevas = [...pesos.keys()].filter((id) => z.p.habilidades.some((h) => h.id === id) && !visibles.has(id) && exacto(id, z, cv.idioma));
  const agregadas = nuevas.map((id) => exacto(id, z, cv.idioma));
  if (agregadas.length) habilidades.push({ grupo: cv.idioma === 'es' ? 'También' : 'Also', texto: nuevas.map((id) => exacto(id, z, cv.idioma) + (z.tiene.get(id) === 'basico' ? (cv.idioma === 'es' ? ' (básico)' : ' (basic)') : '')).join(', ') });
  const nuevo = { ...cv, habilidades, experiencia: cv.experiencia.map(bloque), proyectos };
  const subio = [...habilidades.filter((h, i) => h.grupo && cv.habilidades.findIndex((x) => x.grupo === h.grupo) > i).map((h) => h.grupo), ...proyectos.filter((b, i) => b.titulo && cv.proyectos.findIndex((x) => x.titulo === b.titulo) > i).map((b) => b.titulo)];
  return { cv: nuevo, resaltar: [...pesos.keys()].filter((id) => z.tiene.has(id)), subio, agregadas, igual: JSON.stringify(nuevo) === JSON.stringify(cv) };
}

// Parte un texto en trozos y marca las habilidades que la vacante pide
export function resaltado(s: string, ids: ReadonlySet<string>): { texto: string; fuerte: boolean }[] {
  const r: { texto: string; fuerte: boolean }[] = [];
  let i = 0;
  for (const h of habilidadesEn(s)) {
    if (!ids.has(h.id) || h.de < i) continue;
    if (h.de > i) r.push({ texto: s.slice(i, h.de), fuerte: false });
    r.push({ texto: s.slice(h.de, h.a), fuerte: true });
    i = h.a;
  }
  if (i < s.length) r.push({ texto: s.slice(i), fuerte: false });
  return r;
}

export const textoDeCv = (cv: CV) => [cv.titular, cv.resumen, ...cv.habilidades.map((h) => `${h.grupo}: ${h.texto}`), ...[...cv.experiencia, ...cv.proyectos, ...cv.estudios, ...cv.otros].map(textoDe)].join('\n');
// El nombre tal como la persona lo escribió en su CV o en su perfil
export function comoEnCv(id: string, cv: CV, z: Persona): string {
  const s = textoDeCv(cv);
  const h = habilidadesEn(s).find((x) => x.id === id);
  return h ? s.slice(h.de, h.a) : exacto(id, z, cv.idioma);
}

// El proyecto o empleo que más se parece a lo que pide la vacante
export function mejorPrueba(cv: CV, a: Analisis): { titulo: string; punto: string } | null {
  const pesos = pesosDe(a);
  const con = [...cv.experiencia, ...cv.proyectos].filter((b) => b.titulo && b.puntos.length).map((b) => ({ b, n: puntosDe(textoDe(b), pesos) })).sort((x, y) => y.n - x.n)[0];
  if (!con?.n) return null;
  // Primero qué es y luego lo más parecido, si juntos siguen siendo cortos
  const mejor = porPuntos(con.b.puntos, (p) => puntosDe(p, pesos))[0];
  const juntos = mejor === con.b.puntos[0] ? mejor : `${con.b.puntos[0]} ${mejor}`;
  return { titulo: con.b.titulo.replace(/\s*[·|].*$/, '').trim(), punto: juntos.length <= 320 ? juntos : mejor };
}
