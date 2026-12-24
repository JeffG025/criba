import type { PorMes } from '../comun/dinero.ts';
import { MEXICO } from '../comun/lugar.ts';
import { plano } from '../comun/texto.ts';
import type { Sueldo } from '../comun/tipos.ts';
import { t } from './textos.ts';

const DIA = 86400_000;
const relativos = new Map<string, Intl.RelativeTimeFormat>();
const relativo = () => { let r = relativos.get(t.dato); if (!r) relativos.set(t.dato, (r = new Intl.RelativeTimeFormat(t.dato, { numeric: 'auto' }))); return r; };

export function haceCuanto(ms: number): string {
  const d = Date.now() - ms;
  if (d < 60_000) return t.ahora;
  if (d < 3600_000) return relativo().format(-Math.floor(d / 60_000), 'minute');
  if (d < DIA) return relativo().format(-Math.floor(d / 3600_000), 'hour');
  if (d < 45 * DIA) return relativo().format(-Math.floor(d / DIA), 'day');
  return d < 700 * DIA ? relativo().format(-Math.round(d / (30.4 * DIA)), 'month') : relativo().format(-Math.floor(d / (365 * DIA)), 'year');
}
export const fechaLarga = (ms: number) => new Date(ms).toLocaleDateString(t.dato, { day: 'numeric', month: 'long', year: 'numeric' });
export const deDia = (dia: string) => { const [a, m, d] = dia.split('-').map(Number); return new Date(a, m - 1, d).getTime(); };

const enRango = (min: number | null, max: number | null, n: (v: number) => string) => (min && max ? (min === max ? n(min) : `${n(min)} ${t.aEntre} ${n(max)}`) : min ? `${t.desde} ${n(min)}` : `${t.hasta} ${n(max!)}`);
export const decirSueldo = (s: Sueldo): string => `${enRango(s.min, s.max, (v) => v.toLocaleString(t.dato, { maximumFractionDigits: 2 }))} ${s.moneda} ${t.periodo[s.periodo]}`;
// Redondea para no aparentar una exactitud que la conversión no tiene
const redondo = (v: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
export const decirMes = (m: PorMes, moneda: string): string => `${enRango(m.min && redondo(m.min), m.max && redondo(m.max), (v) => v.toLocaleString(t.dato, { maximumFractionDigits: 0 }))} ${moneda}`;

export function lugarCorto(lugares: string[], tope = 2): string {
  if (!lugares.length) return t.sinLugar;
  if (lugares.length <= tope) return lugares.join(', ');
  if (lugares.some((l) => MEXICO.test(plano(l)))) return t.mexicoYMas(lugares.length - 1);
  return `${lugares.slice(0, tope).join(', ')} ${t.yMas(lugares.length - tope)}`;
}
