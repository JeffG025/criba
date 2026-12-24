import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Falla } from '../comun/falla.ts';
import { caducar, guardar, leerVacantes } from '../servidor/almacen.ts';
import { abrirBd } from '../servidor/bd.ts';
import { buscar } from '../comun/buscar.ts';
import { anuncio, type Fuente } from '../servidor/fuentes/base.ts';
import { crearJunta } from '../servidor/juntar.ts';
import { pegar, quitarPegada, type Pegada } from '../servidor/pegar.ts';
import { crearRed, HORA } from '../servidor/red.ts';

const LARGO = 'We are looking for a backend engineer with strong Java and Spring Boot skills to join our remote team. '.repeat(3) + 'You will design APIs, review code, write tests and talk with customers every week. '.repeat(4);
const OTRO = 'Buscamos quien administre servidores Linux, redes, respaldos y monitoreo de la planta durante el turno nocturno. '.repeat(8);
const hacer = (externo: string, mas: Partial<Parameters<typeof anuncio>[0]> = {}) => anuncio({ externo, titulo: 'Backend Engineer', empresa: 'Acme Inc', html: LARGO, url: `https://ejemplo.test/${externo}`, lugares: ['US Only'], modalidad: 'remoto', publicada: Date.now(), ...mas });
const fuente = (clave: string, mas: Partial<Fuente> = {}): Fuente => ({ clave, plataforma: 'remoteok', nombre: clave, sitio: '', credito: clave, cada: 6, minimo: 1, completa: true, traer: async () => [], ...mas });
const mapa = new Map(['a', 'b'].map((c) => [c, fuente(c)]));
const sinEspera = async () => {};
const cadaVez = (...r: (() => Response)[]) => { let i = 0; return Object.assign(async () => r[Math.min(i++, r.length - 1)](), { veces: () => i }) as unknown as typeof fetch & { veces: () => number }; };

test('junta la misma vacante de dos sitios en una ficha con ambos enlaces', () => {
  const bd = abrirBd(':memory:');
  assert.equal(guardar(bd, mapa.get('a')!, [hacer('1')]).nuevas, 1);
  assert.equal(guardar(bd, mapa.get('b')!, [hacer('9', { titulo: 'Back-end Engineer (Remote)', empresa: 'ACME', lugares: ['LATAM'] })]).nuevas, 0);
  const v = leerVacantes(bd, mapa);
  assert.equal(v.length, 1);
  assert.deepEqual(v[0].enlaces.map((e) => e.fuente), ['b', 'a'], 'primero el enlace que acepta México');
  assert.deepEqual(v[0].lugares, ['LATAM', 'US Only']);
});

test('no junta puestos con el mismo nombre y otro contenido', () => {
  const bd = abrirBd(':memory:');
  guardar(bd, mapa.get('a')!, [hacer('1')]);
  guardar(bd, mapa.get('b')!, [hacer('2', { html: OTRO })]);
  assert.equal(leerVacantes(bd, mapa).length, 2);
});

test('sin empresa no se junta con nada', () => {
  const bd = abrirBd(':memory:');
  guardar(bd, mapa.get('a')!, [hacer('1', { empresa: '' })]);
  guardar(bd, mapa.get('b')!, [hacer('2', { empresa: '' })]);
  assert.equal(leerVacantes(bd, mapa).length, 2);
});

test('conserva la ficha al actualizar, cierra lo que ya no está y la reabre si vuelve', () => {
  const bd = abrirBd(':memory:');
  guardar(bd, mapa.get('a')!, [hacer('1'), hacer('2', { titulo: 'QA Engineer', html: OTRO })], 1000);
  const id = leerVacantes(bd, mapa).find((v) => v.titulo === 'Backend Engineer')!.id;
  assert.equal(guardar(bd, mapa.get('a')!, [hacer('1')], 2000).cerradas, 1);
  assert.deepEqual(leerVacantes(bd, mapa).map((v) => v.id), [id]);
  guardar(bd, mapa.get('a')!, [hacer('1'), hacer('2', { titulo: 'QA Engineer', html: OTRO })], 3000);
  assert.equal(leerVacantes(bd, mapa).length, 2);
});

