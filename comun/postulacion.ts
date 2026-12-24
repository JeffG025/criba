import { CLASES, type Clase } from './evaluar.ts';
import type { Idioma } from './perfil.ts';

export const ESTADOS = ['guardada', 'enviada', 'entrevista', 'oferta', 'rechazada'] as const;
export type EstadoPostulacion = (typeof ESTADOS)[number];
export interface Respuesta { pregunta: string; respuesta: string }
// Lleva su copia del anuncio para poder consultarla aunque lo cierren
export interface Postulacion {
  id: string;
  estado: EstadoPostulacion;
  historia: { estado: EstadoPostulacion; fecha: number }[];
  titulo: string;
  empresa: string;
  sitio: string;
  url: string;
  texto: string;
  idioma: Idioma;
  // Nivel que tenía al enviarla, para comparar con lo que pasó
  clase: Clase | null;
  recordar: string;
  notas: string;
  // Lo que la persona editó, por idioma; lo que falta se toma del borrador
  carta: Partial<Record<Idioma, string>>;
  respuestas: Partial<Record<Idioma, Respuesta[]>>;
  hechos: string[];
}

const DIA = 86400_000;
export const diaDe = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const cadena = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

// Aplica solo los cambios válidos; al enviarla propone preguntar en una semana
export function cambiarPostulacion(p: Postulacion, d: Record<string, unknown>, clase: Clase | null, ahora = Date.now()): Postulacion {
  const r = { ...p };
  if (ESTADOS.includes(d.estado as EstadoPostulacion) && d.estado !== p.estado) {
    r.estado = d.estado as EstadoPostulacion;
    r.historia = [...p.historia, { estado: r.estado, fecha: ahora }].slice(-40);
    if (r.estado === 'enviada') { r.clase = clase ?? p.clase; r.recordar = diaDe(ahora + 7 * DIA); }
    if (r.estado === 'rechazada' || r.estado === 'oferta') r.recordar = '';
  }
  if (typeof d.recordar === 'string' && /^(\d{4}-\d\d-\d\d)?$/.test(d.recordar)) r.recordar = d.recordar;
  if ('notas' in d) r.notas = cadena(d.notas, 5000);
  if (d.idioma === 'es' || d.idioma === 'en') r.idioma = d.idioma;
  if ('carta' in d) r.carta = { ...p.carta, [r.idioma]: cadena(d.carta, 8000) || undefined };
  if (Array.isArray(d.respuestas)) r.respuestas = { ...p.respuestas, [r.idioma]: d.respuestas.slice(0, 30).flatMap((x) => (x && typeof x === 'object' ? [{ pregunta: cadena((x as Respuesta).pregunta, 500), respuesta: cadena((x as Respuesta).respuesta, 3000) }] : [])) };
  if (d.respuestas === null) r.respuestas = { ...p.respuestas, [r.idioma]: undefined };
  if (Array.isArray(d.hechos)) r.hechos = d.hechos.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, 30);
  return r;
}

const llego = (p: Postulacion, e: EstadoPostulacion) => p.estado === e || p.historia.some((h) => h.estado === e);
const cuandoEnvio = (p: Postulacion) => p.historia.find((h) => h.estado === 'enviada')?.fecha ?? 0;
export interface Resultado { clase: Clase; enviadas: number; cerradas: number; respondieron: number }

// Cuenta como cerrada si hubo respuesta, rechazo o pasó un mes en silencio
export function resultados(todas: Postulacion[], ahora = Date.now()): Resultado[] {
  return CLASES.map((clase) => {
    const r = todas.filter((p) => p.clase === clase && llego(p, 'enviada'));
    const si = r.filter((p) => llego(p, 'entrevista') || llego(p, 'oferta'));
    return { clase, enviadas: r.length, respondieron: si.length, cerradas: r.filter((p) => si.includes(p) || p.estado === 'rechazada' || ahora - cuandoEnvio(p) > 30 * DIA).length };
  });
}

export const MINIMO = 8;
// Mueve la vara poco a poco: la sube si lo recomendado no recibe respuesta y la baja si lo de menos nivel sí la recibe
export function ajusteDe(r: Resultado[]): number {
  const de = (c: Clase) => r.find((x) => x.clase === c)!;
  const [alta, media, baja] = CLASES.map(de);
  const buenas = { cerradas: alta.cerradas + media.cerradas, respondieron: alta.respondieron + media.respondieron };
  if (baja.cerradas >= MINIMO && baja.respondieron / baja.cerradas >= 0.15) return -0.05;
  if (buenas.cerradas >= MINIMO && buenas.respondieron === 0) return 0.05;
  return 0;
}

// Recordatorio para el calendario del celular o la computadora
export function calendario(p: Postulacion, titulo: string): string {
  const limpio = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
  const dia = p.recordar.replaceAll('-', '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Criba//ES', 'BEGIN:VEVENT', `UID:${p.id}-${dia}@criba`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${dia}`, `SUMMARY:${limpio(titulo)}`, `DESCRIPTION:${limpio(p.url)}`,
    'BEGIN:VALARM', 'TRIGGER:PT9H', 'ACTION:DISPLAY', `DESCRIPTION:${limpio(titulo)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
