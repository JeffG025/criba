import { createHash } from 'node:crypto';
import { Falla } from '../comun/falla.ts';
import { ordenarLineas, repararLetras } from '../comun/texto.ts';
import type { Anuncio, Modalidad } from '../comun/tipos.ts';
import { guardar } from './almacen.ts';
import type { BD } from './bd.ts';
import { anuncio } from './fuentes/base.ts';
import { deAshby, deGreenhouse, deLever, EMPRESAS, type OfertaAsh, type OfertaGh, type OfertaLv } from './fuentes/empresas.ts';
import type { Red } from './red.ts';

export const MANUAL = { clave: 'manual', completa: false };
export interface Pegada { url: string; texto: string; titulo: string; empresa: string; lugar: string; modalidad: Modalidad }
const SEGMENTO = /^[\w.%-]{1,80}$/;
const conMayuscula = (s: string) => decodeURIComponent(s).replace(/[-_]+/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
const nombreDe = (p: keyof typeof EMPRESAS, t: string) => EMPRESAS[p].find(([x]) => x.toLowerCase() === t.toLowerCase())?.[1] ?? conMayuscula(t);

// Abre el enlace solo si es de una plataforma con API pública; los demás sitios no se tocan
async function porEnlace(red: Red, u: URL): Promise<Anuncio | null> {
  const [a, b, c] = u.pathname.split('/').filter(Boolean);
  const leer = async (url: string) => {
    try { return JSON.parse(await red.pedir(url, 10 * 60_000)); } catch (e) {
      if (e instanceof Falla && e.codigo === 'rechazo' && e.dato === '404') throw new Falla('enlace-cerrada', 404);
      throw e;
    }
  };
  if (![a, b].every((x) => x && SEGMENTO.test(x))) return null;
  if (/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(u.host) && b === 'jobs' && /^\d+$/.test(c ?? '')) return deGreenhouse(await leer(`https://boards-api.greenhouse.io/v1/boards/${a}/jobs/${c}`) as OfertaGh, nombreDe('greenhouse', a));
  if (u.host === 'jobs.lever.co') return deLever(await leer(`https://api.lever.co/v0/postings/${a}/${b}?mode=json`) as OfertaLv, nombreDe('lever', a));
  if (u.host === 'jobs.ashbyhq.com') {
    const o = (await leer(`https://api.ashbyhq.com/posting-api/job-board/${a}?includeCompensation=true`) as { jobs: OfertaAsh[] }).jobs.find((j) => j.id === b);
    if (!o) throw new Falla('enlace-cerrada', 404);
    return deAshby(o, nombreDe('ashby', a));
  }
  return null;
}

export async function pegar(bd: BD, red: Red, p: Pegada): Promise<string> {
  let u: URL | null = null;
  if (p.url) {
    try { u = new URL(/^https?:\/\//i.test(p.url) ? p.url : `https://${p.url}`); } catch { throw new Falla('enlace', 400); }
    if (!/^https?:$/.test(u.protocol) || !u.host.includes('.')) throw new Falla('enlace', 400);
    const limpio = (x: string) => x.replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
    const ya = (bd.prepare('SELECT grupo, datos FROM anuncio WHERE cerrada IS NULL').all() as { grupo: string; datos: string }[]).find((f) => limpio((JSON.parse(f.datos) as Anuncio).url) === limpio(u!.href) && !/[?&](jk|vjk|currentjobid)=/i.test(u!.search));
    if (ya) return ya.grupo;
  }
  let a: Anuncio | null = null;
  if (u && !p.texto) {
    a = await porEnlace(red, u);
    if (!a) throw new Falla('enlace-sin-lectura', 422, u.host.replace(/^www\./, ''));
  } else {
    const texto = ordenarLineas(repararLetras(p.texto));
    if (texto.length < 80) throw new Falla('texto-corto', 400);
    if (!p.titulo) throw new Falla('falta-titulo', 400);
    a = { ...anuncio({ externo: '', titulo: p.titulo, empresa: p.empresa, html: '', url: u?.href ?? '', lugares: p.lugar ? p.lugar.split(/[;|]/) : [], modalidad: p.modalidad, publicada: null }), texto };
  }
  const externo = createHash('sha256').update(u?.href ?? `${p.titulo}\n${a.texto}`).digest('hex').slice(0, 16);
  guardar(bd, MANUAL, [{ ...a, externo }]);
  return (bd.prepare('SELECT grupo FROM anuncio WHERE fuente = ? AND externo = ?').get('manual', externo) as { grupo: string }).grupo;
}

export function quitarPegada(bd: BD, grupo: string) {
  if (!Number(bd.prepare(`DELETE FROM anuncio WHERE fuente = 'manual' AND grupo = ?`).run(grupo).changes)) throw new Falla('no-existe', 404);
}
