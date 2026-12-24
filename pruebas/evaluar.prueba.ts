import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adaptar, resaltado, textoDeCv } from '../comun/adaptar.ts';
import { CAMBIO_FIJO, porMes } from '../comun/dinero.ts';
import { carta, puestoLimpio, respuestas } from '../comun/escribir.ts';
import { evaluar, horasJuntas, persona, puertas } from '../comun/evaluar.ts';
import { tituloDeFuera } from '../comun/lugar.ts';
import { esGrupo, habilidadesEn, parteDe } from '../comun/habilidades.ts';
import { leerCv, lineasDeTexto, proponer } from '../comun/leerCv.ts';
import { analizar, sueldoEn } from '../comun/requisitos.ts';
import type { Vacante } from '../comun/tipos.ts';
import { CV_EN, CV_ES } from '../src/demo/cv.ts';
import { vacantesDemo } from '../src/demo/vacantes.ts';

const HOY = new Date(2026, 11, 24);
const cvs = { es: leerCv(lineasDeTexto(CV_ES)), en: leerCv(lineasDeTexto(CV_EN)) };
const perfil = proponer([cvs.es, cvs.en], HOY);
const z = persona(perfil, cvs);
const V = vacantesDemo(HOY.getTime());
const de = (titulo: string, mas: Partial<Vacante> = {}) => ({ ...V.find((v) => v.titulo.startsWith(titulo))!, ...mas });
const ver = (v: Vacante, quien = z) => evaluar(v, analizar(v), quien, CAMBIO_FIJO, HOY.getTime());
const base = de('Junior Python');
const con = (texto: string, mas: Partial<Vacante> = {}) => ver({ ...base, texto, ...mas });

test('descarta cada imposible con su motivo y la frase que lo dice', () => {
  const casos: [string, string, RegExp][] = [
    ['Full Stack Developer', 'pais', /authorized to work in the United States/], ['Python Engineer', 'anios', /7\+ years/], ['Junior Webentwickler', 'texto-idioma', /^$/], ['Junior Developer, German', 'idioma', /Fluent German/],
    ['Desarrollador(a) Python', 'modalidad', /Ciudad de México/], ['Software Engineering Intern', 'estudiante', /currently enrolled/], ['Overnight', 'horario', /India time/], ['Senior Backend', 'nivel', /Senior/],
  ];
  for (const [titulo, tema, frase] of casos) {
    const d = ver(de(titulo)).descartes.find((x) => x.tema === tema);
    assert.ok(d, `${titulo}: falta ${tema}`);
    assert.match(d.frase, frase);
  }
  const barata = ver(base, persona({ ...perfil, sueldoMin: 5000 }, cvs));
  assert.deepEqual(barata.descartes.map((d) => d.tema), ['sueldo']);
});

test('toda cita sale tal cual del anuncio', () => {
  for (const v of V) {
    const e = ver(v);
    const todo = `${v.titulo}\n${v.texto}\n${v.oculto}\n${v.lugares.join(', ')}`;
    for (const p of [...e.cumple, ...e.falta, ...e.dudoso, ...e.descartes, ...e.alertas]) for (const s of p.frase.split('…').map((x) => x.trim()).filter(Boolean)) assert.ok(todo.includes(s), `${v.titulo}: "${s}"`);
  }
});

test('ordena bien: lo parecido arriba, lo ajeno abajo', () => {
  assert.equal(ver(base).clase, 'alta');
  assert.equal(ver(de('Desarrollador(a) Full Stack')).clase, 'alta');
  assert.equal(ver(de('Backend Engineer')).clase, 'media', 'le faltan casi un año y AWS');
  assert.equal(ver(de('Software Engineer')).clase, 'baja', 'el corazón es Java');
});

