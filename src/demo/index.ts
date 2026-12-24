import { CAMBIO_FIJO } from '../../comun/dinero.ts';
import { Falla } from '../../comun/falla.ts';
import { leerCv, lineasDeTexto, proponer } from '../../comun/leerCv.ts';
import { crearNucleo, huella, type Datos } from '../../comun/nucleo.ts';
import { nivelesDe } from '../../comun/puesto.ts';
import { analizar, type Analisis } from '../../comun/requisitos.ts';
import { ordenarLineas, repararLetras } from '../../comun/texto.ts';
import type { Estado, Modalidad, Vacante } from '../../comun/tipos.ts';
import { CV_EN, CV_ES } from './cv.ts';
import { BOLSAS, vacantesDemo } from './vacantes.ts';

const CLAVE = 'criba-demo';
const inicial = (): Record<string, unknown> => {
  const cvs = { es: leerCv(lineasDeTexto(CV_ES)), en: leerCv(lineasDeTexto(CV_EN)) };
  return { cvs, perfil: { ...proponer([cvs.es, cvs.en]), tarifaMin: 12, tarifaMax: 18 } };
};
const leer = (): Record<string, unknown> => { try { return JSON.parse(localStorage.getItem(CLAVE) ?? '') as Record<string, unknown>; } catch { return inicial(); } };
let todo = leer();
const anotar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(todo)); } catch { /* sin permiso: dura hasta cerrar */ } };
const datos: Datos = {
  leer: (k) => structuredClone(todo[k]) ?? null,
  poner: (k, v) => { todo = { ...todo, [k]: v }; anotar(); },
  quitar: (k) => { const { [k]: _q, ...r } = todo; todo = r; anotar(); },
  claves: (p) => Object.keys(todo).filter((k) => k.startsWith(p)),
};

let vacantes: Vacante[] = [...((datos.leer('pegadas') as Vacante[] | null) ?? []), ...vacantesDemo()];
const analisis = new Map<string, Analisis>();
const nucleo = crearNucleo({
  datos, vacantes: () => vacantes, cambio: () => CAMBIO_FIJO, ia: null,
  analisis: (v) => { let a = analisis.get(v.id); if (!a) analisis.set(v.id, (a = analizar(v))); return a; },
});
const estado = (): Estado => ({
  fuentes: BOLSAS.map((b) => ({ ...b, credito: b.nombre, abiertas: vacantes.filter((v) => v.enlaces.some((e) => e.fuente === b.clave)).length, ultimaOk: Date.now() - 3600_000, ultimoIntento: null, error: '' })),
  avance: null, anuncios: vacantes.reduce((n, v) => n + v.enlaces.length, 0), vacantes: vacantes.length, repetidas: 0, nuevas: 0,
});

function pegar(d: Record<string, string>): { id: string } {
  const texto = ordenarLineas(repararLetras(d.texto ?? ''));
  if (texto.length < 80) throw new Falla('texto-corto', 400);
  if (!d.titulo?.trim()) throw new Falla('falta-titulo', 400);
  const id = `da${[...huella(`${d.titulo}${texto}`)].map((c) => c.charCodeAt(0).toString(16)).join('').slice(0, 10)}`;
  const url = /^https?:\/\//.test(d.url ?? '') ? d.url : '';
  const v: Vacante = { id, titulo: d.titulo.trim(), empresa: d.empresa?.trim() ?? '', texto, oculto: '', lugares: d.lugar ? [d.lugar.trim()] : [], modalidad: d.modalidad as Modalidad, lugarIncompleto: false, paisEmpresa: '', husos: [], sueldo: null, sueldoTexto: '', niveles: nivelesDe(d.titulo), contrato: '', etiquetas: [], postulantes: null, publicada: null, vence: null, primera: Date.now(), inicial: null, enlaces: [{ fuente: 'manual', plataforma: 'manual', nombre: '', credito: '', url, postular: url, lugares: [], publicada: null }] };
  const pegadas = [v, ...((datos.leer('pegadas') as Vacante[] | null) ?? []).filter((x) => x.id !== id)];
  datos.poner('pegadas', pegadas);
  vacantes = [...pegadas, ...vacantesDemo()];
  return { id };
}

export async function manejar(metodo: string, url: URL, cuerpo: unknown): Promise<unknown> {
  const d = (cuerpo ?? {}) as Record<string, string>;
  const ruta = `${metodo} ${url.pathname}`;
  if (ruta === 'GET /api/estado' || ruta === 'POST /api/actualizar') return estado();
  if (ruta === 'POST /api/pegar') return pegar(d);
  const id = /^\/api\/vacantes\/([\da-f]{12})$/.exec(url.pathname)?.[1];
  if (id && metodo === 'DELETE') { datos.poner('pegadas', ((datos.leer('pegadas') as Vacante[] | null) ?? []).filter((x) => x.id !== id)); vacantes = vacantes.filter((x) => x.id !== id); return {}; }
  return structuredClone(await nucleo.manejar(metodo, url.pathname, url.searchParams, d));
}
