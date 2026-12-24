import { gunzipSync, gzipSync } from 'node:zlib';
import { Falla } from '../comun/falla.ts';
import type { BD } from './bd.ts';

export const HORA = 3600_000;
const AGENTE = 'criba/0.1 (personal job search tool)';
const TOPE = 40 * 1024 * 1024;
const REINTENTAR = new Set([408, 425, 429, 500, 502, 503, 504]);
const PAUSA: Record<string, number> = { 'api.lever.co': 1000, 'jobicy.com': 1000, 'remotive.com': 1000 };
export const dormir = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

export interface Red {
  // Devuelve el cuerpo; si lo guardado tiene menos de minMs, no sale a la red
  pedir(url: string, minMs: number): Promise<string>;
}

const esperaPedida = (r: Response): number => {
  const v = r.headers.get('retry-after');
  if (!v) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n * 1000 : Math.max(0, Date.parse(v) - Date.now()) || 0;
};

export function crearRed(bd: BD, buscar: typeof fetch = fetch, esperar = dormir): Red {
  const leer = bd.prepare('SELECT etag, modificado, fecha, cuerpo FROM cache WHERE url = ?');
  const guardar = bd.prepare('INSERT INTO cache (url, etag, modificado, fecha, cuerpo) VALUES (?, ?, ?, ?, ?) ON CONFLICT (url) DO UPDATE SET etag = excluded.etag, modificado = excluded.modificado, fecha = excluded.fecha, cuerpo = excluded.cuerpo');
  const tocar = bd.prepare('UPDATE cache SET fecha = ? WHERE url = ?');
  const turnos = new Map<string, Promise<void>>();

  // Una petición a la vez por sitio, con una pausa entre ellas
  async function enTurno<T>(sitio: string, hacer: () => Promise<T>): Promise<T> {
    const anterior = turnos.get(sitio) ?? Promise.resolve();
    let soltar = () => {};
    turnos.set(sitio, new Promise((ok) => { soltar = ok; }));
    await anterior;
    try { return await hacer(); } finally { void esperar(PAUSA[sitio] ?? 300).then(soltar); }
  }

  async function salir(url: string, cabeceras: Record<string, string>): Promise<Response> {
    for (let intento = 1; ; intento++) {
      let falla: Falla;
      let pausa = 0;
      try {
        const r = await buscar(url, { headers: { 'user-agent': AGENTE, accept: 'application/json, application/rss+xml, */*;q=0.5', ...cabeceras }, signal: AbortSignal.timeout(30_000) });
        if (r.ok || r.status === 304) return r;
        await r.body?.cancel();
        if (!REINTENTAR.has(r.status)) throw new Falla('rechazo', 502, String(r.status));
        falla = new Falla(r.status === 429 ? 'limite' : 'caida', 502, String(r.status));
        pausa = esperaPedida(r);
      } catch (e) {
        if (e instanceof Falla) throw e;
        falla = new Falla((e as Error).name === 'TimeoutError' ? 'tardo' : 'red');
      }
      if (intento >= 3 || pausa > 60_000) throw falla;
      await esperar(Math.max(pausa, 1000 * 2 ** (intento - 1) + Math.random() * 400));
    }
  }

  return {
    async pedir(url, minMs) {
      const g = leer.get(url) as { etag: string; modificado: string; fecha: number; cuerpo: Uint8Array } | undefined;
      const guardado = () => gunzipSync(g!.cuerpo).toString('utf8');
      if (g && Date.now() - g.fecha < minMs) return guardado();
      return enTurno(new URL(url).host, async () => {
        const cabeceras: Record<string, string> = {};
        if (g?.etag) cabeceras['if-none-match'] = g.etag;
        if (g?.modificado) cabeceras['if-modified-since'] = g.modificado;
        const r = await salir(url, cabeceras);
        if (r.status === 304 && g) { tocar.run(Date.now(), url); return guardado(); }
        const datos = Buffer.from(await r.arrayBuffer());
        if (datos.length > TOPE) throw new Falla('larga');
        guardar.run(url, r.headers.get('etag') ?? '', r.headers.get('last-modified') ?? '', Date.now(), gzipSync(datos, { level: 6 }));
        return datos.toString('utf8');
      });
    },
  };
}

export const limpiarCache = (bd: BD) => { bd.prepare('DELETE FROM cache WHERE fecha < ?').run(Date.now() - 72 * HORA); };
