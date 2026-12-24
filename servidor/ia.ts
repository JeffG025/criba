import { Falla } from '../comun/falla.ts';
import type { Ia } from '../comun/tareas.ts';

export interface Config { clave: string; modelo: string; base: string; esperaMs?: number }
const REINTENTAR = new Set([500, 503, 529]);

export const deEntorno = (e: Record<string, string | undefined>): Config => ({ clave: e.GEMINI_API_KEY?.trim() ?? '', modelo: e.GEMINI_MODELO?.trim() || 'gemini-flash-lite-latest', base: e.GEMINI_BASE?.trim() || 'https://generativelanguage.googleapis.com/v1beta' });

export function crearGemini(cfg: Config, buscar: typeof fetch = fetch): Ia | null {
  if (!cfg.clave) return null;
  return {
    modelo: cfg.modelo,
    async pedir(sistema, texto, esquema) {
      const body = JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: 'user', parts: [{ text: texto }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: esquema } });
      for (let intento = 1; ; intento++) {
        let r: Response;
        try { r = await buscar(`${cfg.base}/models/${cfg.modelo}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.clave }, body, signal: AbortSignal.timeout(60_000) }); } catch (e) { throw new Falla((e as Error).name === 'TimeoutError' ? 'tardo' : 'red', 504); }
        if (r.ok) {
          const d = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
          try { return JSON.parse(d.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''); } catch { throw new Falla('ia-forma'); }
        }
        await r.body?.cancel();
        if (REINTENTAR.has(r.status) && intento < 3) { await new Promise((ok) => setTimeout(ok, (cfg.esperaMs ?? 900) * intento)); continue; }
        if (r.status === 429) throw new Falla('ia-cuota', 429);
        if ([400, 401, 403, 404].includes(r.status)) throw new Falla('ia-clave', 502, String(r.status));
        throw new Falla('caida', 502);
      }
    },
  };
}
