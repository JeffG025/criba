import { CAMBIO_FIJO, type Cambio } from '../comun/dinero.ts';
import { HORA, type Red } from './red.ts';

// Tipo de cambio de referencia, una vez al día; si falla se queda el último conocido
export function crearCambio(red: Red) {
  let actual: Cambio = CAMBIO_FIJO;
  const actualizar = async () => {
    try {
      const d = JSON.parse(await red.pedir('https://api.frankfurter.dev/v1/latest?base=USD', 20 * HORA)) as { date?: string; rates?: Record<string, number> };
      if (d.rates && d.rates.MXN > 1 && d.date && d.date !== actual.fecha) actual = { fecha: d.date, tasas: { USD: 1, ...d.rates } };
      else if (d.rates && Object.keys(actual.tasas).length < 3) actual = { fecha: d.date ?? actual.fecha, tasas: { USD: 1, ...d.rates } };
    } catch { /* se conserva el anterior */ }
  };
  return { cambio: () => actual, programar: () => { void actualizar(); return setInterval(() => void actualizar(), 6 * HORA); }, actualizar };
}
