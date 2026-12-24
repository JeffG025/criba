import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leerCv, lineasDeTexto, proponer } from '../comun/leerCv.ts';
import { lineasDePdf } from '../comun/pdf.ts';
import { limpiarCv, limpiarPerfil, PERFIL_VACIO, sinContacto } from '../comun/perfil.ts';
import { CV_EN, CV_ES } from '../src/demo/cv.ts';

const es = leerCv(lineasDeTexto(CV_ES));
const en = leerCv(lineasDeTexto(CV_EN));
const HOY = new Date(2026, 11, 24);

// Arma un PDF mínimo: cada trozo es [x, y, letra, texto]
function pdf(trozos: [number, number, 1 | 2, string][]): Uint8Array {
  const flujo = trozos.map(([x, y, f, s]) => `BT /F${f} 10 Tf 1 0 0 1 ${x} ${y} Tm (${s.replace(/[()\\]/g, '\\$&')}) Tj ET`).join('\n');
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>', `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  let s = '%PDF-1.4\n';
  const donde = objetos.map((o, i) => { const d = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return d; });
  const x = s.length;
  s += `xref\n0 7\n0000000000 65535 f \n${donde.map((d) => `${String(d).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size 7 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return new TextEncoder().encode(s);
}

test('lee las partes de un CV en español y en inglés', () => {
  assert.deepEqual([es.idioma, en.idioma], ['es', 'en']);
  assert.equal(es.nombre, 'Mariana Solís Duarte');
  assert.match(es.titular, /^Desarrolladora web junior/);
  assert.deepEqual(en.habilidades.map((h) => h.grupo), ['Languages', 'Backend', 'Frontend', 'Tools']);
  assert.deepEqual(es.proyectos.map((p) => [p.titulo, p.puntos.length]), [['Ruta Libre', 2], ['Mercado de Barrio', 2]]);
  assert.equal(en.experiencia[0].lado, 'November 2025 – Present');
});

test('propone el perfil: habilidades por uso, meses, idiomas y estudios', () => {
  const p = proponer([es, en], HOY);
  const de = (id: string) => p.habilidades.find((h) => h.id === id)?.dominio;
  assert.equal(de('python'), 'fuerte');
  assert.equal(de('docker'), 'usado');
  assert.equal(de('git'), 'basico', 'solo aparece en la lista');
  assert.equal(de('java'), undefined, 'JavaScript no es Java');
  assert.equal(p.meses, 14);
  assert.deepEqual(p.lenguas, [{ lengua: 'es', grado: 'nativo' }, { lengua: 'en', grado: 'B2' }]);
  assert.equal(p.titulo, 'titulado');
  assert.deepEqual(p.puestos, ['backend', 'frontend', 'fullstack']);
});

test('quien estudia queda libre al mes siguiente de terminar', () => {
  const p = proponer([leerCv(lineasDeTexto(CV_ES.replace('junio 2025', 'junio 2027').replace('Titulada.', '')))], HOY);
  assert.deepEqual([p.titulo, p.termina, p.desde], ['cursando', '2027-06', '2027-07']);
});

test('lee un PDF por columnas aunque la etiqueta casi toque el valor', async () => {
  const lineas = await lineasDePdf(pdf([
    [50, 740, 2, 'Ana Prueba'], [50, 725, 1, 'Web Developer building useful things for small teams in the city and beyond'], [50, 700, 2, 'SKILLS'],
    [50, 680, 2, 'Languages'], [140, 680, 1, 'Python, SQL'], [50, 665, 2, 'Frontend & mobile'], [140, 665, 1, 'React'], [140, 650, 1, 'Docker'], [50, 650, 2, 'Tools and servers'],
    [50, 620, 2, 'EXPERIENCE'], [50, 605, 2, 'Developer'], [50, 590, 1, 'Built a site for a bakery with Python and React'],
  ]));
  const cv = leerCv(lineas);
  assert.deepEqual(cv.habilidades, [{ grupo: 'Languages', texto: 'Python, SQL' }, { grupo: 'Frontend & mobile', texto: 'React' }, { grupo: 'Tools and servers', texto: 'Docker' }]);
  assert.equal(cv.nombre, 'Ana Prueba');
});

test('avisa si el PDF no sirve o es una imagen', async () => {
  await assert.rejects(lineasDePdf(new TextEncoder().encode('no soy un pdf')), { codigo: 'pdf' });
  await assert.rejects(lineasDePdf(pdf([[50, 700, 1, 'Hola']])), { codigo: 'pdf-imagen' });
});

test('limpia lo que llega de fuera', () => {
  const p = limpiarPerfil({ habilidades: [{ id: 'python', dominio: 'dios' }, { id: 'inventada' }, { id: 'x:COBOL', dominio: 'fuerte' }, { id: 'X:cobol' }, 7], lenguas: [{ lengua: 'en', grado: 'Z9' }], meses: -4, termina: '2026-13', aniosTope: '99', niveles: ['jefe'], sueldoMin: 'nada', horas: 20 });
  assert.deepEqual(p.habilidades, [{ id: 'python', dominio: 'usado' }, { id: 'x:COBOL', dominio: 'fuerte' }]);
  assert.deepEqual([p.lenguas, p.meses, p.termina, p.aniosTope, p.niveles, p.sueldoMin, p.horas], [[], 0, '', 20, PERFIL_VACIO.niveles, null, 20]);
  assert.deepEqual(limpiarCv(null).experiencia, []);
});

test('quita nombre, correo, teléfono y enlaces antes de mandar algo', () => {
  const s = sinContacto(`${CV_ES}\nTel. +52 222 123 45 67, https://example.org/mariana y github.com/mariana`, es);
  assert.doesNotMatch(s, /mariana|solís|duarte|@|123 45|github\.com/i);
  assert.match(s, /Python, Django y React/);
  assert.match(s, /noviembre 2025/, 'las fechas no son teléfonos');
});
