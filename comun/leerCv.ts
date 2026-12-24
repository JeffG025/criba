import { conImplicitas, habilidadesEn } from './habilidades.ts';
import { PERFIL_VACIO, type Bloque, type CV, type Dominio, type Grado, type Idioma, type Lengua, type Perfil, type Puesto } from './perfil.ts';
import { ordenarLineas, plano, repararLetras } from './texto.ts';

export interface Linea { texto: string; x?: number; alto?: number; letra?: string; hueco?: number }
type Parte = 'resumen' | 'habilidades' | 'experiencia' | 'proyectos' | 'estudios' | 'lenguas' | 'otros';
const PARTES: [Parte, RegExp][] = [
  ['resumen', /^(perfil|resumen|sobre mi|acerca de mi|objetivo|extracto|summary|profile|about( me)?|objective)( (profesional|professional|laboral))?$/],
  ['habilidades', /^((habilidades|competencias|conocimientos|aptitudes)( (tecnicas|clave|informaticas))?|tecnologias|stack( tecnico)?|(technical |core |key )?(skills|competencies|technologies)( (&|and) tools)?|tech stack)$/],
  ['experiencia', /^(experiencia( (laboral|profesional|de trabajo))?|historial laboral|(work |professional )?experience|employment( history)?|work history)$/],
  ['proyectos', /^(proyectos?( (personales|destacados|relevantes|academicos))?|portafolio|((personal|selected|key|side|featured|academic) )?projects?|portfolio)$/],
  ['estudios', /^(formacion( academica)?|educacion|estudios|escolaridad|education|academic background)$/],
  ['lenguas', /^(idiomas|languages|lenguas)$/],
  ['otros', /^(certificaciones|certificados|cursos( y certificaciones)?|logros|premios|voluntariado|certifications?|courses|awards|achievements|volunteer(ing)?( experience)?|publications|intereses|interests|referencias|references)$/],
];
const parteDe = (l: string) => { const p = plano(l).replace(/^#\s*/, '').replace(/[:\s]+$/, '').trim(); return p.length < 45 ? PARTES.find(([, r]) => r.test(p))?.[0] : undefined; };

const MESES: Record<string, number> = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 };
const MES = '(?:(ene|jan|feb|mar|abr|apr|may|jun|jul|ago|aug|sept?|set|oct|nov|dic|dec)[a-z]*\\.?(?: de)? |(0?[1-9]|1[0-2])/)?((?:19|20)\\d{2})';
const AHORA = 'actual(?:idad|mente)?|presente?|hoy|current|now|today|a la fecha';
const RANGO = new RegExp(`${MES}\\s*(?:-|–|—|a|to|al|hasta)\\s*(?:${MES}|(${AHORA}))`);
const mesDe = (nombre?: string, numero?: string) => (nombre ? MESES[nombre.slice(0, 3)] : numero ? Number(numero) : 0);
const clave = (anio: number, mes: number) => `${anio}-${String(mes).padStart(2, '0')}`;

// Lee "Ago 2026 – Dic 2026" y devuelve los meses de inicio y fin
export function rango(s: string, hoy = new Date()): { de: string; a: string } | null {
  const m = RANGO.exec(plano(s));
  if (!m) return null;
  const [, n1, d1, a1, n2, d2, a2, ahora] = m;
  return { de: clave(Number(a1), mesDe(n1, d1) || 1), a: ahora ? clave(hoy.getFullYear(), hoy.getMonth() + 1) : clave(Number(a2), mesDe(n2, d2) || 12) };
}
const aNumero = (c: string) => Number(c.slice(0, 4)) * 12 + Number(c.slice(5));

// Meses trabajados sin contar dos veces los que se enciman
export function mesesDe(bloques: Bloque[], hoy = new Date()): number {
  const tope = hoy.getFullYear() * 12 + hoy.getMonth() + 1;
  const vistos = new Set<number>();
  for (const b of bloques) {
    const r = rango(`${b.titulo} ${b.lado} ${b.sub}`, hoy);
    if (r) for (let m = aNumero(r.de); m <= Math.min(aNumero(r.a), tope); m++) vistos.add(m);
  }
  return vistos.size;
}

function bloquesDe(lineas: Linea[]): Bloque[] {
  const r: Bloque[] = [];
  const margen = Math.min(...lineas.map((l) => l.x ?? 0));
  const conSangria = lineas.some((l) => (l.x ?? 0) > margen + 4);
  let previa: Linea | null = null;
  for (const l of lineas) {
    const vineta = /^[•▪●◦]\s*|^[-–*]\s+/.test(l.texto);
    const s = l.texto.replace(/^#\s*/, '').replace(/^[•▪●◦]\s*|^[-–*]\s+/, '').trim();
    if (!s) { previa = null; continue; }
    const actual = r.at(-1);
    const [izq, ...der] = s.split('\t').map((x) => x.trim());
    const lado = der.join(' · ');
    const adentro = vineta || (conSangria && (l.x ?? 0) > margen + 4);
    // Un encabezado va al margen; el siguiente renglón al margen y sin puntos todavía es su subtítulo
    const cabeza = !adentro && (!actual || actual.puntos.length > 0 || (!previa && !conSangria) || (l.letra !== undefined && l.letra === lineas[0].letra && l.letra !== previa?.letra));
    if (adentro && actual) actual.puntos.push(s.replace(/\t/g, ' '));
    else if (cabeza && !(conSangria && !der.length && l.letra !== lineas[0].letra && s.length > 90)) r.push({ titulo: izq, lado, sub: '', puntos: [] });
    else if (actual && !actual.sub && !actual.puntos.length && s.length < 160) { actual.sub = izq; if (lado) actual.lado = actual.lado ? `${actual.lado} · ${lado}` : lado; }
    else if (actual && !cabeza) actual.puntos.push(s.replace(/\t/g, ' '));
    else r.push({ titulo: '', lado: '', sub: '', puntos: [s.replace(/\t/g, ' ')] });
    previa = l;
  }
  return r.filter((b) => b.titulo || b.puntos.length);
}

const CONTACTO = /@|\+?\d[\d\s().-]{8,}\d|github|linkedin|https?:|www\.|\.(com|app|dev|io)\b/i;
export const idiomaDe = (s: string): Idioma => ((plano(s).match(/\b(the|and|with|for|of|to|in|my|a)\b/g)?.length ?? 0) > (plano(s).match(/\b(de|la|el|y|con|para|en|los|que|un|una)\b/g)?.length ?? 0) ? 'en' : 'es');

// Convierte texto pegado en renglones iguales a los del PDF
export const lineasDeTexto = (s: string): Linea[] => ordenarLineas(repararLetras(s).replace(/\t/g, '\u0003')).split('\n').map((texto) => ({ texto: texto.replace(/\s*\u0003+\s*/g, '\t') }));

export function leerCv(lineas: Linea[]): CV {
  const partes = new Map<Parte, Linea[]>();
  const cabeza: Linea[] = [];
  let actual: Parte | null = null;
  for (const l of lineas) {
    const p = parteDe(l.texto);
    if (p) { actual = p; if (!partes.has(p)) partes.set(p, []); continue; }
    if (actual) partes.get(actual)!.push(l); else if (l.texto.trim()) cabeza.push(l);
  }
  const de = (p: Parte) => partes.get(p) ?? [];
  const limpias = cabeza.map((l) => l.texto.replace(/^#\s*/, '').replace(/\t/g, ' · ').trim());
  const nombre = limpias[0] && !CONTACTO.test(limpias[0]) && limpias[0].split(/\s+/).length <= 7 ? limpias[0] : '';
  const resto = limpias.slice(nombre ? 1 : 0);
  // Un renglón corto con idiomas y su nivel también es un dato, no parte del resumen
  const esDato = (s: string) => CONTACTO.test(s) || (s.length < 90 && LENGUAS_RE.some(([, r]) => r.test(plano(s))) && Boolean(gradoDe(plano(s))));
  const contacto = resto.filter(esDato);
  const sueltas = resto.filter((s) => !esDato(s));
  const habilidades: CV['habilidades'] = [];
  for (const { texto } of de('habilidades')) {
    const s = texto.replace(/^[•▪●◦#]\s*|^[-–*]\s+/, '').trim();
    if (!s) continue;
    const m = /^([^\t:]{2,40})(?:\t|:\s+)(.+)$/.exec(s);
    if (m) habilidades.push({ grupo: m[1].trim(), texto: m[2].replace(/\t/g, ' ').trim() });
    else if (habilidades.length && !/[,;·|]/.test(s.slice(0, 40)) && !habilidadesEn(s).length) habilidades.at(-1)!.texto += ` ${s}`;
    else habilidades.push({ grupo: '', texto: s });
  }
  const unidas = (p: Parte) => de(p).map((l) => l.texto.replace(/\t/g, ' ').trim()).filter(Boolean).join(' ');
  const lenguas = unidas('lenguas');
  return {
    idioma: idiomaDe(lineas.map((l) => l.texto).join(' ')), nombre, contacto: [...contacto, lenguas].filter(Boolean).join(' · ').replace(/·\s*·/g, '·').replace(/^[·\s]+|[·\s]+$/g, ''), titular: sueltas[0] ?? '',
    resumen: unidas('resumen') || sueltas.slice(1).join(' '), habilidades, experiencia: bloquesDe(de('experiencia')), proyectos: bloquesDe(de('proyectos')), estudios: bloquesDe(de('estudios')), otros: bloquesDe(de('otros')),
  };
}

const LENGUA: [Lengua, string][] = [
  ['es', 'espanol|castellano|spanish'], ['en', 'ingles|english'], ['pt', 'portugues|portuguese'], ['fr', 'frances|french'], ['de', 'aleman|german'], ['it', 'italiano|italian'], ['nl', 'holandes|neerlandes|dutch'], ['pl', 'polaco|polish'], ['ru', 'ruso|russian'],
  ['zh', 'chino|mandarin|chinese'], ['ja', 'japones|japanese'], ['ko', 'coreano|korean'], ['ar', 'arabe|arabic'], ['hi', 'hindi'], ['he', 'hebreo|hebrew'], ['sv', 'sueco|swedish'], ['tr', 'turco|turkish'], ['uk', 'ucraniano|ukrainian'], ['cs', 'checo|czech'], ['ro', 'rumano|romanian'],
];
export const LENGUAS_RE: [Lengua, RegExp][] = LENGUA.map(([l, p]) => [l, new RegExp(`\\b(?:${p})\\b`)]);
const GRADO: [Grado, RegExp][] = [
  ['nativo', /nativ[oa]?|native|matern[oa]|mother tongue|bilingual|bilingue/], ['C2', /\bc2\b/], ['C1', /\bc1\b|avanzado|advanced|fluent|fluido|proficient|full professional/], ['B2', /\bb2\b|upper[- ]intermediate|intermedio[- ]alto|professional|conversational|profesional/],
  ['B1', /\bb1\b|intermedi(?:o|ate)/], ['A2', /\ba2\b|elemental|elementary/], ['A1', /\ba1\b|basic[oa]?|principiante|beginner/],
];
export const gradoDe = (s: string): Grado | undefined => GRADO.find(([, r]) => r.test(s))?.[0];

const ROLES: [Puesto, RegExp][] = [
  ['fullstack', /full[\s-]?stack|software (engineer|developer)|(desarrollador|ingeniero)[a-z()/]* de software/], ['backend', /back[\s-]?end|java\b|spring|node|\.net|python|django|laravel/], ['frontend', /front[\s-]?end|react|angular|vue/],
  ['movil', /android|ios|movil|mobile|flutter|react native/], ['ia', /\b(ia|ai|llm|rag|machine learning|ml)\b/], ['datos', /\b(datos|data)\b/], ['devops', /devops|sre|cloud|nube/], ['qa', /\bqa\b|test/], ['soporte', /soporte|support/], ['seguridad', /seguridad|security/],
];

// Propone un perfil a partir de los CV; la persona lo corrige antes de usarlo
export function proponer(cvs: CV[], hoy = new Date()): Perfil {
  const usos = new Map<string, number>();
  const vistas = new Set<string>();
  for (const cv of cvs) {
    const hechos = [...cv.experiencia, ...cv.proyectos].flatMap((b) => {
      const s = [b.titulo, b.lado, b.sub, ...b.puntos].join('\n');
      // "Otros: A (…), B (…)" cuenta como varios proyectos
      return /^(otros|also|other|additional|ademas)\b/.test(plano(b.titulo || b.puntos[0] || '')) ? s.split(/\),\s*/) : [s];
    });
    const aqui = new Map<string, number>();
    for (const h of hechos) for (const id of conImplicitas(habilidadesEn(h).map((x) => x.id))) aqui.set(id, (aqui.get(id) ?? 0) + 1);
    for (const [id, n] of aqui) { usos.set(id, Math.max(usos.get(id) ?? 0, n)); vistas.add(id); }
    for (const id of conImplicitas(habilidadesEn([cv.titular, cv.resumen, ...cv.habilidades.map((h) => `${h.grupo}: ${h.texto}`), ...cv.estudios.flatMap((b) => [b.sub, ...b.puntos]), ...cv.otros.flatMap((b) => [b.titulo, ...b.puntos])].join('\n')).map((x) => x.id))) vistas.add(id);
  }
  const lenguas = new Map<Lengua, Grado>();
  let termina = '';
  let titulo: Perfil['titulo'] = 'no';
  let huso: number | null = null;
  const puestos = new Set<Puesto>();
  for (const cv of cvs) {
    const datos = plano(`${cv.contacto} · ${cv.resumen}`);
    for (const [l, r] of LENGUAS_RE) {
      const m = r.exec(datos);
      // El nivel va después del idioma o justo antes, como en "Native Spanish"
      const g = m && (gradoDe(datos.slice(m.index, m.index + 45).split(/·|\||;|\n/)[0]) ?? gradoDe(datos.slice(Math.max(0, m.index - 25), m.index).split(/[·|;,\n]/).at(-1)!));
      if (g) lenguas.set(l, g);
    }
    const u = /(?:utc|gmt)\s?([-−+]\s?\d{1,2})/.exec(datos);
    if (u) huso = Number(u[1].replace('−', '-').replace(/\s/g, ''));
    const e = plano(cv.estudios.flatMap((b) => [b.titulo, b.lado, b.sub]).join(' '));
    if (/ingenier|licenciatur|bachelor|b\.?\s?(eng|sc|s)\b|degree|master|maestria|tecnico superior/.test(e)) {
      const fin = new RegExp(MES, 'g');
      const fechas = [...e.matchAll(fin)].map((m) => clave(Number(m[3]), mesDe(m[1], m[2]) || 12)).sort();
      termina = fechas.at(-1) ?? termina;
      titulo = /titulad|degree awarded|cedula/.test(e) || (termina && termina < clave(hoy.getFullYear() - 1, hoy.getMonth() + 1)) ? 'titulado' : 'cursando';
    }
    for (const [p, r] of ROLES) if (r.test(plano(cv.titular))) puestos.add(p);
  }
  if (puestos.has('backend') && puestos.has('frontend')) puestos.add('fullstack');
  const libre = termina && titulo === 'cursando' ? new Date(Number(termina.slice(0, 4)), Number(termina.slice(5)), 1) : hoy;
  const desde = libre > hoy ? libre : hoy;
  return {
    ...PERFIL_VACIO,
    habilidades: [...vistas].map((id) => ({ id, dominio: ((usos.get(id) ?? 0) >= 2 ? 'fuerte' : usos.get(id) ? 'usado' : 'basico') as Dominio })),
    lenguas: lenguas.size ? [...lenguas].map(([lengua, grado]) => ({ lengua, grado })) : PERFIL_VACIO.lenguas,
    meses: Math.max(0, ...cvs.map((cv) => mesesDe(cv.experiencia, hoy))), titulo, termina, puestos: [...puestos], desde: clave(desde.getFullYear(), desde.getMonth() + 1), huso: huso ?? PERFIL_VACIO.huso,
  };
}
