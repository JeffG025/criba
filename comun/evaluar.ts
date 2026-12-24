import { porMes, type Cambio } from './dinero.ts';
import { cercanaDe, conImplicitas, habilidad, habilidadesEn } from './habilidades.ts';
import { apertura, MEXICO, tituloDeFuera } from './lugar.ts';
import { GRADOS, type CV, type Dominio, type Grado, type Lengua, type Perfil, type Puesto } from './perfil.ts';
import type { Alerta, Analisis, Requisito } from './requisitos.ts';
import { plano } from './texto.ts';
import type { Vacante } from './tipos.ts';

export const CLASES = ['alta', 'media', 'baja'] as const;
export type Clase = (typeof CLASES)[number];
export const MOTIVOS = ['pais', 'nivel', 'anios', 'idioma', 'texto-idioma', 'modalidad', 'horario', 'estudiante', 'sueldo'] as const;
export type Motivo = (typeof MOTIVOS)[number];
export type Tema = Motivo | 'habilidad' | 'puesto' | 'estudios' | 'visa' | 'oficina' | 'otra' | 'sin-anios';
// Un renglón de la explicación: qué tema, qué dato y la frase del anuncio que lo sostiene
export interface Punto { tema: Tema; frase: string; ids?: string[]; uno?: boolean; dominio?: Dominio; cercana?: string; oculta?: boolean; opcional?: boolean; numero?: number; tengo?: number; lengua?: Lengua; grado?: Grado; mio?: Grado; puesto?: Puesto }
export interface Descarte extends Punto { tema: Motivo }
export interface Escenario { tipo: 'hoy' | 'adaptar' | 'aprender' | 'proyecto'; clase: Clase; ids: string[]; semanas: number }
export interface Evaluacion {
  descartes: Descarte[];
  clase: Clase;
  puntos: number;
  cumple: Punto[];
  falta: Punto[];
  dudoso: Punto[];
  escenarios: Escenario[];
  alertas: Alerta[];
}

