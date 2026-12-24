import { useEffect, useState } from 'react';
import type { MiPerfil } from '../../comun/nucleo.ts';
import { diaDe, ESTADOS, MINIMO, type EstadoPostulacion } from '../../comun/postulacion.ts';
import { cambiar, leerPostulaciones, type EnLista } from '../api.ts';
import { deDia, fechaLarga, haceCuanto } from '../formato.ts';
import { t } from '../textos.ts';

const ORDEN: EstadoPostulacion[] = ['oferta', 'entrevista', 'enviada', 'guardada', 'rechazada'];

function Renglon({ p, mover }: { p: EnLista; mover: (id: string, e: EstadoPostulacion) => void }) {
  return (
    <li>
      <a href={`#p/${p.id}`}><strong>{p.titulo}</strong><span>{p.empresa || t.sinEmpresa}</span></a>
      <small>{haceCuanto(p.historia.at(-1)!.fecha)}{p.recordar && ` · ${t.recordarCorto(fechaLarga(deDia(p.recordar)))}`}</small>
      <select aria-label={`${t.marcar}: ${p.titulo}`} value={p.estado} onChange={(e) => mover(p.id, e.target.value as EstadoPostulacion)}>{ESTADOS.map((e) => <option key={e} value={e}>{t.estado[e]}</option>)}</select>
    </li>
  );
}

export function Postulaciones({ mio, fallar }: { mio: MiPerfil | null; fallar: (e: unknown) => void }) {
  const [todas, setTodas] = useState<EnLista[] | null>(null);
  useEffect(() => { leerPostulaciones().then(setTodas, fallar); }, [fallar]);
  const mover = (id: string, estado: EstadoPostulacion) => { cambiar(id, { estado }).then(() => leerPostulaciones()).then(setTodas, fallar); };
  if (!todas) return <main className="hoja" />;
  if (!todas.length) return <main className="hoja vacio"><h2>{t.sinPostulaciones}</h2><p>{t.sinPostulacionesNota}</p><p><a className="principal" href="#" onClick={(e) => { e.preventDefault(); location.hash = ''; }}>{t.verVacantes}</a></p></main>;
  const hoy = diaDe(Date.now());
  const tocan = todas.filter((p) => p.recordar && p.recordar <= hoy);
  const grupo = (titulo: string, l: EnLista[], clase = '') => l.length > 0 && <section key={titulo} className={clase}><h2>{titulo} <small>{l.length}</small></h2><ul className="renglones">{[...l].sort((a, b) => b.historia.at(-1)!.fecha - a.historia.at(-1)!.fecha).map((p) => <Renglon key={p.id} p={p} mover={mover} />)}</ul></section>;
  return (
    <main className="hoja">
      <h1>{t.secciones.postulaciones}</h1>
      {grupo(t.tocaHoy, tocan, 'toca')}
      {ORDEN.map((e) => grupo(t.estado[e], todas.filter((p) => p.estado === e && !tocan.includes(p))))}
      {mio && mio.resultados.some((r) => r.enviadas) && <section>
        <h2>{t.resultados}</h2>
        <table className="tabla"><tbody>{mio.resultados.map((r) => <tr key={r.clase}><th scope="row"><em className={`clase clase-${r.clase}`}>{t.claseCorta[r.clase]}</em></th><td>{t.enviadas(r.enviadas)}</td><td>{t.resultadosFila(r.respondieron, r.cerradas)}</td></tr>)}</tbody></table>
        {mio.ajuste !== 0 && <p>{mio.ajuste > 0 ? t.ajustado.sube : t.ajustado.baja}</p>}
        <p className="nota">{t.resultadosNota(MINIMO)}</p>
      </section>}
    </main>
  );
}