test('una fuente parcial no cierra lo que falta, solo lo vencido', () => {
  const bd = abrirBd(':memory:');
  const parcial = { clave: 'a', completa: false };
  guardar(bd, parcial, [hacer('1', { vence: Date.now() - 1000 }), hacer('2', { titulo: 'QA Engineer', html: OTRO })]);
  assert.equal(guardar(bd, parcial, []).cerradas, 0);
  caducar(bd);
  assert.deepEqual(leerVacantes(bd, mapa).map((v) => v.titulo), ['QA Engineer']);
});

test('una fuente caída no tira a las demás ni borra lo guardado', async () => {
  const bd = abrirBd(':memory:');
  let falla = false;
  const a = fuente('a', { traer: async () => { if (falla) throw new Falla('caida', 502, '503'); return [hacer('1')]; } });
  const b = fuente('b', { traer: async () => [hacer('2', { titulo: 'QA Engineer', html: OTRO })] });
  const junta = crearJunta(bd, crearRed(bd), [a, b], []);
  await junta.actualizar(true);
  falla = true;
  await junta.actualizar(true);
  const e = junta.estado();
  assert.equal(e.vacantes, 2);
  assert.deepEqual(e.fuentes.map((f) => f.error), ['caida: 503', '']);
  assert.ok(e.fuentes[0].ultimaOk);
});

test('una respuesta vacía de golpe cuenta como falla', async () => {
  const bd = abrirBd(':memory:');
  let n = 7;
  const junta = crearJunta(bd, crearRed(bd), [fuente('a', { traer: async () => Array.from({ length: n }, (_, i) => hacer(String(i), { titulo: `Java Engineer team${i}` })) })], []);
  await junta.actualizar(true);
  n = 0;
  await junta.actualizar(true);
  assert.equal(junta.estado().fuentes[0].error, 'vacia');
  assert.equal(junta.vacantes().length, 7);
});

test('solo actualiza sola la fuente a la que ya le toca', async () => {
  const bd = abrirBd(':memory:');
  let veces = 0;
  const junta = crearJunta(bd, crearRed(bd), [fuente('a', { traer: async () => { veces++; return []; } })], []);
  await junta.actualizar(false);
  await junta.actualizar(false);
  assert.equal(veces, 1);
  bd.prepare('UPDATE fuente SET ultima_ok = ?').run(Date.now() - 7 * HORA);
  await junta.actualizar(false);
  assert.equal(veces, 2);
});

test('reintenta los errores pasajeros y no los definitivos', async () => {
  const pasajero = cadaVez(() => new Response('', { status: 503 }), () => new Response('', { status: 429, headers: { 'retry-after': '1' } }), () => new Response('listo'));
  assert.equal(await crearRed(abrirBd(':memory:'), pasajero, sinEspera).pedir('https://x.test/a', 0), 'listo');
  assert.equal(pasajero.veces(), 3);
  const fijo = cadaVez(() => new Response('', { status: 403 }));
  await assert.rejects(crearRed(abrirBd(':memory:'), fijo, sinEspera).pedir('https://x.test/a', 0), { codigo: 'rechazo', dato: '403' });
  assert.equal(fijo.veces(), 1);
  const lejano = cadaVez(() => new Response('', { status: 429, headers: { 'retry-after': '3600' } }));
  await assert.rejects(crearRed(abrirBd(':memory:'), lejano, sinEspera).pedir('https://x.test/a', 0), { codigo: 'limite' });
  assert.equal(lejano.veces(), 1);
});

