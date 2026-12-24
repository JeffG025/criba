import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apertura } from '../comun/lugar.ts';
import { claveEmpresa, claveTitulo, esTecnico, nivelesDe, parecido } from '../comun/puesto.ts';

test('separa puestos de tecnología de los demás', () => {
  for (const t of ['Desarrollador Full-Stack Java', 'Senior AI Engineer - Talent', 'Cloud Security Engineer, Talent Network', '1202 - IT Technical Lead .Net', 'Ingeniero de Software', 'Data Engineer II, Credit Reporting', 'Programador Jr']) assert.ok(esTecnico(t), t);
  for (const t of ['Account Executive', 'Sales Development Representative', 'Mechanical Engineer', 'Senior Compensation Analyst', 'Data Privacy Compliance Specialist', 'Technical Recruiter', 'AI UGC Video Ads Creator']) assert.ok(!esTecnico(t), t);
});

test('lee el nivel del título', () => {
  assert.deepEqual(nivelesDe('Junior Software Engineer (LATAM)'), ['junior']);
  assert.deepEqual(nivelesDe('Desarrollador Semi Senior Java'), ['medio']);
  assert.deepEqual(nivelesDe('Sr. Backend Developer'), ['senior']);
  assert.deepEqual(nivelesDe('Software Engineer Intern, Frontend'), ['practicas']);
  assert.deepEqual(nivelesDe('Staff Engineer'), ['lider']);
  assert.deepEqual(nivelesDe('Backend Developer'), []);
  assert.deepEqual(nivelesDe('Tech Lead, Mid Market'), ['lider']);
});

test('la clave ignora ubicación, género y formas de escribir', () => {
  assert.equal(claveEmpresa('NetworkTigers, Inc.'), claveEmpresa('Networktigers'));
  assert.equal(claveEmpresa('Lemon.io'), claveEmpresa('lemon.io'));
  assert.equal(claveEmpresa('Grupo Bafar S.A. de C.V.'), 'bafar');
  assert.equal(claveTitulo('Sr. Full-Stack Developer (Remote, LATAM)'), claveTitulo('Senior Fullstack Developer'));
  assert.equal(claveTitulo('Back-end Engineer (m/f/d)'), claveTitulo('Backend Engineer'));
  assert.notEqual(claveTitulo('C# Developer'), claveTitulo('C++ Developer'));
  assert.notEqual(claveTitulo('Java Developer'), claveTitulo('Senior Java Developer'));
});

test('mide cuánto texto comparten dos anuncios', () => {
  const a = 'We are looking for a backend engineer with strong Java and Spring Boot skills to join our remote team';
  assert.equal(parecido(a, a), 1);
  assert.ok(parecido(a, `${a} in Latin America. You will also mentor others.`) > 0.9);
  assert.equal(parecido(a, 'Buscamos una persona para atender clientes en la sucursal de Santiago de lunes a viernes'), 0);
  assert.equal(parecido('', a), 0);
});

test('entiende las etiquetas de ubicación desde México', () => {
  const si = [['Mexico City'], ['LATAM'], ['Anywhere in the World'], ['Remote-North & South America'], ['Todo el mundo'], ['USA', 'Canada', 'Latin America (LATAM)'], ['Home based - Worldwide']];
  const no = [['US Only'], ['Remote - US: All locations'], ['New Mexico, United States'], ['Chile'], ['Europe Only'], ['San Francisco, CA'], ['Brasil'], ['Anywhere in the US']];
  const duda = [[], ['Remote'], ['North America'], ['Sudamérica'], ['Remote, AMER']];
  for (const l of si) assert.equal(apertura(l, 'remoto'), 'si', l.join());
  for (const l of no) assert.equal(apertura(l, 'remoto'), 'no', l.join());
  for (const l of duda) assert.equal(apertura(l, 'remoto'), 'duda', l.join());
  assert.equal(apertura(['Winterthur'], 'presencial'), 'no');
});
