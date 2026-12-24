import { Falla } from '../comun/falla.ts';
import type { Estado, Vacante } from '../comun/tipos.ts';
import { caducar, guardar, leerVacantes } from './almacen.ts';
import type { BD } from './bd.ts';
import type { Fuente } from './fuentes/base.ts';
import { HORA, limpiarCache, type Red } from './red.ts';

const A_LA_VEZ = 6;
interface Marca { ultima_ok: number | null; ultimo_intento: number | null; fallos: number; error: string }

export function crearJunta(bd: BD, red: Red, fuentes: Fuente[], terminos: string[]) {
  const porClave = new Map(fuentes.map((f) => [f.clave, f]));
  const marca = bd.prepare('SELECT ultima_ok, ultimo_intento, fallos, error FROM fuente WHERE clave = ?');
  const bien = bd.prepare(`INSERT INTO fuente (clave, ultima_ok, ultimo_intento) VALUES (?1, ?2, ?2) ON CONFLICT (clave) DO UPDATE SET ultima_ok = ?2, ultimo_intento = ?2, fallos = 0, error = ''`);
  const mal = bd.prepare(`INSERT INTO fuente (clave, ultimo_intento, fallos, error) VALUES (?1, ?2, 1, ?3) ON CONFLICT (clave) DO UPDATE SET ultimo_intento = ?2, fallos = fallos + 1, error = ?3`);
  let avance: Estado['avance'] = null;
  let memoria: Vacante[] | null = null;

  async function una(f: Fuente) {
    try {
      const abiertas = Number((bd.prepare('SELECT count(*) n FROM anuncio WHERE fuente = ? AND cerrada IS NULL').get(f.clave) as { n: number }).n);
      const traidos = await f.traer({ red, terminos });
      // Una respuesta vacía donde había varias se trata como falla, no como cierre
      if (!traidos.length && abiertas > 5) throw new Falla('vacia');
      guardar(bd, f, traidos);
      bien.run(f.clave, Date.now());
    } catch (e) {
      if (!(e instanceof Falla)) console.error(f.clave, e);
      mal.run(f.clave, Date.now(), e instanceof Falla ? e.message : 'servidor');
    }
    memoria = null;
    if (avance) avance.hechas++;
  }

  // Toca cuando pasaron sus horas; si falló, espera cada vez más antes de insistir
  const toca = (f: Fuente, ahora: number) => {
    const m = marca.get(f.clave) as unknown as Marca | undefined;
    if (!m?.ultimo_intento) return true;
    if (m.fallos) return ahora - m.ultimo_intento > Math.min(6, 0.5 * 2 ** (m.fallos - 1)) * HORA;
    return ahora - (m.ultima_ok ?? 0) > f.cada * HORA;
  };

  async function actualizar(todas: boolean): Promise<void> {
    if (avance) return;
    const cola = fuentes.filter((f) => todas || toca(f, Date.now()));
    if (!cola.length) return;
    avance = { hechas: 0, total: cola.length };
    try {
      await Promise.all(Array.from({ length: A_LA_VEZ }, async () => { for (let f = cola.shift(); f; f = cola.shift()) await una(f); }));
      caducar(bd);
      limpiarCache(bd);
    } finally { avance = null; memoria = null; }
  }

  const vacantes = () => (memoria ??= leerVacantes(bd, porClave));
  function estado(): Estado {
    const abiertas = new Map((bd.prepare('SELECT fuente, count(*) n FROM anuncio WHERE cerrada IS NULL GROUP BY fuente').all() as { fuente: string; n: number }[]).map((x) => [x.fuente, Number(x.n)]));
    const v = vacantes();
    const anuncios = [...abiertas.values()].reduce((s, n) => s + n, 0);
    const primer = Math.min(...v.map((x) => x.primera));
    return {
      fuentes: fuentes.map((f) => {
        const m = marca.get(f.clave) as unknown as Marca | undefined;
        return { clave: f.clave, plataforma: f.plataforma, nombre: f.nombre, sitio: f.sitio, credito: f.credito, abiertas: abiertas.get(f.clave) ?? 0, ultimaOk: m?.ultima_ok ?? null, ultimoIntento: m?.ultimo_intento ?? null, error: m?.error ?? '' };
      }),
      avance, anuncios, vacantes: v.length, repetidas: anuncios - v.length, nuevas: v.filter((x) => x.primera > Date.now() - 24 * HORA && x.primera > primer + HORA).length,
    };
  }

  return { actualizar, vacantes, estado, olvidar: () => { memoria = null; }, programar: () => { void actualizar(false); return setInterval(() => void actualizar(false), 10 * 60_000); } };
}
export type Junta = ReturnType<typeof crearJunta>;
