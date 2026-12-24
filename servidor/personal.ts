import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { huella, type Datos } from '../comun/nucleo.ts';
import { analizar, type Analisis } from '../comun/requisitos.ts';
import type { Vacante } from '../comun/tipos.ts';
import { enBloque, type BD } from './bd.ts';

export function crearDatos(bd: BD): Datos {
  const uno = bd.prepare('SELECT valor FROM dato WHERE clave = ?');
  const poner = bd.prepare('INSERT INTO dato (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor');
  const quitar = bd.prepare('DELETE FROM dato WHERE clave = ?');
  const con = bd.prepare('SELECT clave FROM dato WHERE substr(clave, 1, ?) = ? ORDER BY clave');
  return {
    leer: (k) => { const f = uno.get(k) as { valor: string } | undefined; return f ? JSON.parse(f.valor) : null; },
    poner: (k, v) => { poner.run(k, JSON.stringify(v)); },
    quitar: (k) => { quitar.run(k); },
    claves: (p) => (con.all(p.length, p) as { clave: string }[]).map((x) => x.clave),
  };
}

// Si cambia el código que lee los anuncios, lo guardado deja de valer
const version = () => { const h = createHash('sha256'); for (const f of ['requisitos', 'habilidades', 'lugar', 'leerCv', 'texto']) h.update(readFileSync(join(import.meta.dirname, '..', 'comun', `${f}.ts`))); return h.digest('hex').slice(0, 12); };

// Guarda lo leído de cada anuncio y adelanta el resto en ratos libres, sin trabar las respuestas
export function crearLector(bd: BD, vacantes: () => Vacante[], v0 = version()) {
  const poner = bd.prepare('INSERT INTO analisis (id, huella, datos) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET huella = excluded.huella, datos = excluded.datos');
  let memoria: Map<string, { huella: string; a: Analisis }> | null = null;
  const huellas = new WeakMap<Vacante, string>();
  const huellaDe = (v: Vacante) => { let h = huellas.get(v); if (!h) huellas.set(v, (h = `${v0}:${huella(`${v.titulo}\n${v.empresa}\n${v.texto}\n${v.oculto}\n${v.husos}`)}`)); return h; };
  const todo = () => (memoria ??= new Map((bd.prepare('SELECT id, huella, datos FROM analisis').all() as { id: string; huella: string; datos: string }[]).filter((x) => x.huella.startsWith(v0)).map((x) => [x.id, { huella: x.huella, a: JSON.parse(x.datos) as Analisis }])));
  let enMarcha: Promise<void> | null = null;

  function analisis(v: Vacante, urge: boolean): Analisis | null {
    const ya = todo().get(v.id);
    if (ya?.huella === huellaDe(v)) return ya.a;
    if (!urge) { void adelantar(); return null; }
    const a = analizar(v);
    todo().set(v.id, { huella: huellaDe(v), a });
    if (v.primera) poner.run(v.id, huellaDe(v), JSON.stringify(a));
    return a;
  }
  async function recorrer() {
    const lista = vacantes();
    const faltan = lista.filter((v) => todo().get(v.id)?.huella !== huellaDe(v));
    for (let i = 0; i < faltan.length; i += 5) {
      await new Promise((ok) => setImmediate(ok));
      enBloque(bd, () => { for (const v of faltan.slice(i, i + 5)) analisis(v, true); });
    }
    const vivas = new Set(lista.map((v) => v.id));
    const viejas = [...todo().keys()].filter((id) => !vivas.has(id));
    const borrar = bd.prepare('DELETE FROM analisis WHERE id = ?');
    for (const id of viejas) { todo().delete(id); borrar.run(id); }
  }
  const adelantar = (): Promise<void> => (enMarcha ??= recorrer().catch((e) => console.error(e)).finally(() => { enMarcha = null; }));
  return { analisis, adelantar };
}
