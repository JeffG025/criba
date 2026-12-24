import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMBIO_FIJO } from '../comun/dinero.ts';
import { leerCv, lineasDeTexto, proponer } from '../comun/leerCv.ts';
import { persona } from '../comun/evaluar.ts';
import { crearNucleo, type MiPerfil, type Preparada } from '../comun/nucleo.ts';
import { ajusteDe, calendario, cambiarPostulacion, diaDe, resultados, type Postulacion } from '../comun/postulacion.ts';
import { analizar } from '../comun/requisitos.ts';
import { validarEscrito, type Escrito, type Ia, type Lectura } from '../comun/tareas.ts';
import type { Ficha, Pagina, Vacante } from '../comun/tipos.ts';
import { abrirBd } from '../servidor/bd.ts';
import { crearCambio } from '../servidor/cambio.ts';
import { crearGemini, deEntorno } from '../servidor/ia.ts';
import { crearDatos, crearLector } from '../servidor/personal.ts';
import { crearRed } from '../servidor/red.ts';
import { CV_EN, CV_ES } from '../src/demo/cv.ts';
import { vacantesDemo } from '../src/demo/vacantes.ts';

const cvs = { es: leerCv(lineasDeTexto(CV_ES)), en: leerCv(lineasDeTexto(CV_EN)) };
const perfil = proponer([cvs.es, cvs.en]);
const PYTHON = 'de0000000001';
function armar(ia: Ia | null = null, topes?: { minuto: number; dia: number }) {
  const bd = abrirBd(':memory:');
  let vacantes: Vacante[] = vacantesDemo();
  const lector = crearLector(bd, () => vacantes);
  const nucleo = crearNucleo({ datos: crearDatos(bd), vacantes: () => vacantes, analisis: lector.analisis, cambio: () => CAMBIO_FIJO, ia, topes });
  const pedir = <T>(metodo: string, ruta: string, d?: Record<string, unknown>) => { const u = new URL(ruta, 'http://x'); return nucleo.manejar(metodo, u.pathname, u.searchParams, d) as Promise<T>; };
  return { bd, lector, pedir, poner: (v: Vacante[]) => { vacantes = v; }, listo: async () => { await lector.adelantar(); await pedir('PUT', '/api/perfil', { perfil, cvs }); } };
}

test('sin perfil separa por ubicación y con perfil por recomendación', async () => {
  const { pedir, lector } = armar();
  const antes = await pedir<Pagina>('GET', '/api/vacantes?ver=');
  assert.equal(antes.conPerfil, false);
  assert.equal(antes.vacantes[0].clase, null);
  await pedir('PUT', '/api/perfil', { perfil, cvs });
  const leyendo = await pedir<Pagina>('GET', '/api/vacantes?ver=');
  assert.equal(leyendo.porLeer, 24, 'los anuncios se leen aparte, sin trabar la respuesta');
  await lector.adelantar();
  const p = await pedir<Pagina>('GET', '/api/vacantes?ver=recomendadas');
  assert.equal(p.porLeer, 0);
  assert.equal(p.conteos.recomendadas + p.conteos.pocas + p.conteos.descartadas, 24);
  const orden = p.vacantes.map((v) => ['alta', 'media'].indexOf(v.clase!));
  assert.deepEqual(orden, [...orden].sort());
  const d = await pedir<Pagina>('GET', '/api/vacantes?ver=descartadas&motivo=pais');
  assert.ok(d.total >= 1 && d.vacantes.every((v) => v.motivo));
});

test('la ficha trae razones, sueldo al mes y se queja si no existe', async () => {
  const { pedir, listo } = armar();
  await listo();
  const f = await pedir<Ficha>('GET', `/api/vacantes/${PYTHON}`);
  assert.equal(f.evaluacion?.clase, 'alta');
  assert.equal(Math.round(f.mes!.MXN.min! / 100), 361);
  assert.deepEqual(f.entregar.map((e) => e.que).sort(), ['cv', 'github', 'prueba']);
  await assert.rejects(pedir('GET', '/api/vacantes/ffffffffffff'), { codigo: 'no-existe' });
  await assert.rejects(pedir('GET', '/api/nada'), { codigo: 'no-existe' });
});