test('separa lo obligatorio de lo opcional y reconoce lo parecido', () => {
  const e = ver(base);
  assert.deepEqual(e.falta, []);
  assert.ok(e.cumple.some((p) => p.ids?.includes('docker') && p.opcional));
  const m = con('# Requirements\n• MySQL in production.\n• Python.\n• Django.\n• React.');
  assert.equal(m.dudoso.find((p) => p.ids?.includes('mysql'))?.cercana, 'postgresql');
  const uno = con('# Requirements\n• Django or Rails.\n• Python.\n• SQL.');
  assert.deepEqual(uno.falta, [], 'basta una de las dos');
});

test('lo parecido no cuenta como cumplido: JSP no es Thymeleaf ni OIDC es tener roles', () => {
  const java = persona({ ...perfil, habilidades: ['java', 'springboot', 'thymeleaf', 'auth'].map((id) => ({ id, dominio: 'fuerte' as const })) }, cvs);
  const e = ver({ ...base, titulo: 'Junior Java Developer', texto: '# Requirements\n• Java.\n• JSP and Servlets.\n• Spring Security.\n• OpenID Connect and JWT.' }, java);
  assert.deepEqual(e.dudoso.filter((p) => p.tema === 'habilidad').map((p) => [p.ids?.[0], p.cercana]), [['jsp', 'thymeleaf'], ['springsecurity', 'springboot'], ['oauth', 'auth'], ['jwt', 'auth']]);
});

test('hablar de ingeniería o de tu carrera no es pedir título', () => {
  const pide = (s: string) => Boolean(analizar({ ...base, texto: `# Requisitos\n• ${s}` }).estudios);
  for (const s of ['Servicios de desarrollo e ingeniería en todas las industrias', 'Impulsa tu carrera en tecnologías de streaming', 'Experiencia profesional en TI']) assert.equal(pide(s), false, s);
  for (const s of ['Ingeniería en Sistemas Computacionales o afín', 'Carrera en informática', 'Título universitario', 'B.S. in Computer Science', 'Profesional en ingeniería de sistemas']) assert.equal(pide(s), true, s);
});

test('señala anuncios tramposos', () => {
  const tipos = (t: string) => ver(de(t)).alertas.map((a) => a.tipo);
  assert.deepEqual(tipos('Data Entry').sort(), ['datos-bancarios', 'dinero', 'mensajeria', 'sin-empresa'].filter((x) => tipos('Data Entry').includes(x as 'dinero')).sort());
  for (const t of ['dinero', 'mensajeria', 'sin-empresa'] as const) assert.ok(tipos('Data Entry').includes(t), t);
  assert.ok(tipos('Junior Full Stack').includes('instrucciones'));
  assert.ok(tipos('Desarrollador Web').includes('republicada'));
  assert.ok(tipos('Django Developer').includes('vieja'));
  assert.deepEqual(tipos('Junior Python'), []);
});

test('los escenarios nunca bajan de nivel', () => {
  const orden = { baja: 0, media: 1, alta: 2 };
  for (const v of V) {
    const s = ver(v).escenarios.map((x) => orden[x.clase]);
    assert.deepEqual(s, [...s].sort((a, b) => a - b), v.titulo);
  }
});

test('dice qué habilidad subiría más vacantes', () => {
  const r = puertas(V.map((v) => ({ a: analizar(v), e: ver(v) })), z);
  assert.ok(r.length > 0 && r.every((p) => !z.tiene.has(p.id) && p.suben <= p.piden));
  assert.deepEqual(r.map((p) => p.suben), r.map((p) => p.suben).sort((a, b) => b - a));
});

test('calcula horas en común y sueldo por mes', () => {
  assert.equal(horasJuntas(-6, { huso: -6, horaMin: 9, horaMax: 17 }), 8);
  assert.equal(horasJuntas(-5, { huso: -6, horaMin: 9, horaMax: 17 }), 7);
  assert.equal(horasJuntas(6, { huso: -6, horaMin: 9, horaMax: 17 }), 0);
  const usd = porMes({ min: 12, max: null, moneda: 'USD', periodo: 'hora' }, 'USD', CAMBIO_FIJO)!;
  assert.ok(usd.min! > 1900 && usd.min! < 2200 && usd.max === null);
  assert.equal(Math.round(porMes({ min: 1000, max: 1000, moneda: 'USD', periodo: 'mes' }, 'MXN', CAMBIO_FIJO)!.min!), 20045);
  assert.equal(porMes({ min: 1, max: 2, moneda: 'ZZZ', periodo: 'mes' }, 'MXN', CAMBIO_FIJO), null);
});

