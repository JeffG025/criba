import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { Falla } from '../comun/falla.ts';
import { crearNucleo } from '../comun/nucleo.ts';
import type { Modalidad } from '../comun/tipos.ts';
import { abrirBd } from './bd.ts';
import { crearCambio } from './cambio.ts';
import { FUENTES } from './fuentes/index.ts';
import { crearGemini, deEntorno } from './ia.ts';
import { crearJunta } from './juntar.ts';
import { pegar, quitarPegada } from './pegar.ts';
import { crearDatos, crearLector } from './personal.ts';
import { crearRed } from './red.ts';

const PUERTO = Number(process.env.PUERTO ?? 5201);
// Solo esta computadora, salvo dentro de Docker
const ANFITRION = process.env.ANFITRION ?? '127.0.0.1';
const RAIZ = join(import.meta.dirname, '..', 'dist');
const TOPE = 512 * 1024;
const TERMINOS = ['java', 'spring boot', 'react', 'node', 'full stack', 'backend', 'junior developer'];
const TIPOS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

const bd = abrirBd(process.env.CRIBA_BD ?? join(import.meta.dirname, '..', 'datos', 'criba.db'));
const red = crearRed(bd);
const junta = crearJunta(bd, red, FUENTES, TERMINOS);
const lector = crearLector(bd, junta.vacantes);
const cambio = crearCambio(red);
const nucleo = crearNucleo({ datos: crearDatos(bd), vacantes: junta.vacantes, analisis: lector.analisis, cambio: cambio.cambio, ia: crearGemini(deEntorno(process.env)) });

async function leerJson(q: IncomingMessage): Promise<Record<string, unknown>> {
  // Solo JSON: así otra página abierta en el navegador no puede mandar órdenes
  if (!q.headers['content-type']?.startsWith('application/json')) throw new Falla('peticion', 415);
  const partes: Buffer[] = [];
  let total = 0;
  for await (const p of q) {
    total += p.length;
    if (total > TOPE) throw new Falla('larga', 413);
    partes.push(p);
  }
  try { return JSON.parse(Buffer.concat(partes).toString('utf8')) ?? {}; } catch { throw new Falla('peticion', 400); }
}
const cadena = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function api(url: URL, q: IncomingMessage): Promise<unknown> {
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host ?? '')) throw new Falla('no-existe', 404);
  const ruta = `${q.method} ${url.pathname}`;
  if (ruta === 'GET /api/estado') return junta.estado();
  if (ruta === 'POST /api/actualizar') { await leerJson(q); void junta.actualizar(true); return junta.estado(); }
  if (ruta === 'POST /api/pegar') {
    const d = await leerJson(q);
    const modalidad: Modalidad = ['remoto', 'hibrido', 'presencial'].includes(d.modalidad as string) ? (d.modalidad as Modalidad) : 'sin-dato';
    const id = await pegar(bd, red, { url: cadena(d.url, 2000), texto: cadena(d.texto, 60_000), titulo: cadena(d.titulo, 200), empresa: cadena(d.empresa, 200), lugar: cadena(d.lugar, 300), modalidad });
    junta.olvidar();
    return { id };
  }
  const id = /^\/api\/vacantes\/([\da-f]{12})$/.exec(url.pathname)?.[1];
  if (id && q.method === 'DELETE') { quitarPegada(bd, id); junta.olvidar(); return {}; }
  return nucleo.manejar(q.method ?? 'GET', url.pathname, url.searchParams, q.method === 'POST' || q.method === 'PUT' ? await leerJson(q) : {});
}

async function estatico(ruta: string, r: ServerResponse) {
  const archivo = normalize(join(RAIZ, ruta === '/' ? 'index.html' : decodeURIComponent(ruta)));
  if (!archivo.startsWith(RAIZ + sep)) { r.writeHead(404).end(); return; }
  try {
    const datos = await readFile(archivo);
    r.writeHead(200, { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream' }).end(datos);
  } catch { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado. ¿Ya corriste pnpm build?'); }
}

createServer(async (q, r) => {
  const responder = (estado: number, v: unknown) => r.writeHead(estado, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(v));
  try {
    const url = new URL(q.url ?? '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) { await estatico(url.pathname, r); return; }
    responder(200, await api(url, q));
  } catch (e) {
    if (!(e instanceof Falla)) console.error(e);
    const f = e instanceof Falla ? e : new Falla('servidor', 500);
    responder(f.estado, { error: f.codigo, dato: f.dato });
  }
}).listen(PUERTO, ANFITRION, () => { console.log(`Criba en http://localhost:${PUERTO}`); junta.programar(); cambio.programar(); void lector.adelantar(); });
