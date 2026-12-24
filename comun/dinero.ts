import type { Periodo, Sueldo } from './tipos.ts';

// Unidades de cada moneda por un dólar
export interface Cambio { fecha: string; tasas: Record<string, number> }
export const CAMBIO_FIJO: Cambio = { fecha: '2026-12-23', tasas: { USD: 1, MXN: 20.045 } };

// Jornada completa: 40 horas por semana
const AL_MES: Record<Periodo, number> = { hora: 520 / 3, dia: 65 / 3, semana: 13 / 3, mes: 1, anio: 1 / 12 };
export interface PorMes { min: number | null; max: number | null }

// Lleva un sueldo a cantidad por mes en la moneda pedida; nulo si no hay cambio para esa moneda
export function porMes(s: Sueldo, moneda: string, c: Cambio): PorMes | null {
  const de = s.moneda === 'USD' ? 1 : c.tasas[s.moneda];
  const a = moneda === 'USD' ? 1 : c.tasas[moneda];
  if (!de || !a) return null;
  const pasar = (n: number | null) => (n === null ? null : (n * AL_MES[s.periodo] * a) / de);
  return { min: pasar(s.min), max: pasar(s.max) };
}
