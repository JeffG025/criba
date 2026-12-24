import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Nivel } from '../comun/tipos.ts';
import { anuncio, type Contexto, type Fuente } from '../servidor/fuentes/base.ts';
import { empresas } from '../servidor/fuentes/empresas.ts';
import { getonboard } from '../servidor/fuentes/getonboard.ts';
import { himalayas } from '../servidor/fuentes/himalayas.ts';
import { jobicy } from '../servidor/fuentes/jobicy.ts';
import { remoteok } from '../servidor/fuentes/remoteok.ts';
import { remotive } from '../servidor/fuentes/remotive.ts';
import { leerRss, wwr } from '../servidor/fuentes/wwr.ts';

const con = (responder: (url: URL) => unknown, urls: string[] = []): Contexto => ({ terminos: ['java'], red: { pedir: async (u) => { urls.push(u); const r = responder(new URL(u)); return typeof r === 'string' ? r : JSON.stringify(r); } } });
const de = (clave: string): Fuente => empresas.find((f) => f.clave === clave)!;

test('Himalayas: sin restricción es mundial, y respeta el enlace de postulación', async () => {
  const oferta = { title: 'Java Developer', companyName: 'Acme', employmentType: 'Full Time', minSalary: 55, maxSalary: null, salaryPeriod: 'hourly', seniority: ['Mid-level', 'Entry-level'], currency: 'USD', locationRestrictions: [], timezoneRestrictions: [-6], categories: ['Java-Developer'], description: '<p>Hola</p>', pubDate: 1797964730, expiryDate: 1800539445, applicationLink: 'https://himalayas.app/x?utm_source=api', guid: 'https://himalayas.app/x' };
  const urls: string[] = [];
  const [a] = await himalayas.traer(con(() => ({ jobs: [oferta, { ...oferta, title: 'Account Executive', guid: 'https://himalayas.app/y' }], totalCount: 2 }), urls));
  assert.equal(urls.length, 1);
  assert.match(urls[0], /country=Mexico/);
  assert.deepEqual([a.lugares, a.husos, a.niveles, a.sueldo, a.postular, a.url], [['Worldwide'], [-6], ['medio', 'junior'], { min: 55, max: null, moneda: 'USD', periodo: 'hora' }, 'https://himalayas.app/x?utm_source=api', 'https://himalayas.app/x']);
  assert.equal(new Date(a.publicada!).getUTCFullYear(), 2026);
});

test('el nivel del título manda sobre el de la fuente', () => {
  const con = (titulo: string, niveles: Nivel[]) => anuncio({ externo: '1', titulo, empresa: 'Acme', html: '', url: 'https://x.test', niveles }).niveles;
  assert.deepEqual(con('Engineering Manager', ['medio']), ['lider']);
  assert.deepEqual(con('Security Engineer', ['lider']), ['senior']);
  assert.deepEqual(con('Java Developer', ['medio', 'junior', 'junior']), ['medio', 'junior']);
});

test('Get on Board: avisa cuando el remoto es de ciertos países sin decir cuáles', async () => {
  const at = { title: 'Desarrollador Java', description: '<p>Java</p>', projects: '', functions: '<p>Programar</p>', functions_headline: 'Funciones', benefits: '', desirable: '', remote: true, remote_modality: 'remote_local', countries: ['Remote'], min_salary: 1500, max_salary: 2000, published_at: 1797463867, applications_count: 12, location_regions: { data: [] }, tags: { data: [{ id: 'java', attributes: { name: 'Java' } }] }, seniority: { data: { id: '3' } }, company: { data: { attributes: { name: 'Acme', country: 'CL' } } } };
  const r = await getonboard.traer(con(() => ({ data: [{ id: 'uno', attributes: at, links: { public_url: 'https://www.getonbrd.com/jobs/uno' } }, { id: 'dos', attributes: { ...at, remote_modality: 'fully_remote' }, links: { public_url: 'https://www.getonbrd.com/jobs/dos' } }], meta: { total_pages: 1 } })));
  assert.deepEqual([r[0].lugares, r[0].lugarIncompleto, r[0].paisEmpresa, r[0].postulantes, r[0].niveles, r[0].sueldo?.periodo], [[], true, 'CL', 12, ['medio'], 'mes']);
  assert.deepEqual([r[1].lugares, r[1].lugarIncompleto], [['Todo el mundo'], false]);
  assert.match(r[0].texto, /# Funciones\n\nProgramar/);
});

test('Remote OK: se salta sus condiciones y el sueldo en cero', async () => {
  const r = await remoteok.traer(con(() => [{ legal: 'link back' }, { id: '7', epoch: 1797998421, company: 'Acme', position: 'React Developer', tags: ['react'], description: '<p>x</p>', location: 'US Only', url: 'https://remoteOK.com/7', apply_url: '', salary_min: 0, salary_max: 0 }]));
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].sueldo, r[0].lugares, r[0].postular], [null, ['US Only'], 'https://remoteOK.com/7']);
});

test('Remotive: respeta el máximo de 4 consultas al día', async () => {
  assert.ok(remotive.minimo >= 6);
  const [a] = await remotive.traer(con(() => ({ jobs: [{ id: 1, url: 'https://remotive.com/1', title: 'Dev', company_name: 'Acme', tags: [], job_type: 'full_time', publication_date: '2026-12-18T17:17:18', candidate_required_location: 'USA, Latin America (LATAM)', salary: '$20-$30/h', description: '<p>x</p>' }] })));
  assert.deepEqual([a.lugares, a.sueldoTexto, a.publicada], [['USA', 'Latin America (LATAM)'], '$20-$30/h', Date.UTC(2026, 11, 18, 17, 17, 18)]);
});