test('guarda la postulación, propone seguimiento y sobrevive al cierre del anuncio', async () => {
  const { pedir, listo, poner } = armar();
  await listo();
  const p = await pedir<Preparada>('POST', '/api/postulaciones', { id: PYTHON });
  assert.equal(p.postulacion.idioma, 'en');
  assert.match(p.borrador!.carta, /Quetzal Cloud/);
  await pedir('PUT', `/api/postulaciones/${PYTHON}`, { carta: 'Mi carta', estado: 'enviada', estadoFalso: 1 });
  const r = await pedir<Preparada>('PUT', `/api/postulaciones/${PYTHON}`, { idioma: 'es' });
  assert.equal(r.postulacion.clase, 'alta');
  assert.equal(r.postulacion.recordar, diaDe(Date.now() + 7 * 86400_000));
  assert.deepEqual(r.postulacion.carta, { en: 'Mi carta' }, 'cambiar de idioma conserva lo editado');
  assert.match(r.borrador!.carta, /^Hola, equipo de Quetzal Cloud/);
  assert.equal((await pedir<Pagina>('GET', '/api/vacantes?ver=&q=quetzal')).vacantes[0].estado, 'enviada');
  poner([]);
  const sola = await pedir<Preparada>('GET', `/api/postulaciones/${PYTHON}`);
  assert.equal(sola.ficha, null);
  assert.ok(sola.cv && sola.postulacion.texto.includes('Django'));
  assert.equal((await pedir<object[]>('GET', '/api/postulaciones')).length, 1);
  await pedir('DELETE', `/api/postulaciones/${PYTHON}`);
  assert.equal((await pedir<object[]>('GET', '/api/postulaciones')).length, 0);
});

test('borrar mis datos no deja nada personal en la base', async () => {
  const { pedir, listo, bd } = armar();
  await listo();
  await pedir('POST', '/api/postulaciones', { id: PYTHON });
  await pedir('PUT', '/api/ia', { permiso: true });
  const m = await pedir<MiPerfil>('DELETE', '/api/perfil');
  assert.equal(m.perfil, null);
  assert.deepEqual(bd.prepare('SELECT clave FROM dato').all(), []);
});

test('aprende de los resultados solo cuando hay suficientes', () => {
  const dia = 86400_000;
  const una = (clase: 'alta' | 'baja', estado: 'enviada' | 'entrevista' | 'rechazada', hace = 2): Postulacion => ({ id: '', estado, historia: [{ estado: 'enviada', fecha: Date.now() - hace * dia }, { estado, fecha: Date.now() }], titulo: '', empresa: '', sitio: '', url: '', texto: '', idioma: 'es', clase, recordar: '', notas: '', carta: {}, respuestas: {}, hechos: [] });
  const varias = (n: number, ...a: Parameters<typeof una>) => Array.from({ length: n }, () => una(...a));
  assert.equal(ajusteDe(resultados(varias(7, 'alta', 'rechazada'))), 0);
  assert.equal(ajusteDe(resultados(varias(8, 'alta', 'rechazada'))), 0.05);
  assert.equal(ajusteDe(resultados([...varias(7, 'alta', 'rechazada'), una('alta', 'entrevista')])), 0);
  assert.equal(ajusteDe(resultados([...varias(6, 'baja', 'rechazada'), ...varias(2, 'baja', 'entrevista')])), -0.05);
  assert.equal(resultados(varias(3, 'alta', 'enviada'))[0].cerradas, 0, 'sin respuesta todavía no cuenta');
  assert.equal(resultados(varias(3, 'alta', 'enviada', 40))[0].cerradas, 3, 'un mes de silencio sí cuenta');
});

test('el recordatorio es un calendario válido y sin saltos coladas', () => {
  const p = cambiarPostulacion({ id: 'de01', recordar: '', historia: [], url: 'https://example.com/a,b' } as unknown as Postulacion, { recordar: '2027-01-05' }, null);
  const s = calendario(p, 'Seguir: A; B\nBEGIN:VEVENT');
  assert.match(s, /DTSTART;VALUE=DATE:20270105\r\n/);
  assert.equal(s.match(/^BEGIN:VEVENT/gm)?.length, 1);
  assert.ok(s.includes('SUMMARY:Seguir: A\\; B\\nBEGIN:VEVENT'));
});

