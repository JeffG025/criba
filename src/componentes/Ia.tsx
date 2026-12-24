import { useState } from 'react';
import { Falla } from '../../comun/falla.ts';
import type { EstadoIa } from '../../comun/nucleo.ts';
import type { Lectura } from '../../comun/tareas.ts';
import { permitirIa, segundaLectura } from '../api.ts';
import { decirFalla, idioma, t } from '../textos.ts';
import { Dialogo } from './Dialogo.tsx';

// Pide permiso una sola vez, antes de mandar el CV por primera vez
export function useIa(ia: EstadoIa) {
  const [aceptado, setAceptado] = useState(false);
  const permiso = aceptado || ia.permiso;
  const [pendiente, setPendiente] = useState<(() => void) | null>(null);
  const [ocupada, setOcupada] = useState(false);
  const [error, setError] = useState('');
  async function hacer(tarea: () => Promise<void>) {
    setError('');
    setOcupada(true);
    try { await tarea(); } catch (e) { setError(decirFalla(e instanceof Falla ? e : new Falla('servidor'))); }
    setOcupada(false);
  }
  const pedir = (tarea: () => Promise<void>) => { if (permiso) void hacer(tarea); else setPendiente(() => () => void hacer(async () => { await permitirIa(true); setAceptado(true); await tarea(); })); };
  const dialogo = pendiente && (
    <Dialogo titulo={t.ia.permisoTitulo} cerrar={() => setPendiente(null)}>
      <p>{t.ia.permiso}</p>
      <p>{t.ia.permisoNota}</p>
      <div className="acciones"><button type="button" className="principal" onClick={() => { const f = pendiente; setPendiente(null); f(); }}>{t.ia.acepto}</button><button type="button" className="suave" onClick={() => setPendiente(null)}>{t.ia.ahoraNo}</button></div>
    </Dialogo>
  );
  return { pedir, ocupada, error, dialogo };
}

export function SegundaLectura({ id, ia }: { id: string; ia: EstadoIa }) {
  const { pedir, ocupada, error, dialogo } = useIa(ia);
  const [r, setR] = useState<Lectura & { usadas: number } | null>(null);
  if (!ia.lista) return null;
  return (
    <section className="lectura">
      {!r && <button type="button" className="suave" disabled={ocupada} onClick={() => pedir(async () => setR(await segundaLectura(id, idioma)))}>{ocupada ? t.ia.leyendo : t.ia.leer}</button>}
      {error && <p className="error" role="alert">{error}</p>}
      {r && <>
        <h3>{t.ia.titulo}</h3>
        <p>{r.resumen}</p>
        <ul>{r.puntos.map((p, i) => <li key={i}><em className={`clase clase-${p.cumple === 'si' ? 'alta' : p.cumple === 'no' ? 'no' : 'media'}`}>{t.ia.cumple[p.cumple]}</em> {p.porque}<q>{p.frase}</q></li>)}</ul>
        {r.preparar && <p><b>{t.ia.prepara}:</b> {r.preparar}</p>}
        <p className="nota">{t.ia.nota(ia.modelo, r.usadas, ia.tope)}</p>
      </>}
      {dialogo}
    </section>
  );
}