// Lo que se deriva una vez del perfil y se usa con todas las vacantes
export interface Persona { p: Perfil; tiene: Map<string, Dominio>; ids: Set<string>; visibles: { es: Set<string>; en: Set<string> } | null; ajuste: number }
const FUERZA: Record<Dominio, number> = { basico: 0.55, usado: 0.9, fuerte: 1 };
const textoDe = (cv: CV) => JSON.stringify([cv.titular, cv.resumen, cv.habilidades, cv.experiencia, cv.proyectos, cv.estudios, cv.otros]).replace(/[{}[\]"\\]/g, ' ');
export function persona(p: Perfil, cvs: Partial<Record<'es' | 'en', CV>> = {}, ajuste = 0): Persona {
  const tiene = new Map<string, Dominio>();
  for (const h of [...p.habilidades].sort((a, b) => FUERZA[b.dominio] - FUERZA[a.dominio])) for (const id of conImplicitas([h.id])) if (!tiene.has(id)) tiene.set(id, h.dominio);
  const ver = (cv?: CV) => (cv ? new Set(habilidadesEn(textoDe(cv)).map((h) => h.id)) : null);
  const [es, en] = [ver(cvs.es), ver(cvs.en)];
  return { p, tiene, ids: new Set(tiene.keys()), visibles: es || en ? { es: (es ?? en)!, en: (en ?? es)! } : null, ajuste };
}

// Prácticas que casi cualquiera menciona; pesan menos que una tecnología
export const BLANDAS = new Set(['git', 'agil', 'revision', 'depurar', 'poo', 'algoritmos', 'requerimientos', 'pruebas', 'soporte', 'ux', 'responsivo', 'asistentes', 'arquitectura', 'cicd', 'observabilidad', 'seguridad', 'accesibilidad']);
const PESO: Record<Requisito['peso'], number> = { titulo: 3, pide: 2, menciona: 0.35, suma: 0 };
const peso = (q: Requisito) => PESO[q.peso] * (q.peso !== 'titulo' && q.ids.every((id) => BLANDAS.has(id)) ? 0.35 : 1);

type Extra = { mostrar?: boolean; sumar?: Map<string, number> };
function valor(q: Requisito, z: Persona, vis: Set<string> | null, e: Extra): number {
  let v = 0;
  for (const id of q.ids) {
    const d = z.tiene.get(id);
    // Lo que sabe pero su CV no dice cuenta a medias hasta que lo ponga
    if (d) v = Math.max(v, FUERZA[d] * (vis && !vis.has(id) && !e.mostrar ? 0.6 : 1)); else if (cercanaDe(id, z.ids)) v = Math.max(v, q.flexible ? 0.55 : 0.35);
    v = Math.max(v, e.sumar?.get(id) ?? 0);
  }
  return v;
}

const UMBRAL: Record<'alta' | 'media', number> = { alta: 0.66, media: 0.44 };
interface Marco { resta: number; tope: Clase }
function medir(a: Analisis, z: Persona, m: Marco, e: Extra = {}): { puntos: number; clase: Clase } {
  const vis = z.visibles?.[a.lengua === 'es' ? 'es' : 'en'] ?? null;
  let suma = 0;
  let total = 0;
  let tope = m.tope;
  let claros = 0;
  for (const q of a.requisitos) {
    const w = peso(q);
    const v = valor(q, z, vis, e);
    if (!w) { suma += v * 0.12; continue; }
    if (q.peso !== 'menciona') claros++;
    total += w;
    suma += w * v;
    // Lo que va en el título es el corazón del puesto
    if (q.peso === 'titulo' && v < 0.5 && !q.ids.every((id) => BLANDAS.has(id))) tope = v < 0.3 ? 'baja' : menor(tope, 'media');
  }
  if (claros < 3) tope = menor(tope, 'media');
  // Con pocos requisitos leídos, el resultado se acerca al centro
  const puntos = (suma + 0.45 * 2) / (total + 2) - m.resta;
  const clase: Clase = puntos >= UMBRAL.alta + z.ajuste ? 'alta' : puntos >= UMBRAL.media + z.ajuste ? 'media' : 'baja';
  return { puntos, clase: menor(clase, tope) };
}
const menor = (a: Clase, b: Clase): Clase => (CLASES.indexOf(a) > CLASES.indexOf(b) ? a : b);

const DIA = 86400_000;
const ESPECIFICA = /\b(latam|latin america\w*|latinoamerica|america latina|americas)\b/;
const TAJANTE = /\b(must|only|required|authorized|eligible|solo|unicamente|debes?|indispensable|citizens?|clearance)\b/;

// Horas por día en que se cruzan la jornada del huso pedido y la ventana de la persona
export function horasJuntas(huso: number, p: Pick<Perfil, 'huso' | 'horaMin' | 'horaMax'>, de = 9, a = 17): number {
  let mejor = 0;
  for (const vuelta of [-24, 0, 24]) mejor = Math.max(mejor, Math.min(a - huso + vuelta, p.horaMax - p.huso) - Math.max(de - huso + vuelta, p.horaMin - p.huso));
  return Math.max(0, Math.min(a - de, mejor));
}

export type Evaluable = Pick<Vacante, 'titulo' | 'empresa' | 'lugares' | 'modalidad' | 'niveles' | 'sueldo' | 'publicada' | 'primera' | 'inicial' | 'postulantes' | 'enlaces'>;
export function evaluar(v: Evaluable, a: Analisis, z: Persona, cambio: Cambio, ahora = Date.now(), completo = true): Evaluacion {
  const { p } = z;
  const descartes: Descarte[] = [];
  const cumple: Punto[] = [];
  const falta: Punto[] = [];
  const dudoso: Punto[] = [];
  let resta = 0;
  let tope: Clase = 'alta';

  // Ubicación: manda el texto; la etiqueta decide cuando el texto calla
  const etiqueta = apertura(v.lugares, v.modalidad);
  const deEtiqueta = v.lugares.slice(0, 4).join(', ');
  const deAqui = v.lugares.some((l) => MEXICO.test(plano(l)) || ESPECIFICA.test(plano(l)));
  const dice = a.lugar?.dice;
  if (dice === 'no' && (!deAqui || TAJANTE.test(plano(a.lugar!.frase)))) descartes.push({ tema: 'pais', frase: a.lugar!.frase });
  else if (dice === 'no' || dice === 'duda') { dudoso.push({ tema: 'pais', frase: a.lugar!.contra || a.lugar!.frase }); tope = 'media'; }
  else if (etiqueta === 'no' && dice !== 'si') descartes.push({ tema: 'pais', frase: deEtiqueta });
  else if (etiqueta === 'duda' && !dice && tituloDeFuera(v.titulo)) descartes.push({ tema: 'pais', frase: v.titulo });
  else if (dice === 'si' && etiqueta !== 'no') { cumple.push({ tema: 'pais', frase: a.lugar!.frase }); if (deAqui || MEXICO.test(plano(a.lugar!.frase)) || ESPECIFICA.test(plano(a.lugar!.frase))) resta -= 0.05; }
  else if (etiqueta === 'si') cumple.push({ tema: 'pais', frase: deEtiqueta });
  else { dudoso.push({ tema: 'pais', frase: dice === 'si' ? a.lugar!.frase : deEtiqueta }); tope = 'media'; }
  if (a.visa && !descartes.length) { dudoso.push({ tema: 'visa', frase: a.visa }); resta += 0.03; }

  if (!p.modalidades.includes(v.modalidad)) descartes.push({ tema: 'modalidad', frase: deEtiqueta });
  else if (a.presencial && !p.modalidades.includes('hibrido')) { dudoso.push({ tema: 'oficina', frase: a.presencial }); tope = 'media'; }

  if (v.niveles.length && !v.niveles.some((n) => p.niveles.includes(n))) descartes.push({ tema: 'nivel', frase: v.titulo });
  const anios = p.meses / 12;
  const generales = a.anios.filter((x) => !x.de).map((x) => x.min);
  const pedidos = Math.max(0, ...generales, ...a.anios.filter((x) => x.de).map((x) => x.min));
  if (pedidos) {
    const x = a.anios.find((y) => y.min === pedidos)!;
    const punto: Punto = { tema: 'anios', frase: x.frase, numero: pedidos, tengo: p.meses, ids: x.de ? [x.de] : undefined };
    const faltan = pedidos - anios;
    if (pedidos > p.aniosTope) descartes.push(punto as Descarte);
    else if (faltan <= 0.1) cumple.push(punto);
    else if (faltan <= 0.75) { dudoso.push(punto); resta += 0.05; } else { falta.push(punto); resta += 0.07 * Math.min(3, faltan) + 0.03; tope = menor(tope, 'media'); }
  } else if (v.niveles.some((n) => n === 'junior' || n === 'practicas')) { cumple.push({ tema: 'nivel', frase: v.titulo }); resta -= 0.08; }
  else if (v.niveles.includes('medio') && anios < 2) { falta.push({ tema: 'nivel', frase: v.titulo }); resta += 0.12; }
  else if (!v.niveles.length && anios < 2) { dudoso.push({ tema: 'sin-anios', frase: '' }); resta += 0.05; }

  if (p.puestos.length && a.puesto !== 'otro') {
    if (p.puestos.includes(a.puesto)) cumple.push({ tema: 'puesto', frase: v.titulo, puesto: a.puesto }); else { dudoso.push({ tema: 'puesto', frase: v.titulo, puesto: a.puesto }); resta += 0.1; }
  } else if (p.puestos.length) resta += 0.1;

  // Idiomas: primero el del propio anuncio y luego los que pide
  const mio = new Map(p.lenguas.map((l) => [l.lengua, l.grado]));
  if (!mio.has(a.lengua)) descartes.push({ tema: 'texto-idioma', frase: '', lengua: a.lengua });
  for (const l of a.lenguas) {
    const g = mio.get(l.lengua);
    const punto: Punto = { tema: 'idioma', frase: l.frase, lengua: l.lengua, grado: l.grado, mio: g, opcional: l.suma };
    const otro = a.lenguas.some((x) => x !== l && x.frase === l.frase && mio.has(x.lengua)) && /\b(or|o|u)\b|\//.test(plano(l.frase));
    const lejos = g ? GRADOS.indexOf(l.grado) - GRADOS.indexOf(g) : 9;
    if (lejos <= 0) cumple.push(punto);
    else if (l.suma || otro) continue;
    else if (lejos === 1) { dudoso.push(punto); resta += 0.02; }
    else if (g ? l.firme && lejos > 2 : l.firme) descartes.push(punto as Descarte);
    else { dudoso.push(punto); resta += 0.08; }
  }

  const h = a.horario;
  if (h && (h.husos.length || h.noche)) {
    const cerca = h.husos.length ? Math.min(...h.husos.map((x) => Math.abs(x - p.huso))) : 0;
    const juntas = h.husos.length ? Math.max(...h.husos.map((x) => horasJuntas(x, p))) : 8;
    const pide = h.horas ?? (h.margen !== null ? Math.max(1, 8 - h.margen) : 7);
    const punto: Punto = { tema: 'horario', frase: h.frase, numero: Math.round(juntas), tengo: pide };
    if (h.noche && p.horaMax < 24) dudoso.push(punto);
    else if (h.margen !== null ? cerca <= h.margen : juntas >= pide) { if (h.frase) cumple.push(punto); }
    else if (juntas >= Math.min(4, pide)) { dudoso.push(punto); resta += 0.04; }
    else if (h.frase) descartes.push(punto as Descarte);
  }

  if (a.inscrito && p.titulo !== 'cursando') descartes.push({ tema: 'estudiante', frase: a.inscrito }); else if (a.inscrito) dudoso.push({ tema: 'estudiante', frase: a.inscrito });
  if (a.estudios) {
    const punto: Punto = { tema: 'estudios', frase: a.estudios.frase };
    if (a.estudios.posgrado) { falta.push(punto); resta += 0.08; } else if (p.titulo === 'titulado' || a.estudios.equivale) cumple.push(punto); else if (p.titulo === 'cursando') { dudoso.push(punto); resta += 0.03; } else { falta.push(punto); resta += 0.06; }
  }

  for (const o of a.otras) { dudoso.push({ tema: 'otra', frase: o.frase, opcional: !o.firme || undefined }); resta += o.firme ? 0.04 : 0.015; if (o.firme) tope = menor(tope, 'media'); }

  const sueldo = v.sueldo ?? a.sueldo;
  const mes = sueldo && p.sueldoMin ? porMes(sueldo, 'USD', cambio) : null;
  if (mes && (mes.max ?? mes.min ?? Infinity) < p.sueldoMin!) descartes.push({ tema: 'sueldo', frase: a.sueldoFrase, numero: Math.round(mes.max ?? mes.min!), tengo: p.sueldoMin! });

  // Señales de alerta que dependen del día y de la ficha
  const alertas = [...a.alertas];
  const edad = Math.round((ahora - (v.publicada ?? v.primera)) / DIA);
  if (!v.empresa.trim()) alertas.push({ tipo: 'sin-empresa', frase: '' });
  if (v.inicial && v.publicada && v.publicada - v.inicial > 14 * DIA) alertas.push({ tipo: 'republicada', frase: '', dias: Math.round((ahora - v.inicial) / DIA) });
  if (edad > 45) alertas.push({ tipo: 'vieja', frase: '', dias: edad });
  if (alertas.some((x) => x.tipo === 'dinero' || x.tipo === 'datos-bancarios')) tope = 'baja'; else if (alertas.some((x) => ['sin-pago', 'comision', 'mensajeria'].includes(x.tipo))) tope = menor(tope, 'media');
  resta += Math.min(0.08, Math.max(0, edad - 14) * 0.002) + ((v.postulantes ?? 0) > 200 ? 0.04 : 0);

  const marco: Marco = { resta, tope };
  const hoy = medir(a, z, marco);
  const r: Evaluacion = { descartes, ...hoy, cumple, falta, dudoso, escenarios: [], alertas };
  if (!completo) return r;

  const vis = z.visibles?.[a.lengua === 'es' ? 'es' : 'en'] ?? null;
  const calladas: string[] = [];
  const huecos: { id: string; w: number; semanas: number }[] = [];
  const dichas = new Set<string>();
  for (const q of a.requisitos) {
    const con = q.ids.filter((id) => z.tiene.has(id)).sort((x, y) => FUERZA[z.tiene.get(y)!] - FUERZA[z.tiene.get(x)!])[0];
    // Cada habilidad sale una vez, aunque el anuncio la repita
    if (con ? dichas.has(con) : q.ids.every((id) => dichas.has(id))) continue;
    for (const id of con ? [con] : q.ids) dichas.add(id);
    const opcional = q.peso === 'suma' || q.peso === 'menciona' || undefined;
    const punto: Punto = { tema: 'habilidad', frase: q.frase, ids: con ? [con] : q.ids, uno: q.uno, opcional };
    if (con) {
      const oculta = Boolean(vis && !vis.has(con)) || undefined;
      if (oculta && q.peso !== 'menciona') calladas.push(con);
      punto.dominio = z.tiene.get(con);
      punto.oculta = oculta;
      (punto.dominio === 'basico' && !opcional ? dudoso : cumple).push(punto);
      continue;
    }
    const cerca = q.ids.map((id) => cercanaDe(id, z.ids)).find(Boolean);
    if (q.peso === 'menciona') continue;
    if (cerca && !opcional) dudoso.push({ ...punto, cercana: cerca }); else falta.push({ ...punto, cercana: cerca });
    if (!opcional) { const id = [...q.ids].sort((x, y) => semanasDe(x, z) - semanasDe(y, z))[0]; huecos.push({ id, w: peso(q), semanas: semanasDe(id, z) }); }
  }
  // Aprender: hasta tres faltantes que más pesan por semana de estudio
  const plan = huecos.sort((x, y) => y.w / (y.semanas + 1) - x.w / (x.semanas + 1)).slice(0, 3).filter((x) => x.semanas <= 12);
  const ids = plan.map((x) => x.id);
  const semanas = plan.reduce((s, x) => s + x.semanas, 0);
  r.escenarios = [
    { tipo: 'hoy', clase: hoy.clase, ids: [], semanas: 0 },
    { tipo: 'adaptar', clase: medir(a, z, marco, { mostrar: true }).clase, ids: [...new Set(calladas)], semanas: 0 },
    ...(ids.length ? [
      { tipo: 'aprender' as const, clase: medir(a, z, marco, { mostrar: true, sumar: new Map(ids.map((id) => [id, FUERZA.basico])) }).clase, ids, semanas },
      { tipo: 'proyecto' as const, clase: medir(a, z, marco, { mostrar: true, sumar: new Map(ids.map((id) => [id, FUERZA.usado])) }).clase, ids, semanas: semanas + 3 },
    ] : []),
  ];
  return r;
}
// Con una habilidad parecida, aprender la nueva toma menos de la mitad
export const semanasDe = (id: string, z: Persona) => Math.max(1, Math.round((habilidad(id)?.semanas ?? 6) * (cercanaDe(id, z.ids) ? 0.4 : 1)));

export interface Puerta { id: string; piden: number; suben: number; semanas: number; con: string }
// Qué habilidad nueva subiría de nivel más vacantes que hoy no están descartadas
export function puertas(lista: { a: Analisis; e: Evaluacion }[], z: Persona): Puerta[] {
  const r = new Map<string, Puerta>();
  for (const { a, e } of lista) {
    if (e.descartes.length || e.clase === 'alta') continue;
    const base = medir(a, z, { resta: 0, tope: 'alta' });
    const piden = new Set(a.requisitos.filter((q) => q.peso === 'pide' || q.peso === 'titulo').flatMap((q) => (q.ids.some((id) => z.tiene.has(id)) ? [] : q.ids)));
    for (const id of piden) {
      if (BLANDAS.has(id)) continue;
      const x = r.get(id) ?? { id, piden: 0, suben: 0, semanas: semanasDe(id, z), con: cercanaDe(id, z.ids) };
      x.piden++;
      const luego = medir(a, z, { resta: 0, tope: 'alta' }, { sumar: new Map([[id, FUERZA.usado]]) });
      const corre = luego.puntos - base.puntos;
      const [antes, nuevo] = [e.puntos, e.puntos + corre];
      if (['media', 'alta'].some((c) => antes < UMBRAL[c as 'media' | 'alta'] + z.ajuste && nuevo >= UMBRAL[c as 'media' | 'alta'] + z.ajuste)) x.suben++;
      r.set(id, x);
    }
  }
  return [...r.values()].sort((x, y) => y.suben - x.suben || y.piden - x.piden).slice(0, 6);
}