test('el CV adaptado mueve y resalta, sin inventar nada', () => {
  for (const v of V) for (const i of ['es', 'en'] as const) {
    const r = adaptar(cvs[i], analizar(v), z);
    const piezas = (s: string) => s.split(/[\s,·:]+/).filter(Boolean).sort();
    assert.deepEqual(r.agregadas, [], v.titulo);
    assert.deepEqual(piezas(textoDeCv(r.cv)), piezas(textoDeCv(cvs[i])), v.titulo);
  }
  const extra = persona({ ...perfil, habilidades: [...perfil.habilidades, { id: 'aws', dominio: 'basico' }] }, cvs);
  const r = adaptar(cvs.en, analizar(de('Backend Engineer')), extra);
  assert.deepEqual(r.agregadas, ['AWS']);
  assert.deepEqual(r.cv.habilidades.at(-1), { grupo: 'Also', texto: 'AWS (basic)' });
  assert.equal(resaltado('Usé Docker y JavaScript', new Set(['docker'])).filter((x) => x.fuerte).map((x) => x.texto).join(), 'Docker');
});

test('el nombre de la empresa y los enlaces no cuentan como requisitos', () => {
  const texto = '# Requirements\n• GitLab is where careers grow.\n• At GitLab, we build tools with Docker.\n• Experience with GitLab pipelines.\n• Apply at https://example.com/python-developer today.\nFind more English Speaking Jobs in Germany on Arbeitnow';
  const de = (empresa: string) => analizar({ ...base, titulo: 'Engineer', empresa, texto });
  assert.deepEqual(de('GitLab').requisitos.map((q) => q.frase), ['Experience with GitLab pipelines.']);
  assert.deepEqual(de('Quetzal Cloud').requisitos.flatMap((q) => q.ids), ['git', 'docker']);
  assert.deepEqual(de('GitLab').lenguas, []);
});

test('los años se leen con decimales, lejos de un «ideal» y junto a un título', () => {
  const de = (texto: string) => analizar({ ...base, titulo: 'Engineer', texto }).anios.map((x) => x.min);
  const casos: [string, number[]][] = [
    ['# Requirements\n• Minimum 2.5 years of relevant experience', [2.5]], ['# Requirements\n• 3+ years in software, ideally for internal teams', [3]], ['# Requirements\n• 3+ years of experience preferred', []],
    ["# Requirements\n• Bachelor's degree and a minimum of 5 years of experience, or a Master's degree and 3 years of experience", [3]], ['# Requirements\n• Typically 3+ years in software, with at least one year building agents or tools', [3, 1]],
    ['# Requirements\n• A 4 year degree in Computer Science', []], ['# Requisitos\n• Carrera de 4 años', []], ["# Why You're a Great Fit\n• 5+ years of experience as an engineer", [5]], ['# Nice to Have\n• 3 years of experience with Go', []],
  ];
  for (const [texto, espero] of casos) assert.deepEqual(de(texto), espero, texto);
});

test('un título de otro país descarta cuando la etiqueta no dice dónde', () => {
  const casos: [string, boolean][] = [['Engineer (based in Brisbane)', true], ['Engineer - Montreal, QC', true], ['Engineer, Raleigh, NC', true], ['Developer (US hours)', false], ['Java Developer, Mexico', false], ['Engineer based in Mexico City', false], ['AI Engineer', false]];
  for (const [titulo, fuera] of casos) assert.equal(tituloDeFuera(titulo), fuera, titulo);
});

