import { habilidad } from './habilidades.ts';
import type { Modalidad, Nivel } from './tipos.ts';

export type Idioma = 'es' | 'en';
export const DOMINIOS = ['basico', 'usado', 'fuerte'] as const;
export type Dominio = (typeof DOMINIOS)[number];
export const LENGUAS = ['es', 'en', 'pt', 'fr', 'de', 'it', 'nl', 'pl', 'ru', 'zh', 'ja', 'ko', 'ar', 'hi', 'he', 'sv', 'tr', 'uk', 'cs', 'ro'] as const;
export type Lengua = (typeof LENGUAS)[number];
export const GRADOS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'nativo'] as const;
export type Grado = (typeof GRADOS)[number];
export const PUESTOS = ['fullstack', 'backend', 'frontend', 'movil', 'ia', 'datos', 'devops', 'qa', 'soporte', 'seguridad', 'otro'] as const;
export type Puesto = (typeof PUESTOS)[number];

export interface Bloque { titulo: string; lado: string; sub: string; puntos: string[] }
export interface CV {
  idioma: Idioma;
  nombre: string;
  contacto: string;
  titular: string;
  resumen: string;
  habilidades: { grupo: string; texto: string }[];
  experiencia: Bloque[];
  proyectos: Bloque[];
  estudios: Bloque[];
  otros: Bloque[];
}

// Lo que se compara contra cada vacante; no lleva datos de contacto
export interface Perfil {
  habilidades: { id: string; dominio: Dominio; como?: string }[];
  lenguas: { lengua: Lengua; grado: Grado }[];
  meses: number;
  titulo: 'no' | 'cursando' | 'titulado';
  termina: string;
  puestos: Puesto[];
  desde: string;
  huso: number;
  horaMin: number;
  horaMax: number;
  modalidades: Modalidad[];
  // Qué descartar
  aniosTope: number;
  niveles: Nivel[];
  sueldoMin: number | null;
  // Para contestar preguntas de filtro: horas por semana antes de estar libre y tarifa por hora en dólares
  horas: number | null;
  tarifaMin: number | null;
  tarifaMax: number | null;
}

export const PERFIL_VACIO: Perfil = {
  habilidades: [], lenguas: [{ lengua: 'es', grado: 'nativo' }], meses: 0, titulo: 'no', termina: '', puestos: [], desde: '', huso: -6, horaMin: 6, horaMax: 23, modalidades: ['remoto', 'sin-dato'],
  aniosTope: 3, niveles: ['practicas', 'junior', 'medio'], sueldoMin: null, horas: null, tarifaMin: null, tarifaMax: null,
};

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const lista = <T>(v: unknown, max: number, leer: (x: Record<string, unknown>) => T | null): T[] => (Array.isArray(v) ? v.slice(0, max).flatMap((x) => { const r = x && typeof x === 'object' ? leer(x as Record<string, unknown>) : null; return r ? [r] : []; }) : []);
const entre = (v: unknown, min: number, max: number, si: number) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : si; };
const validos = <T extends string>(v: unknown, de: readonly T[]): T[] => (Array.isArray(v) ? de.filter((x) => v.includes(x)) : []);
const mes = (v: unknown) => (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : '');

const bloque = (o: Record<string, unknown>): Bloque | null => {
  const b = { titulo: texto(o.titulo, 300), lado: texto(o.lado, 300), sub: texto(o.sub, 300), puntos: (Array.isArray(o.puntos) ? o.puntos : []).map((p) => texto(p, 1200)).filter(Boolean).slice(0, 20) };
  return b.titulo || b.puntos.length ? b : null;
};
export function limpiarCv(v: unknown): CV {
  const o = (v ?? {}) as Record<string, unknown>;
  return {
    idioma: o.idioma === 'en' ? 'en' : 'es', nombre: texto(o.nombre, 120), contacto: texto(o.contacto, 400), titular: texto(o.titular, 300), resumen: texto(o.resumen, 2500),
    habilidades: lista(o.habilidades, 20, (h) => (texto(h.texto, 1000) ? { grupo: texto(h.grupo, 60), texto: texto(h.texto, 1000) } : null)),
    experiencia: lista(o.experiencia, 20, bloque), proyectos: lista(o.proyectos, 20, bloque), estudios: lista(o.estudios, 10, bloque), otros: lista(o.otros, 10, bloque),
  };
}

export function limpiarPerfil(v: unknown): Perfil {
  const o = (v ?? {}) as Record<string, unknown>;
  const vistas = new Set<string>();
  const niveles = validos<Nivel>(o.niveles, ['practicas', 'junior', 'medio', 'senior', 'lider']);
  const modalidades = validos<Modalidad>(o.modalidades, ['remoto', 'hibrido', 'presencial', 'sin-dato']);
  return {
    habilidades: lista(o.habilidades, 200, (h) => {
      const id = texto(h.id, 60);
      if (!(habilidad(id) || /^x:\S/.test(id)) || vistas.has(id.toLowerCase())) return null;
      vistas.add(id.toLowerCase());
      const como = texto(h.como, 40).trim();
      return { id, dominio: DOMINIOS.includes(h.dominio as Dominio) ? (h.dominio as Dominio) : 'usado', ...(como && { como }) };
    }),
    lenguas: lista(o.lenguas, 20, (l) => (LENGUAS.includes(l.lengua as Lengua) && GRADOS.includes(l.grado as Grado) ? { lengua: l.lengua as Lengua, grado: l.grado as Grado } : null)),
    meses: Math.round(entre(o.meses, 0, 600, 0)), titulo: o.titulo === 'titulado' || o.titulo === 'cursando' ? o.titulo : 'no', termina: mes(o.termina), puestos: validos(o.puestos, PUESTOS), desde: mes(o.desde),
    huso: entre(o.huso, -12, 14, -6), horaMin: entre(o.horaMin, 0, 23, 6), horaMax: entre(o.horaMax, 1, 24, 23),
    modalidades: modalidades.length ? modalidades : ['remoto', 'sin-dato'], aniosTope: entre(o.aniosTope, 0, 20, 3), niveles: niveles.length ? niveles : PERFIL_VACIO.niveles, sueldoMin: entre(o.sueldoMin, 0, 1e6, 0) || null, horas: entre(o.horas, 0, 80, 0) || null, tarifaMin: entre(o.tarifaMin, 0, 1000, 0) || null, tarifaMax: entre(o.tarifaMax, 0, 1000, 0) || null,
  };
}

// Quita nombre, correo, teléfono, enlaces y dirección antes de mandar algo a la IA
export function sinContacto(s: string, cv: Pick<CV, 'nombre' | 'contacto'>): string {
  let r = s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[enlace]').replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|app|dev|io|me|net|org|mx)(?:\/\S*)?(?=[\s,.;)]|$)/gi, '[enlace]')
    .replace(/(?<![\w-])\+?\(?\d[\d\s().-]{8,}\d(?![\w-])/g, (t) => (t.replace(/\D/g, '').length >= 10 ? '[teléfono]' : t));
  for (const p of cv.nombre.split(/\s+/).filter((x) => x.length > 2)) r = r.replace(new RegExp(`(?<![\\p{L}\\d])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'giu'), '[nombre]');
  return r.replace(/\[nombre\](?:\s+\[nombre\])+/g, '[nombre]');
}
