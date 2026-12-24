import type { Clase, Evaluacion, Motivo } from './evaluar.ts';
import { apertura } from './lugar.ts';
import type { EstadoPostulacion } from './postulacion.ts';
import { plano } from './texto.ts';
import type { Pagina, Resumen, Vacante } from './tipos.ts';

export const POR_PAGINA = 40;
export interface Leida { v: Vacante; e: Evaluacion | null }
const memoria = new WeakMap<Vacante, string>();
const buscable = (v: Vacante) => {
  let s = memoria.get(v);
  if (!s) memoria.set(v, (s = plano(`${v.titulo}\n${v.empresa}\n${v.lugares.join(' ')}\n${v.etiquetas.join(' ')}\n${v.texto}`)));
  return s;
};
const ORDEN: Record<Clase, number> = { alta: 0, media: 1, baja: 2 };

// Con perfil separa lo recomendado, lo difícil y lo descartado; sin perfil solo mira la ubicación
export function buscar(lista: Leida[], q: URLSearchParams, conPerfil: boolean, estados: ReadonlyMap<string, EstadoPostulacion> = new Map()): Pagina {
  const palabras = plano(q.get('q') ?? '').split(/\s+/).filter(Boolean).slice(0, 10);
  const plataforma = q.get('plataforma') ?? '';
  const motivo = q.get('motivo') ?? '';
  const ver = q.get('ver') ?? '';
  const conteos: Record<string, number> = { '': 0 };
  const porMotivo = new Map<Motivo, number>();
  const halladas: (Leida & { r: Resumen })[] = [];
  let porLeer = 0;
  for (const { v, e } of lista) {
    if (plataforma && !v.enlaces.some((x) => x.plataforma === plataforma)) continue;
    if (!palabras.every((p) => buscable(v).includes(p))) continue;
    if (conPerfil && !e) { porLeer++; continue; }
    const abre = apertura(v.lugares, v.modalidad);
    const grupo = !e ? abre : e.descartes.length ? 'descartadas' : e.clase === 'baja' ? 'pocas' : 'recomendadas';
    conteos[grupo] = (conteos[grupo] ?? 0) + 1;
    conteos['']++;
    const temas = new Set(e?.descartes.map((d) => d.tema));
    for (const t of temas) porMotivo.set(t, (porMotivo.get(t) ?? 0) + 1);
    if (ver && ver !== grupo) continue;
    if (ver === 'descartadas' && motivo && !temas.has(motivo as Motivo)) continue;
    const { texto: _t, oculto: _o, husos: _h, ...r } = v;
    halladas.push({ v, e, r: { ...r, abre, clase: e && !e.descartes.length ? e.clase : null, motivo: e?.descartes[0]?.tema ?? null, estado: estados.get(v.id) ?? null } });
  }
  const fecha = (v: Vacante) => v.publicada ?? v.primera;
  if (ver === 'recomendadas' || ver === 'pocas') halladas.sort((a, b) => ORDEN[a.e!.clase] - ORDEN[b.e!.clase] || b.e!.puntos - a.e!.puntos || fecha(b.v) - fecha(a.v));
  else halladas.sort((a, b) => fecha(b.v) - fecha(a.v));
  const paginas = Math.max(1, Math.ceil(halladas.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Math.trunc(Number(q.get('pagina'))) || 1));
  return { total: halladas.length, pagina, paginas, conteos, motivos: [...porMotivo].map(([m, n]) => ({ motivo: m, n })).sort((a, b) => b.n - a.n), conPerfil, porLeer, vacantes: halladas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((x) => x.r) };
}