test('el sueldo se lee con la moneda antes, después o sin decirla', () => {
  const casos: [string, string][] = [
    ['Sueldo: 25,000 a 30,000 MXN al mes.', '25000 30000 MXN mes'], ['Sueldo: $25,000 a $30,000 mensuales', '25000 30000 MXN mes'], ['Salario: 1,500 - 2,000 USD', '1500 2000 USD mes'],
    ['$1,400 USD/mes, sueldo fijo, no por hora', '1400 1400 USD mes'], ['Base Salary Range: $201,500.00 - $274,300.', '201500 274300 USD anio'], ['Pay: up to $45/hour', ' 45 USD hora'],
    ['Ofrecemos: 35 mil a 45 mil MXN brutos al mes', '35000 45000 MXN mes'], ['Rango salarial: $2.000.000 - $2.200.000 CLP líquidos.', ''], ['Tenemos 10,000 a 20,000 clientes', ''], ['We raised $20 and pay well', ''],
  ];
  for (const [linea, espero] of casos) { const s = sueldoEn(linea); assert.equal(s ? [s.min, s.max, s.moneda, s.periodo].join(' ') : '', espero, linea); }
});

test('un nombre de grupo nunca llega al CV ni a la carta', () => {
  const v = { ...base, texto: '# Requirements\n• Snowflake or BigQuery.\n• OAuth.' };
  const con = (como?: string) => persona({ ...perfil, habilidades: [...perfil.habilidades, { id: 'snowflake', dominio: 'usado' as const, ...(como && { como }) }] }, cvs);
  const a = analizar(v);
  assert.deepEqual(adaptar(cvs.en, a, con()).agregadas, []);
  assert.doesNotMatch(carta(v, cvs.en, a, con(), 'en', HOY), /Snowflake|BigQuery/);
  assert.deepEqual(adaptar(cvs.en, a, con('BigQuery')).agregadas, ['BigQuery']);
  assert.match(carta(v, cvs.en, a, con('BigQuery'), 'en', HOY), /already work with Python and BigQuery\./);
  assert.deepEqual([parteDe('oauth', 'oidc'), parteDe('fastapi', 'flask'), parteDe('jwt', 'jwt'), esGrupo('aws'), esGrupo('redis')], ['OIDC', 'Flask', 'JWT', false, true]);
});

test('la carta y las respuestas solo usan lo que está en el CV', () => {
  for (const v of V) for (const i of ['es', 'en'] as const) {
    const a = analizar(v);
    const c = carta(v, cvs[i], a, z, i, HOY).replace(v.titulo, '').replace(v.empresa, '').replace(puestoLimpio(v.titulo), '');
    for (const h of habilidadesEn(`${c}\n${respuestas(cvs[i], a, z, i, HOY).map((r) => r.respuesta).join('\n')}`)) assert.ok(z.ids.has(h.id), `${v.titulo}: ${h.id}`);
  }
  const r = respuestas(cvs.es, analizar(de('Desarrollador(a) Full')), persona({ ...perfil, desde: '2027-03', horas: 15, tarifaMin: 12, tarifaMax: 18 }, cvs), 'es', HOY);
  const texto = r.map((x) => x.respuesta).join('\n');
  assert.match(texto, /hasta 15 horas por semana, y tiempo completo desde marzo de 2027/);
  assert.match(texto, /US\$12–18 por hora/);
  assert.match(texto, /mariana\.example\.com/);
});

test('limpia claves, emojis y ubicación del nombre del puesto', () => {
  assert.equal(puestoLimpio('I-CPT-0002 Java Developer Associate'), 'Java Developer Associate');
  assert.equal(puestoLimpio('#143717 - Full-Stack Engineer, Remote (LATAM)'), 'Full-Stack Engineer');
  assert.equal(puestoLimpio('🌍 Junior ML Engineer, Remote- Contract'), 'Junior ML Engineer');
  assert.equal(puestoLimpio('Senior Remote Engineer'), 'Senior Remote Engineer');
});