test('Jobicy: sigue el cursor hasta el final', async () => {
  const urls: string[] = [];
  const o = (id: number) => ({ id, url: `https://jobicy.com/jobs/${id}`, jobTitle: 'Java Developer', companyName: 'Acme', jobIndustry: ['Dev'], jobType: ['Full-Time'], jobGeo: 'EMEA,  LATAM', jobLevelSlugs: ['midweight'], jobDescription: '<p>x</p>', pubDate: '2026-12-24T00:51:41+00:00', expiryDate: null, salaryMin: 1000, salaryMax: 2000, salaryCurrency: 'USD', salaryPeriod: 'monthly' });
  const r = await jobicy.traer(con((u) => (u.searchParams.get('cursor') ? { jobs: [o(2)], nextCursor: null } : { jobs: [o(1)], nextCursor: 'a b' }), urls));
  assert.equal(r.length, 2);
  assert.match(urls[1], /cursor=a%20b$/);
  assert.deepEqual([r[0].lugares, r[0].niveles, r[0].sueldo?.periodo], [['EMEA', 'LATAM'], ['medio'], 'mes']);
});

test('We Work Remotely: separa empresa y puesto, y lee CDATA', async () => {
  const xml = '<rss version="2.0"><channel><title>x</title><item><title>Acme: Labs: Java Developer</title><region>Anywhere in the World</region><category>Back-End</category><description>&lt;p&gt;Hola &amp;amp; adiós&lt;/p&gt;</description><pubDate>Wed, 16 Dec 2026 10:00:00 +0000</pubDate><guid>https://weworkremotely.com/1</guid><link>https://weworkremotely.com/1</link></item><item><title><![CDATA[Beta: Sales Manager]]></title><guid>https://weworkremotely.com/2</guid></item></channel></rss>';
  assert.equal(leerRss(xml).length, 2);
  const r = await wwr.traer(con(() => xml));
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].empresa, r[0].titulo, r[0].texto, r[0].lugares], ['Acme', 'Labs: Java Developer', 'Hola & adiós', ['Anywhere in the World']]);
  await assert.rejects(wwr.traer(con(() => '<html>bloqueado</html>')), { codigo: 'forma' });
});

test('Greenhouse, Lever y Ashby: solo tecnología abierta a México', async () => {
  const gh = await de('greenhouse:clara').traer(con(() => ({ jobs: [{ id: 1, title: 'Java Engineer (Hybrid)', absolute_url: 'https://job-boards.greenhouse.io/clara/jobs/1', location: { name: 'Mexico City / CDMX' }, content: '&lt;p&gt;Hola&lt;/p&gt;', updated_at: '2026-12-22T11:47:01-05:00' }, { id: 2, title: 'Java Engineer', absolute_url: 'https://x.test/2', location: { name: 'Bogota' }, content: '', updated_at: '2026-12-22T11:47:01-05:00' }] })));
  assert.deepEqual(gh.map((a) => [a.externo, a.texto, a.modalidad, a.lugares]), [['1', 'Hola', 'hibrido', ['Mexico City', 'CDMX']]]);
  const urls: string[] = [];
  const lv = await de('lever:jobgether').traer(con(() => [{ id: 'a', text: 'AI Engineer', hostedUrl: 'https://jobs.lever.co/jobgether/a', applyUrl: 'https://jobs.lever.co/jobgether/a/apply', createdAt: 1798067600000, workplaceType: 'remote', description: '<p>uno</p>', lists: [{ text: 'Requirements', content: '<li>Java</li>' }], categories: { allLocations: ['Mexico'] }, salaryRange: { min: 10, max: 20, currency: 'USD', interval: 'per-hour-wage' } }], urls));
  assert.match(urls[0], /location=Mexico/);
  assert.deepEqual([lv[0].sueldo?.periodo, lv[0].texto], ['hora', 'uno\n\n# Requirements\n\n• Java']);
  const as = await de('ashby:toku').traer(con(() => ({ jobs: [{ id: 'a', title: 'Software Engineer MX', location: 'México', publishedAt: '2026-12-01T00:00:00Z', isListed: true, isRemote: true, workplaceType: 'Remote', employmentType: 'FullTime', jobUrl: 'https://jobs.ashbyhq.com/toku/a', applyUrl: 'https://jobs.ashbyhq.com/toku/a/application', descriptionHtml: '<p>x</p>' }, { id: 'b', title: 'Software Engineer', location: 'México', publishedAt: '2026-12-01T00:00:00Z', isListed: false, isRemote: true, jobUrl: 'https://x.test/b', applyUrl: '', descriptionHtml: '' }] })));
  assert.deepEqual(as.map((a) => [a.externo, a.contrato, a.modalidad]), [['a', 'Full Time', 'remoto']]);
});

test('un cambio de formato se reporta como falla', async () => {
  await assert.rejects(remotive.traer(con(() => ({ trabajos: [] }))), { codigo: 'forma' });
  await assert.rejects(remotive.traer(con(() => '<html>')), { codigo: 'forma' });
});
