import { adaptar, type Adaptado } from './adaptar.ts';
import { buscar, type Leida } from './buscar.ts';
import { porMes, type Cambio } from './dinero.ts';
import { carta, respuestas } from './escribir.ts';
import { evaluar, persona, puertas, type Evaluacion, type Persona, type Puerta } from './evaluar.ts';
import { Falla } from './falla.ts';
import { apertura } from './lugar.ts';
import { limpiarCv, limpiarPerfil, type CV, type Idioma, type Perfil } from './perfil.ts';
import { ajusteDe, cambiarPostulacion, resultados, type EstadoPostulacion, type Postulacion, type Respuesta, type Resultado } from './postulacion.ts';
import { idiomaMaterial, type Analisis } from './requisitos.ts';
import { ESQUEMAS, instruccion, material, TAREAS, validarEscrito, validarLectura, type Escrito, type Ia, type Lectura, type Tarea } from './tareas.ts';
import type { Ficha, Vacante } from './tipos.ts';

// Almacén de clave y valor: SQLite en el servidor, el navegador en la demostración
export interface Datos { leer(clave: string): unknown; poner(clave: string, valor: unknown): void; quitar(clave: string): void; claves(prefijo: string): string[] }
export interface Contexto { datos: Datos; vacantes(): Vacante[]; analisis(v: Vacante, urge: boolean): Analisis | null; cambio(): Cambio; ia: Ia | null; topes?: { minuto: number; dia: number } }
export type Cvs = Partial<Record<Idioma, CV>>;
export interface EstadoIa { lista: boolean; modelo: string; permiso: boolean; usadas: number; tope: number }
export interface MiPerfil { perfil: Perfil | null; cvs: Cvs; resultados: Resultado[]; ajuste: number; ia: EstadoIa }
export interface Preparada { postulacion: Postulacion; ficha: Ficha | null; cv: Adaptado | null; idiomas: Idioma[]; borrador: { carta: string; respuestas: Respuesta[] } | null; entregar: Analisis['entregar'] }