test('la IA pide permiso, no recibe datos de contacto y no se le pregunta dos veces lo mismo', async () => {
  const vistos: string[] = [];
  const ia: Ia = { modelo: 'prueba', pedir: async (s, t) => { vistos.push(`${s}\n${t}`); return { resumen: 'Vale la pena.', preparar: 'Repasa SQL.', puntos: [{ frase: 'Django or Flask in a real project.', cumple: 'si', porque: 'Usa Django.' }, { frase: 'You must know COBOL.', cumple: 'no', porque: 'Inventada.' }] }; } };
  const { pedir, listo } = armar(ia);
  await listo();
  await assert.rejects(pedir('POST', '/api/ia/leer', { id: PYTHON }), { codigo: 'ia-permiso' });
  assert.equal(vistos.length, 0);
  await pedir('PUT', '/api/ia', { permiso: true });
  const r = await pedir<Lectura>('POST', '/api/ia/leer', { id: PYTHON });
  assert.deepEqual(r.puntos.map((p) => p.frase), ['Django or Flask in a real project.'], 'la cita inventada se descarta');
  await pedir('POST', '/api/ia/leer', { id: PYTHON });
  assert.equal(vistos.length, 1);
  assert.equal((r as Lectura & { usadas: number }).usadas, 1);
  assert.doesNotMatch(vistos[0], /Mariana|Solís|Duarte|@/);
  assert.equal((await pedir<MiPerfil>('GET', '/api/perfil')).ia.usadas, 1);
});

test('la IA no puede meter experiencia que no está en el CV', async () => {
  const ia: Ia = { modelo: 'prueba', pedir: async () => ({ texto: 'Hi Quetzal Cloud team,\n\nI built Ruta Libre with FastAPI. I have 9 years of experience with Kubernetes. I ship Flask services. I also know Django.\n\n[nombre]' }) };
  const { pedir, listo } = armar(ia);
  await listo();
  await pedir('PUT', '/api/ia', { permiso: true });
  await pedir('POST', '/api/postulaciones', { id: PYTHON });
  const r = await pedir<Escrito>('POST', '/api/ia/carta', { id: PYTHON });
  assert.equal(r.texto, 'Hi Quetzal Cloud team,\n\nI built Ruta Libre with FastAPI. I also know Django.\n\nMariana Solís Duarte');
  assert.equal(r.quitadas, 2, 'su CV dice FastAPI, no Flask');
});

test('la IA no convierte lo que pide el anuncio en experiencia propia', () => {
  const cv = leerCv(lineasDeTexto(CV_EN));
  const texto = '# Requirements\n• Java and Kubernetes.\n• Based in Mexico, with a reliable home office setup and stable internet connection.\n• Experience with MongoDB.';
  const v = { titulo: 'Java Developer', empresa: 'MongoDB', texto, oculto: '', husos: [] };
  const m = { titulo: v.titulo, empresa: v.empresa, a: analizar(v), cv, z: persona(proponer([cv]), { en: cv }), borrador: "Hi MongoDB team,\n\nI'm interested in the Java Developer role." };
  const deja = (s: string, pregunta?: string) => validarEscrito({ texto: s }, { ...m, pregunta })?.texto ?? '';
  for (const s of ["Hi MongoDB team,\n\nI'm interested in the [puesto] role.", 'I would like to join MongoDB.', 'I already work with Django.']) assert.equal(deja(s), s.replace('[puesto]', 'Java Developer'));
  for (const s of ['I work with Java daily.', 'I have experience with MongoDB.', 'I have a reliable home office setup.', 'I run Kubernetes in production.']) assert.equal(deja(s), '', s);
  assert.equal(deja('I have not used Kubernetes yet.', 'Do you know Kubernetes?'), 'I have not used Kubernetes yet.');
  assert.equal(deja('I have used Kubernetes for 5 years.', 'Do you have 5 years with Kubernetes?'), '');
});

