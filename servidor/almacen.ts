import { createHash } from 'node:crypto';
import { apertura } from '../comun/lugar.ts';
import { claveEmpresa, claveTitulo, parecido } from '../comun/puesto.ts';
import type { Anuncio, Enlace, Vacante } from '../comun/tipos.ts';
import { enBloque, type BD } from './bd.ts';
import type { Fuente } from './fuentes/base.ts';

const DIA = 86400_000;
const VIEJA = 60 * DIA;
const SIN_VER = 21 * DIA;
interface Fila { fuente: string; externo: string; grupo: string; clave: string; datos: string; publicada_inicial: number | null; primera: number; ultima: number }

export const claveDe = (a: Pick<Anuncio, 'empresa' | 'titulo'>) => (claveEmpresa(a.empresa) ? `${claveEmpresa(a.empresa)}|${claveTitulo(a.titulo)}` : '');
const nuevoGrupo = (fuente: string, externo: string) => createHash('sha256').update(`${fuente}\n${externo}`).digest('hex').slice(0, 12);

// Con misma empresa y puesto, mide si el texto es el mismo anuncio; 0 es que no
export function coincide(a: { fuente: string; texto: string }, b: { fuente: string; texto: string }): number {
  if (a.fuente !== b.fuente && Math.min(a.texto.length, b.texto.length) < 400) return 0.5;
  const p = parecido(a.texto, b.texto);
  return p >= (a.fuente === b.fuente ? 0.9 : 0.5) ? p : 0;
}

export function guardar(bd: BD, f: Pick<Fuente, 'clave' | 'completa'>, anuncios: Anuncio[], ahora = Date.now()): { nuevas: number; cerradas: number } {
  const previa = bd.prepare('SELECT grupo, clave FROM anuncio WHERE fuente = ? AND externo = ?');
  const hermanas = bd.prepare('SELECT fuente, grupo, datos FROM anuncio WHERE clave = ? AND cerrada IS NULL AND NOT (fuente = ? AND externo = ?)');
  const poner = bd.prepare(`INSERT INTO anuncio (fuente, externo, grupo, clave, datos, publicada_inicial, primera, ultima) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (fuente, externo) DO UPDATE SET grupo = excluded.grupo, clave = excluded.clave, datos = excluded.datos, ultima = excluded.ultima, cerrada = NULL`);
  return enBloque(bd, () => {
    let nuevas = 0;
    for (const a of anuncios) {
      const clave = claveDe(a);
      const ya = previa.get(f.clave, a.externo) as { grupo: string; clave: string } | undefined;
      let grupo = ya?.clave === clave ? ya.grupo : '';
      if (!grupo && clave) {
        let mejor = 0;
        for (const h of hermanas.all(clave, f.clave, a.externo) as unknown as Fila[]) {
          const p = coincide({ fuente: f.clave, texto: a.texto }, { fuente: h.fuente, texto: (JSON.parse(h.datos) as Anuncio).texto });
          if (p > mejor) { mejor = p; grupo = h.grupo; }
        }
      }
      if (!ya && !grupo) nuevas++;
      poner.run(f.clave, a.externo, grupo || nuevoGrupo(f.clave, a.externo), clave, JSON.stringify(a), a.publicada, ahora, ahora);
    }
    const cerradas = f.completa ? Number(bd.prepare('UPDATE anuncio SET cerrada = ? WHERE fuente = ? AND ultima < ? AND cerrada IS NULL').run(ahora, f.clave, ahora).changes) : 0;
    return { nuevas, cerradas };
  });
}

// Cierra lo vencido, lo muy viejo y lo que hace semanas no aparece
export function caducar(bd: BD, ahora = Date.now()) {
  bd.prepare(`UPDATE anuncio SET cerrada = ? WHERE cerrada IS NULL AND fuente <> 'manual' AND (json_extract(datos, '$.vence') < ? OR ultima < ? OR (fuente NOT LIKE '%:%' AND json_extract(datos, '$.publicada') < ?))`).run(ahora, ahora, ahora - SIN_VER, ahora - VIEJA);
  bd.prepare('DELETE FROM anuncio WHERE cerrada < ?').run(ahora - 90 * DIA);
}

const ORDEN = { si: 0, duda: 1, no: 2 };

interface Leida { fuente: string; grupo: string; primera: number; inicial?: number | null; a: Anuncio }
export function unir(filas: Leida[], fuentes: Map<string, Pick<Fuente, 'plataforma' | 'nombre' | 'credito'>>): Vacante {
  // Va primero el anuncio que acepta México y, en empate, el que trae más texto
  const orden = [...filas].sort((x, y) => ORDEN[apertura(x.a.lugares, x.a.modalidad)] - ORDEN[apertura(y.a.lugares, y.a.modalidad)] || y.a.texto.length - x.a.texto.length);
  const { externo: _e, url: _u, postular: _p, ...base } = orden[0].a;
  const primero = <T>(leer: (a: Anuncio) => T, sirve: (v: T) => boolean): T => { const f = orden.find((x) => sirve(leer(x.a))); return leer((f ?? orden[0]).a); };
  const fechas = filas.map((f) => f.a.publicada).filter((x): x is number => x !== null);
  const iniciales = filas.map((f) => f.inicial ?? null).filter((x): x is number => x !== null);
  return {
    ...base, id: orden[0].grupo, primera: Math.min(...filas.map((f) => f.primera)), inicial: iniciales.length ? Math.min(...iniciales) : null,
    lugares: [...new Set(orden.flatMap((f) => f.a.lugares))], oculto: orden.map((f) => f.a.oculto).filter(Boolean).join('\n'),
    sueldo: primero((a) => a.sueldo, Boolean), sueldoTexto: primero((a) => a.sueldoTexto, Boolean), niveles: primero((a) => a.niveles, (n) => n.length > 0), contrato: primero((a) => a.contrato, Boolean),
    husos: primero((a) => a.husos, (h) => h.length > 0), postulantes: primero((a) => a.postulantes, (p) => p !== null), etiquetas: [...new Set(orden.flatMap((f) => f.a.etiquetas))].slice(0, 25),
    publicada: fechas.length ? Math.max(...fechas) : null,
    enlaces: orden.map((f): Enlace => {
      const s = fuentes.get(f.fuente);
      return { fuente: f.fuente, plataforma: s?.plataforma ?? 'manual', nombre: s?.nombre ?? '', credito: s?.credito ?? '', url: f.a.url, postular: f.a.postular, lugares: f.a.lugares, publicada: f.a.publicada };
    }),
  };
}

export function leerVacantes(bd: BD, fuentes: Map<string, Pick<Fuente, 'plataforma' | 'nombre' | 'credito'>>): Vacante[] {
  const grupos = new Map<string, Leida[]>();
  for (const f of bd.prepare('SELECT fuente, grupo, primera, publicada_inicial, datos FROM anuncio WHERE cerrada IS NULL').all() as unknown as Fila[]) {
    const x = { fuente: f.fuente, grupo: f.grupo, primera: f.primera, inicial: f.publicada_inicial, a: JSON.parse(f.datos) as Anuncio };
    const g = grupos.get(f.grupo);
    if (g) g.push(x); else grupos.set(f.grupo, [x]);
  }
  return [...grupos.values()].map((g) => unir(g, fuentes));
}
