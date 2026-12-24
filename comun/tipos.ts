import type { PorMes } from './dinero.ts';
import type { Clase, Evaluacion, Motivo } from './evaluar.ts';
import type { EstadoPostulacion } from './postulacion.ts';
import type { Analisis } from './requisitos.ts';

export const PLATAFORMAS = ['himalayas', 'getonboard', 'remoteok', 'remotive', 'jobicy', 'wwr', 'arbeitnow', 'greenhouse', 'lever', 'ashby', 'manual'] as const;
export type Plataforma = (typeof PLATAFORMAS)[number];
export type Modalidad = 'remoto' | 'hibrido' | 'presencial' | 'sin-dato';
export type Nivel = 'practicas' | 'junior' | 'medio' | 'senior' | 'lider';
export type Periodo = 'hora' | 'dia' | 'semana' | 'mes' | 'anio';

export interface Sueldo {
  min: number | null;
  max: number | null;
  moneda: string;
  periodo: Periodo;
}

// Lo que entrega cada conector, siempre con la misma forma
export interface Anuncio {
  externo: string;
  titulo: string;
  empresa: string;
  texto: string;
  oculto: string;
  lugares: string[];
  modalidad: Modalidad;
  // La fuente dice "remoto solo en ciertos países" pero no cuáles
  lugarIncompleto: boolean;
  paisEmpresa: string;
  husos: number[];
  sueldo: Sueldo | null;
  sueldoTexto: string;
  niveles: Nivel[];
  contrato: string;
  etiquetas: string[];
  postulantes: number | null;
  publicada: number | null;
  vence: number | null;
  url: string;
  postular: string;
}

export interface Enlace {
  fuente: string;
  plataforma: Plataforma;
  nombre: string;
  credito: string;
  url: string;
  postular: string;
  lugares: string[];
  publicada: number | null;
}

// Una ficha por vacante, aunque venga de varios sitios
export interface Vacante extends Omit<Anuncio, 'externo' | 'url' | 'postular'> {
  id: string;
  primera: number;
  // Fecha con la que apareció la primera vez, para notar cuando la republican
  inicial: number | null;
  enlaces: Enlace[];
}
export type Apertura = 'si' | 'duda' | 'no';
export interface Resumen extends Omit<Vacante, 'texto' | 'oculto' | 'husos'> { abre: Apertura; clase: Clase | null; motivo: Motivo | null; estado: EstadoPostulacion | null }
export interface Ficha extends Vacante { abre: Apertura; evaluacion: Evaluacion | null; entregar: Analisis['entregar']; mes: { MXN: PorMes; USD: PorMes; fecha: string } | null; estado: EstadoPostulacion | null }

export interface EstadoFuente {
  clave: string;
  plataforma: Plataforma;
  nombre: string;
  sitio: string;
  credito: string;
  abiertas: number;
  ultimaOk: number | null;
  ultimoIntento: number | null;
  error: string;
}

export interface Estado {
  fuentes: EstadoFuente[];
  avance: { hechas: number; total: number } | null;
  anuncios: number;
  vacantes: number;
  repetidas: number;
  nuevas: number;
}

export interface Pagina {
  total: number;
  pagina: number;
  paginas: number;
  // Cuántas caen en cada filtro con la misma búsqueda
  conteos: Record<string, number>;
  motivos: { motivo: Motivo; n: number }[];
  conPerfil: boolean;
  porLeer: number;
  vacantes: Resumen[];
}