// Huella corta de un texto, para no repetir preguntas a la IA
export function huella(s: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const ID = '([\\da-f]{12})';
const hoy = () => new Date().toISOString().slice(0, 10);

export function crearNucleo(c: Contexto) {
  const topes = c.topes ?? { minuto: 15, dia: 500 };
  const recientes: number[] = [];
  let gente: Persona | null | undefined;
  let guardadas: Map<string, Postulacion> | null = null;
  let lista: { de: Vacante[]; dia: string; cambio: Cambio; leidas: Leida[]; faltan: boolean } | null = null;

  const postulaciones = () => (guardadas ??= new Map(c.datos.claves('postulacion:').map((k) => { const p = c.datos.leer(k) as Postulacion; return [p.id, p]; })));
  const cvs = () => (c.datos.leer('cvs') ?? {}) as Cvs;
  const quien = (): Persona | null => {
    if (gente !== undefined) return gente;
    const p = c.datos.leer('perfil') as Perfil | null;
    return (gente = p ? persona(limpiarPerfil(p), cvs(), ajusteDe(resultados([...postulaciones().values()]))) : null);
  };
  const olvidar = () => { gente = undefined; lista = null; };

  // Evalúa todo una vez y lo reutiliza mientras no cambien el perfil, las vacantes ni el día
  function leidas(): Leida[] {
    const de = c.vacantes();
    const z = quien();
    if (lista && lista.de === de && !lista.faltan && lista.dia === hoy() && lista.cambio === c.cambio()) return lista.leidas;
    let faltan = false;
    const r = de.map((v): Leida => {
      const a = z && c.analisis(v, false);
      if (z && !a) faltan = true;
      return { v, e: a ? evaluar(v, a, z, c.cambio(), Date.now(), false) : null };
    });
    lista = { de, dia: hoy(), cambio: c.cambio(), leidas: r, faltan };
    return r;
  }

  const buscarla = (id: string) => c.vacantes().find((x) => x.id === id);
  function ficha(v: Vacante): Ficha {
    const a = c.analisis(v, true)!;
    const z = quien();
    const sueldo = v.sueldo ?? a.sueldo;
    const [MXN, USD] = sueldo ? [porMes(sueldo, 'MXN', c.cambio()), porMes(sueldo, 'USD', c.cambio())] : [null, null];
    return { ...v, sueldo, abre: apertura(v.lugares, v.modalidad), evaluacion: z && evaluar(v, a, z, c.cambio()), entregar: a.entregar, mes: MXN && USD ? { MXN, USD, fecha: c.cambio().fecha } : null, estado: postulaciones().get(v.id)?.estado ?? null };
  }

  // Si el anuncio ya no está en la lista se trabaja con la copia guardada
  const comoVacante = (p: Postulacion): Vacante => ({ id: p.id, titulo: p.titulo, empresa: p.empresa, texto: p.texto, oculto: '', lugares: [], modalidad: 'sin-dato', lugarIncompleto: false, paisEmpresa: '', husos: [], sueldo: null, sueldoTexto: '', niveles: [], contrato: '', etiquetas: [], postulantes: null, publicada: null, vence: null, primera: 0, inicial: null, enlaces: [] });
  const cvPara = (i: Idioma) => cvs()[i] ?? cvs()[i === 'es' ? 'en' : 'es'] ?? null;
  function preparar(p: Postulacion): Preparada {
    const v = buscarla(p.id);
    const a = c.analisis(v ?? comoVacante(p), true)!;
    const z = quien();
    const cv = cvPara(p.idioma);
    return { postulacion: p, ficha: v ? ficha(v) : null, cv: z && cv ? adaptar(cv, a, z) : null, idiomas: (['es', 'en'] as const).filter((i) => cvs()[i]), borrador: z && cv ? { carta: carta(p, cv, a, z, p.idioma), respuestas: respuestas(cv, a, z, p.idioma) } : null, entregar: a.entregar };
  }
  const guardar = (p: Postulacion) => { c.datos.poner(`postulacion:${p.id}`, p); postulaciones().set(p.id, p); olvidar(); return p; };

  const usoIa = () => { const u = c.datos.leer('ia:uso') as { dia: string; n: number } | null; return u?.dia === hoy() ? u.n : 0; };
  const estadoIa = (): EstadoIa => ({ lista: Boolean(c.ia), modelo: c.ia?.modelo ?? '', permiso: Boolean(c.datos.leer('ia:permiso')), usadas: usoIa(), tope: topes.dia });
  async function preguntar(t: Tarea, d: Record<string, unknown>, i: Idioma): Promise<Lectura | Escrito> {
    if (!c.ia) throw new Falla('ia-sin-clave', 409);
    if (!c.datos.leer('ia:permiso')) throw new Falla('ia-permiso', 409);
    const z = quien();
    const id = String(d.id ?? '');
    const p = postulaciones().get(id);
    const v = buscarla(id) ?? (p && comoVacante(p));
    if (!v) throw new Falla('no-existe', 404);
    const a = c.analisis(v, true)!;
    const lengua = t === 'leer' ? i : p?.idioma ?? idiomaMaterial(a.lengua);
    const cv = cvPara(lengua);
    if (!z || !cv) throw new Falla('sin-perfil', 409);
    const pregunta = typeof d.pregunta === 'string' ? d.pregunta.trim().slice(0, 600) : '';
    if (t === 'responder' && !pregunta) throw new Falla('peticion', 400);
    const m = { titulo: v.titulo, empresa: v.empresa, a, cv, z, borrador: t === 'carta' ? carta(v, cv, a, z, lengua) : undefined, pregunta: pregunta || undefined };
    const [sistema, texto] = [instruccion(t, lengua), material(m)];
    const clave = `ia:${t}:${huella(`${c.ia.modelo}\n${sistema}\n${texto}`)}`;
    const ya = c.datos.leer(clave);
    if (ya) return ya as Lectura | Escrito;
    const ahora = Date.now();
    while (recientes.length && ahora - recientes[0] > 60_000) recientes.shift();
    if (recientes.length >= topes.minuto) throw new Falla('ia-cuota', 429);
    if (usoIa() >= topes.dia) throw new Falla('ia-dia', 429);
    recientes.push(ahora);
    c.datos.poner('ia:uso', { dia: hoy(), n: usoIa() + 1 });
    const cruda = await c.ia.pedir(sistema, texto, ESQUEMAS[t]);
    const r = t === 'leer' ? validarLectura(cruda, `${v.titulo}\n${v.texto}`) : validarEscrito(cruda, m);
    if (!r) throw new Falla('ia-forma');
    c.datos.poner(clave, r);
    return r;
  }

  const miPerfil = (): MiPerfil => { const r = resultados([...postulaciones().values()]); return { perfil: quien()?.p ?? null, cvs: cvs(), resultados: r, ajuste: ajusteDe(r), ia: estadoIa() }; };

  async function manejar(metodo: string, ruta: string, params: URLSearchParams, d: Record<string, unknown> = {}): Promise<unknown> {
    const r = `${metodo} ${ruta}`;
    if (r === 'GET /api/vacantes') return buscar(leidas(), params, Boolean(quien()), new Map([...postulaciones()].map(([id, p]): [string, EstadoPostulacion] => [id, p.estado])));
    if (r === 'GET /api/perfil') return miPerfil();
    if (r === 'PUT /api/perfil') {
      const nuevos = (d.cvs ?? {}) as Record<string, unknown>;
      const listos: Cvs = {};
      for (const i of ['es', 'en'] as const) if (nuevos[i]) listos[i] = { ...limpiarCv(nuevos[i]), idioma: i };
      c.datos.poner('perfil', limpiarPerfil(d.perfil));
      c.datos.poner('cvs', listos);
      olvidar();
      return miPerfil();
    }
    if (r === 'DELETE /api/perfil') { for (const k of ['perfil', 'cvs', 'ia:permiso', ...c.datos.claves('ia:'), ...c.datos.claves('postulacion:')]) if (k !== 'ia:uso') c.datos.quitar(k); guardadas = null; olvidar(); return miPerfil(); }
    if (r === 'GET /api/puertas') {
      const z = quien();
      if (!z) return [];
      return puertas(leidas().flatMap(({ v, e }): { a: Analisis; e: Evaluacion }[] => { const a = e && !e.descartes.length ? c.analisis(v, false) : null; return a ? [{ a, e: e! }] : []; }), z) satisfies Puerta[];
    }
    if (r === 'GET /api/postulaciones') return [...postulaciones().values()].map(({ texto: _t, ...p }) => p);
    if (r === 'POST /api/postulaciones') {
      const v = buscarla(String(d.id ?? ''));
      if (!v) throw new Falla('no-existe', 404);
      const ya = postulaciones().get(v.id);
      if (ya) return preparar(ya);
      const [e] = v.enlaces;
      return preparar(guardar({ id: v.id, estado: 'guardada', historia: [{ estado: 'guardada', fecha: Date.now() }], titulo: v.titulo, empresa: v.empresa, sitio: e?.nombre || e?.credito || '', url: e?.postular || e?.url || '', texto: v.texto, idioma: idiomaMaterial(c.analisis(v, true)!.lengua), clase: null, recordar: '', notas: '', carta: {}, respuestas: {}, hechos: [] }));
    }
    const suya = new RegExp(`^/api/postulaciones/${ID}$`).exec(ruta)?.[1];
    if (suya) {
      const p = postulaciones().get(suya);
      if (!p) throw new Falla('no-existe', 404);
      if (metodo === 'GET') return preparar(p);
      if (metodo === 'DELETE') { c.datos.quitar(`postulacion:${suya}`); postulaciones().delete(suya); olvidar(); return {}; }
      if (metodo === 'PUT') { const v = buscarla(suya); return preparar(guardar(cambiarPostulacion(p, d, (v && ficha(v).evaluacion?.clase) ?? null))); }
    }
    const una = new RegExp(`^/api/vacantes/${ID}$`).exec(ruta)?.[1];
    if (una && metodo === 'GET') { const v = buscarla(una); if (!v) throw new Falla('no-existe', 404); return ficha(v); }
    if (r === 'PUT /api/ia') { if (d.permiso) c.datos.poner('ia:permiso', true); else c.datos.quitar('ia:permiso'); return estadoIa(); }
    const tarea = TAREAS.find((t) => ruta === `/api/ia/${t}`);
    if (tarea && metodo === 'POST') return { ...(await preguntar(tarea, d, d.idioma === 'en' ? 'en' : 'es')), usadas: usoIa() };
    throw new Falla('no-existe', 404);
  }
  return { manejar, olvidar };
}
export type Nucleo = ReturnType<typeof crearNucleo>;
