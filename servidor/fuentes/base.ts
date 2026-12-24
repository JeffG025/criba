import { Falla } from '../../comun/falla.ts';
import { nivelesDe } from '../../comun/puesto.ts';
import { aTexto, decodificar, repararLetras } from '../../comun/texto.ts';
import type { Anuncio, Plataforma, Sueldo } from '../../comun/tipos.ts';
import { HORA, type Red } from '../red.ts';

export interface Contexto {
  red: Red;
  terminos: string[];
}

export interface Fuente {
  clave: string;
  plataforma: Plataforma;
  nombre: string;
  sitio: string;
  credito: string;
  // Horas entre actualizaciones programadas y mínimo que se respeta aunque se pida a mano
  cada: number;
  minimo: number;
  // Trae todo lo abierto: lo que ya no aparece se da por cerrado
  completa: boolean;
  traer(c: Contexto): Promise<Anuncio[]>;
}

type Crudo = Partial<Omit<Anuncio, 'texto' | 'oculto'>> & { externo: string; titulo: string; empresa: string; html: string; url: string };

export function anuncio({ html, ...a }: Crudo): Anuncio {
  const linea = (s: string) => decodificar(repararLetras(s)).replace(/\s+/g, ' ').trim();
  const titulo = linea(a.titulo);
  // Manda el título; la fuente solo cuando el título calla, y su "líder" se toma como senior
  const vistos = nivelesDe(titulo);
  const niveles = vistos.length ? vistos : [...new Set((a.niveles ?? []).map((n) => (n === 'lider' ? 'senior' : n)))];
  return {
    lugarIncompleto: false, modalidad: 'sin-dato', paisEmpresa: '', husos: [], sueldo: null, sueldoTexto: '', contrato: '', postulantes: null, publicada: null, vence: null,
    ...a, ...aTexto(html), titulo, empresa: linea(a.empresa), lugares: [...new Set((a.lugares ?? []).map(linea).filter(Boolean))], etiquetas: [...new Set((a.etiquetas ?? []).map(linea).filter(Boolean))].slice(0, 25),
    niveles, postular: a.postular || a.url,
  };
}

export function sueldo(min: unknown, max: unknown, moneda: unknown, periodo: Sueldo['periodo']): Sueldo | null {
  const n = (v: unknown) => (Number(v) > 0 ? Number(v) : null);
  return n(min) || n(max) ? { min: n(min), max: n(max), moneda: String(moneda || 'USD').toUpperCase(), periodo } : null;
}

export const fecha = (v: unknown): number | null => {
  const n = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v ?? ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export async function json<T>(c: Contexto, url: string, horas: number): Promise<T> {
  const s = await c.red.pedir(url, horas * HORA);
  try { return JSON.parse(s) as T; } catch { throw new Falla('forma'); }
}

export function lista<T>(v: unknown): T[] {
  if (!Array.isArray(v)) throw new Falla('forma');
  return v as T[];
}

// Convierte cada elemento por separado: uno roto no tira a los demás
export function convertir<T>(crudos: T[], paso: (x: T) => Anuncio | null): Anuncio[] {
  const r: Anuncio[] = [];
  let rotos = 0;
  for (const x of crudos) try { const a = paso(x); if (a?.titulo && a.externo && /^https?:\/\//.test(a.url)) r.push(a); } catch { rotos++; }
  if (rotos && !r.length) throw new Falla('forma');
  return r;
}