test('usa la copia guardada dentro del mínimo y aprovecha el 304', async () => {
  const cabeceras: (string | null)[] = [];
  const buscarla = (async (_u: string, o: RequestInit) => {
    const e = new Headers(o.headers).get('if-none-match');
    cabeceras.push(e);
    return e ? new Response(null, { status: 304 }) : new Response('cuerpo', { headers: { etag: '"v1"' } });
  }) as unknown as typeof fetch;
  const red = crearRed(abrirBd(':memory:'), buscarla, sinEspera);
  assert.equal(await red.pedir('https://x.test/a', HORA), 'cuerpo');
  assert.equal(await red.pedir('https://x.test/a', HORA), 'cuerpo');
  assert.equal(cabeceras.length, 1);
  assert.equal(await red.pedir('https://x.test/a', 0), 'cuerpo');
  assert.deepEqual(cabeceras, [null, '"v1"']);
});

const pegada = (p: Partial<Pegada>): Pegada => ({ url: '', texto: '', titulo: '', empresa: '', lugar: '', modalidad: 'sin-dato', ...p });
test('pega una vacante por texto y nunca abre LinkedIn', async () => {
  const bd = abrirBd(':memory:');
  const nadie = cadaVez(() => new Response('no'));
  const red = crearRed(bd, nadie, sinEspera);
  await assert.rejects(pegar(bd, red, pegada({ url: 'https://www.linkedin.com/jobs/view/123' })), { codigo: 'enlace-sin-lectura', dato: 'linkedin.com' });
  await assert.rejects(pegar(bd, red, pegada({ texto: 'corto', titulo: 'x' })), { codigo: 'texto-corto' });
  await assert.rejects(pegar(bd, red, pegada({ url: 'javascript:alert(1)', texto: LARGO, titulo: 'x' })), { codigo: 'enlace' });
  const id = await pegar(bd, red, pegada({ url: 'https://www.linkedin.com/jobs/view/123', texto: LARGO, titulo: 'Java Developer', empresa: 'Acme' }));
  assert.equal(nadie.veces(), 0);
  assert.equal(leerVacantes(bd, mapa)[0].id, id);
  assert.equal(await pegar(bd, red, pegada({ url: 'https://www.linkedin.com/jobs/view/123/?trk=x' })), id, 'el mismo enlace lleva a la misma ficha');
  quitarPegada(bd, id);
  assert.equal(leerVacantes(bd, mapa).length, 0);
});

test('pega por enlace desde una plataforma con API', async () => {
  const bd = abrirBd(':memory:');
  const lever = cadaVez(() => Response.json({ id: 'x', text: 'Java Engineer', hostedUrl: 'https://jobs.lever.co/acme/x', applyUrl: 'https://jobs.lever.co/acme/x/apply', createdAt: 1, workplaceType: 'remote', description: `<p>${LARGO}</p>`, categories: { location: 'Mexico' } }));
  await pegar(bd, crearRed(bd, lever, sinEspera), pegada({ url: 'https://jobs.lever.co/acme/x' }));
  const v = leerVacantes(bd, mapa)[0];
  assert.deepEqual([v.titulo, v.empresa, v.modalidad, v.lugares], ['Java Engineer', 'Acme', 'remoto', ['Mexico']]);
  const cerrada = cadaVez(() => new Response('', { status: 404 }));
  await assert.rejects(pegar(bd, crearRed(bd, cerrada, sinEspera), pegada({ url: 'https://jobs.lever.co/acme/y' })), { codigo: 'enlace-cerrada' });
});

test('busca por palabras sin acentos, por sitio y por ubicación', () => {
  const bd = abrirBd(':memory:');
  guardar(bd, mapa.get('a')!, [hacer('1', { publicada: 1 }), hacer('2', { titulo: 'Técnico de Redes', html: OTRO, lugares: ['México'], publicada: 2 })]);
  const v = leerVacantes(bd, mapa);
  const con = (q: string) => buscar(v.map((x) => ({ v: x, e: null })), new URLSearchParams(q), false);
  assert.deepEqual(con('').vacantes.map((x) => x.titulo), ['Técnico de Redes', 'Backend Engineer']);
  assert.equal(con('q=tecnico+linux').total, 1);
  assert.equal(con('q=spring+cobol').total, 0);
  assert.equal(con('ver=si').total, 1);
  assert.equal(con('plataforma=lever').total, 0);
  assert.ok(!('texto' in con('').vacantes[0]));
});