test('la IA respeta los topes por minuto y por día, y falla con claridad', async () => {
  const ia: Ia = { modelo: 'prueba', pedir: async () => ({ texto: 'I use Django.' }) };
  const uno = armar(ia, { minuto: 2, dia: 500 });
  await uno.listo();
  await uno.pedir('PUT', '/api/ia', { permiso: true });
  for (const q of ['A?', 'B?']) await uno.pedir('POST', '/api/ia/responder', { id: PYTHON, pregunta: q });
  await assert.rejects(uno.pedir('POST', '/api/ia/responder', { id: PYTHON, pregunta: 'C?' }), { codigo: 'ia-cuota' });
  const dos = armar(ia, { minuto: 9, dia: 1 });
  await dos.listo();
  await dos.pedir('PUT', '/api/ia', { permiso: true });
  await dos.pedir('POST', '/api/ia/responder', { id: PYTHON, pregunta: 'A?' });
  await assert.rejects(dos.pedir('POST', '/api/ia/responder', { id: PYTHON, pregunta: 'B?' }), { codigo: 'ia-dia' });
  await assert.rejects(armar().pedir('POST', '/api/ia/leer', { id: PYTHON }), { codigo: 'ia-sin-clave' });
});

test('Gemini: manda la clave en la cabecera, reintenta y traduce sus errores', async () => {
  assert.equal(crearGemini(deEntorno({})), null);
  const cfg = { clave: 'k', modelo: 'm', base: 'https://gemini.test', esperaMs: 0 };
  const llamadas: [string, RequestInit][] = [];
  const con = (...r: Response[]) => crearGemini(cfg, (async (u: string, o: RequestInit) => { llamadas.push([u, o]); return r.shift()!; }) as unknown as typeof fetch)!;
  const bien = () => Response.json({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] });
  assert.deepEqual(await con(new Response('', { status: 503 }), bien()).pedir('s', 't', {}), { a: 1 });
  assert.ok(!llamadas[0][0].includes('k=') && (llamadas[0][1].headers as Record<string, string>)['x-goog-api-key'] === 'k');
  for (const [estado, codigo] of [[429, 'ia-cuota'], [403, 'ia-clave'], [404, 'ia-clave']] as const) await assert.rejects(con(new Response('', { status: estado })).pedir('s', 't', {}), { codigo });
  await assert.rejects(con(Response.json({ candidates: [] })).pedir('s', 't', {}), { codigo: 'ia-forma' });
});

test('el tipo de cambio se actualiza y, si falla, se queda el último', async () => {
  const bd = abrirBd(':memory:');
  const bueno = crearCambio(crearRed(bd, (async () => Response.json({ date: '2027-01-04', rates: { MXN: 19.5, EUR: 0.9 } })) as unknown as typeof fetch, async () => {}));
  await bueno.actualizar();
  assert.deepEqual(bueno.cambio(), { fecha: '2027-01-04', tasas: { USD: 1, MXN: 19.5, EUR: 0.9 } });
  const malo = crearCambio(crearRed(abrirBd(':memory:'), (async () => new Response('no', { status: 404 })) as unknown as typeof fetch, async () => {}));
  await malo.actualizar();
  assert.equal(malo.cambio(), CAMBIO_FIJO);
});

test('lo leído de cada anuncio se guarda y se vuelve a leer si cambia', async () => {
  const bd = abrirBd(':memory:');
  let v = vacantesDemo().slice(0, 2);
  const uno = crearLector(bd, () => v, 'v1');
  await uno.adelantar();
  assert.equal(bd.prepare('SELECT count(*) n FROM analisis').get()!.n, 2);
  assert.ok(crearLector(bd, () => v, 'v1').analisis(v[0], false), 'otra sesión lo reutiliza');
  assert.equal(crearLector(bd, () => v, 'v2').analisis({ ...v[0] }, false), null, 'código nuevo obliga a releer');
  v = [{ ...v[0], texto: v[0].texto.replace('• Docker.', '• Docker.\n• Kafka.') }];
  await uno.adelantar();
  assert.equal(bd.prepare('SELECT count(*) n FROM analisis').get()!.n, 1);
  assert.ok(uno.analisis(v[0], false)!.requisitos.some((q) => q.ids.includes('kafka')));
});
