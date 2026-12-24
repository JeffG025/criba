import { Falla, type Codigo } from '../comun/falla.ts';
import type { EstadoIa, MiPerfil, Preparada } from '../comun/nucleo.ts';
import type { Puerta } from '../comun/evaluar.ts';
import type { Postulacion, Respuesta } from '../comun/postulacion.ts';
import type { Escrito, Lectura } from '../comun/tareas.ts';
import type { Estado, Ficha, Pagina } from '../comun/tipos.ts';

export const DEMO = import.meta.env.VITE_DEMO === '1';
// En la demostración el mismo núcleo corre dentro del navegador, sin servidor
const local = DEMO ? import('./demo/index.ts') : null;

async function pedir<T>(ruta: string, metodo = 'GET', cuerpo?: unknown, signal?: AbortSignal): Promise<T> {
  if (local) return (await local).manejar(metodo, new URL(ruta, 'http://x'), cuerpo) as Promise<T>;
  let r: Response;
  try { r = await fetch(ruta, { method: metodo, signal, ...(cuerpo === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }) }); } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new Falla('sin-servidor'); }
  const d = await r.json().catch(() => null);
  if (r.ok && d) return d as T;
  throw d?.error ? new Falla(d.error as Codigo, r.status, d.dato) : new Falla('sin-servidor');
}

export interface Filtro { q: string; ver: string; plataforma: string; motivo: string }
export type EnLista = Omit<Postulacion, 'texto'>;
export const leerEstado = () => pedir<Estado>('/api/estado');
export const actualizar = () => pedir<Estado>('/api/actualizar', 'POST', {});
export const leerVacantes = (f: Filtro, pagina: number, signal?: AbortSignal) => pedir<Pagina>(`/api/vacantes?${new URLSearchParams({ ...f, pagina: String(pagina) })}`, 'GET', undefined, signal);
export const leerFicha = (id: string, signal?: AbortSignal) => pedir<Ficha>(`/api/vacantes/${id}`, 'GET', undefined, signal);
export const pegar = (d: Record<string, string>) => pedir<{ id: string }>('/api/pegar', 'POST', d);
export const quitar = (id: string) => pedir<object>(`/api/vacantes/${id}`, 'DELETE');
export const leerPerfil = () => pedir<MiPerfil>('/api/perfil');
export const guardarPerfil = (d: Pick<MiPerfil, 'perfil' | 'cvs'>) => pedir<MiPerfil>('/api/perfil', 'PUT', d);
export const borrarPerfil = () => pedir<MiPerfil>('/api/perfil', 'DELETE');
export const leerPuertas = () => pedir<Puerta[]>('/api/puertas');
export const leerPostulaciones = () => pedir<EnLista[]>('/api/postulaciones');
export const preparar = (id: string) => pedir<Preparada>('/api/postulaciones', 'POST', { id });
export const leerPostulacion = (id: string) => pedir<Preparada>(`/api/postulaciones/${id}`);
export type Cambios = Partial<Pick<Postulacion, 'estado' | 'idioma' | 'recordar' | 'notas' | 'hechos'>> & { carta?: string; respuestas?: Respuesta[] | null };
export const cambiar = (id: string, d: Cambios) => pedir<Preparada>(`/api/postulaciones/${id}`, 'PUT', d);
export const borrarPostulacion = (id: string) => pedir<object>(`/api/postulaciones/${id}`, 'DELETE');
export const permitirIa = (permiso: boolean) => pedir<EstadoIa>('/api/ia', 'PUT', { permiso });
export const segundaLectura = (id: string, idioma: string) => pedir<Lectura & { usadas: number }>('/api/ia/leer', 'POST', { id, idioma });
export const cartaIa = (id: string) => pedir<Escrito>('/api/ia/carta', 'POST', { id });
export const respuestaIa = (id: string, pregunta: string) => pedir<Escrito>('/api/ia/responder', 'POST', { id, pregunta });
