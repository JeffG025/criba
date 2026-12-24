import { comoEnCv, mejorPrueba } from './adaptar.ts';
import { BLANDAS, horasJuntas, type Persona } from './evaluar.ts';
import { habilidadesEn } from './habilidades.ts';
import type { CV, Grado, Idioma, Perfil } from './perfil.ts';
import type { Respuesta } from './postulacion.ts';
import type { Analisis } from './requisitos.ts';

const union = (l: string[], i: Idioma) => new Intl.ListFormat(i === 'es' ? 'es-MX' : 'en-US', { type: 'conjunction' }).format(l);
export const decirMes = (m: string, i: Idioma) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1, 1).toLocaleDateString(i === 'es' ? 'es-MX' : 'en-US', { month: 'long', year: 'numeric' });
const futuro = (m: string, hoy: Date) => Boolean(m) && m > `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
const GRADO: Record<Idioma, Partial<Record<Grado, string>>> = { es: { nativo: 'nativo', C2: 'C2', C1: 'C1 (avanzado)', B2: 'B2 (intermedio alto)', B1: 'B1 (intermedio)' }, en: { nativo: 'native', C2: 'C2', C1: 'C1 (advanced)', B2: 'B2 (upper intermediate)', B1: 'B1 (intermediate)' } };
const huso = (h: number) => `UTC${h < 0 ? '−' : '+'}${Math.abs(h)}`;

// Lo que pide y la persona ya usó, primero lo que más pesa
export const fuertesPara = (a: Analisis, z: Persona) => [...new Set(a.requisitos.filter((q) => q.peso !== 'suma').flatMap((q) => q.ids.filter((id) => (z.tiene.get(id) ?? 'basico') !== 'basico')))].sort((x, y) => Number(BLANDAS.has(x)) - Number(BLANDAS.has(y))).slice(0, 4);

export function disponibilidad(p: Perfil, i: Idioma, hoy = new Date()): string {
  const luego = futuro(p.desde, hoy) ? decirMes(p.desde, i) : '';
  if (i === 'es') return luego ? `${p.horas ? `Hoy puedo dedicar hasta ${p.horas} horas por semana, y` : 'Puedo trabajar'} tiempo completo desde ${luego}.` : 'Puedo empezar de inmediato.';
  return luego ? `${p.horas ? `I can work up to ${p.horas} hours a week now, and` : 'I can work'} full time from ${luego}.` : 'I can start right away.';
}

const corto = (titulo: string) => titulo.split(/\s+[—–-]\s+|\s*[·|:]\s*/)[0].trim();
// Quita claves internas, emojis y la ubicación del nombre del puesto
export const puestoLimpio = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F]/gu, '').trim().replace(/^(?:#?\d{3,}|[A-Z]+(?:-[A-Z]+)*-\d{2,})\s*[-–:|]?\s*/, '').replace(/\s*[,(–|-]\s*(?:remote|remoto|remota)\b.*$/i, '').replace(/[\s.,–-]+$/, '').trim() || s;

export interface Destino { titulo: string; empresa: string }
// Carta corta hecha solo con datos del CV y del perfil
export function carta(d: Destino, cv: CV, a: Analisis, z: Persona, i: Idioma, hoy = new Date()): string {
  const fuertes = fuertesPara(a, z).map((id) => comoEnCv(id, cv, z)).filter(Boolean);
  const prueba = mejorPrueba(cv, a);
  const ingles = z.p.lenguas.find((l) => l.lengua === 'en');
  const cierre = cv.nombre;
  const partes = i === 'es'
    ? [
      `Hola, equipo${d.empresa ? ` de ${d.empresa}` : ''}:`,
      `Me interesa el puesto de ${puestoLimpio(d.titulo)}.${fuertes.length ? ` De lo que piden, ya trabajo con ${union(fuertes, i)}.` : ''}`,
      prueba ? `Lo más parecido que he hecho es ${prueba.titulo}. ${prueba.punto}` : '',
      `Vivo en México (${huso(z.p.huso)}) y trabajo de forma remota.${ingles && a.lengua !== 'es' ? ` Mi inglés es ${GRADO.es[ingles.grado] ?? ingles.grado}.` : ''} ${disponibilidad(z.p, i, hoy)}`,
      'Con gusto les muestro el código y les cuento qué decisiones tomé.',
      cierre,
    ]
    : [
      `Hi${d.empresa ? ` ${d.empresa} team` : ''},`,
      `I'm interested in the ${puestoLimpio(d.titulo)} role.${fuertes.length ? ` From what you ask for, I already work with ${union(fuertes, i)}.` : ''}`,
      prueba ? `The closest thing I've built is ${prueba.titulo}. ${prueba.punto}` : '',
      `I live in Mexico (${huso(z.p.huso)}) and work remotely.${ingles ? ` My English is ${GRADO.en[ingles.grado] ?? ingles.grado}.` : ''} ${disponibilidad(z.p, i, hoy)}`,
      "I'd be happy to walk you through the code and the decisions behind it.",
      cierre,
    ];
  return partes.filter(Boolean).join('\n\n').trim();
}

// Respuestas a lo que casi siempre preguntan; solo salen las que el perfil puede contestar
export function respuestas(cv: CV, a: Analisis, z: Persona, i: Idioma, hoy = new Date()): Respuesta[] {
  const { p } = z;
  const es = i === 'es';
  const r: Respuesta[] = [];
  const poner = (pregunta: string, respuesta: string) => { if (respuesta) r.push({ pregunta, respuesta }); };
  const usos = (id: string) => [...cv.experiencia, ...cv.proyectos].filter((b) => b.titulo && habilidadesEn([b.titulo, b.lado, b.sub, ...b.puntos].join('\n')).some((h) => h.id === id)).map((b) => corto(b.titulo)).slice(0, 4);
  const fuertes = fuertesPara(a, z).filter((id) => comoEnCv(id, cv, z));
  const principal = fuertes.find((id) => usos(id).length) ?? fuertes[0];
  if (principal) {
    const n = comoEnCv(principal, cv, z);
    const donde = usos(principal);
    const lapso = p.meses >= 18 ? (es ? `${Math.round(p.meses / 12)} años` : `${Math.round(p.meses / 12)} years`) : es ? `${p.meses} ${p.meses === 1 ? 'mes' : 'meses'}` : `${p.meses} ${p.meses === 1 ? 'month' : 'months'}`;
    poner(es ? `¿Cuánta experiencia tienes con ${n}?` : `How much experience do you have with ${n}?`, [p.meses ? (es ? `Tengo ${lapso} de experiencia profesional en desarrollo.` : `I have ${lapso} of professional development experience.`) : '', donde.length ? (es ? `He usado ${n} en ${union(donde, i)}.` : `I've used ${n} in ${union(donde, i)}.`) : ''].filter(Boolean).join(' '));
  }
  const ingles = p.lenguas.find((l) => l.lengua === 'en');
  if (ingles) poner(es ? '¿Cuál es tu nivel de inglés?' : 'What is your level of English?', es ? `${GRADO.es[ingles.grado] ?? ingles.grado}.` : `${(GRADO.en[ingles.grado] ?? ingles.grado).replace(/^./, (c) => c.toUpperCase())}.`);
  poner(es ? '¿Cuándo puedes empezar y cuántas horas?' : 'When can you start, and for how many hours?', disponibilidad(p, i, hoy));
  const h = a.horario?.husos.length ? a.horario.husos.map((x) => ({ x, n: Math.floor(horasJuntas(x, p)) })).sort((x, y) => y.n - x.n)[0] : null;
  poner(es ? '¿Dónde vives y en qué horario trabajas?' : 'Where are you based, and what hours do you work?', es ? `Vivo en México (${huso(p.huso)}).${h?.n ? ` Puedo coincidir ${h.n} horas al día con el horario de oficina de ${huso(h.x)}.` : ''}` : `I'm based in Mexico (${huso(p.huso)}).${h?.n ? ` I can overlap ${h.n} hours a day with ${huso(h.x)} office hours.` : ''}`);
  poner(es ? '¿Necesitas visa o patrocinio?' : 'Do you need visa sponsorship?', es ? 'No. Trabajaría de forma remota desde México, sin mudarme.' : 'No. I would work remotely from Mexico, with no relocation.');
  if (p.tarifaMin) { const t = `US$${p.tarifaMin}${p.tarifaMax && p.tarifaMax > p.tarifaMin ? `–${p.tarifaMax}` : ''}`; poner(es ? '¿Cuál es tu expectativa económica?' : 'What are your salary expectations?', es ? `${t} por hora, abierto a platicarlo según el alcance.` : `${t} per hour, open to discussion depending on scope.`); }
  const estudio = cv.estudios[0]?.titulo;
  if (estudio) poner(es ? '¿Qué estudiaste?' : 'What is your education?', p.titulo === 'cursando' && p.termina ? (es ? `${estudio}. Termino en ${decirMes(p.termina, i)}.` : `${estudio}. I finish in ${decirMes(p.termina, i)}.`) : `${estudio}.`);
  const enlaces = cv.contacto.split(/\s*[·|]\s*|\s{2,}/).filter((x) => !x.includes('@') && /github|linkedin|https?:|\.(?:com|app|dev|io|me|net|org|mx)\b/i.test(x));
  poner(es ? '¿Dónde podemos ver tu trabajo?' : 'Where can we see your work?', enlaces.join('\n'));
  const prueba = mejorPrueba(cv, a);
  if (prueba) poner(es ? 'Cuéntanos de un proyecto tuyo' : 'Tell us about a project you built', `${prueba.titulo}. ${prueba.punto}`);
  return r;
}
