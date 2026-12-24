import { Fragment, useMemo, type ReactNode } from 'react';
import { paisDe } from '../../comun/lugar.ts';
import type { EstadoIa } from '../../comun/nucleo.ts';
import type { Ficha } from '../../comun/tipos.ts';
import { preparar } from '../api.ts';
import { ir } from '../App.tsx';
import { decirMes, decirSueldo, fechaLarga, haceCuanto, lugarCorto } from '../formato.ts';
import { idioma, t } from '../textos.ts';
import { SegundaLectura } from './Ia.tsx';
import { Razones } from './Razones.tsx';

// Dibuja el texto guardado: "# " es título y "• " es lista
export function Texto({ texto }: { texto: string }) {
  const partes = useMemo(() => {
    const r: ReactNode[] = [];
    let puntos: string[] = [];
    const soltar = () => { if (puntos.length) r.push(<ul>{puntos.map((p, i) => <li key={i}>{p}</li>)}</ul>); puntos = []; };
    for (const l of texto.split('\n')) {
      if (l.startsWith('• ')) { puntos.push(l.slice(2)); continue; }
      if (!l) continue;
      soltar();
      r.push(l.startsWith('# ') ? <h3>{l.slice(2)}</h3> : <p>{l}</p>);
    }
    soltar();
    return r;
  }, [texto]);
  return <div className="texto">{partes.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</div>;
}

const mismaPagina = (a: string, b: string) => a.replace(/[?#].*$/, '') === b.replace(/[?#].*$/, '');
const AVISABLE = /[a-z]{3,}\s+[a-z]{2,}/i;
export function Detalle({ v, volver, quitar, ia, fallar }: { v: Ficha; volver: () => void; quitar: (id: string) => void; ia: EstadoIa; fallar: (e: unknown) => void }) {
  const [primero, ...otros] = v.enlaces;
  const manual = v.enlaces.some((e) => e.plataforma === 'manual');
  const e = v.evaluacion;
  const empezar = () => { preparar(v.id).then(() => ir(`p/${v.id}`), fallar); };
  const nombre = (e: Ficha['enlaces'][number]) => (e.plataforma === 'manual' ? new URL(e.url).host.replace(/^www\./, '') : e.credito);
  return (
    <article className="ficha" key={v.id}>
      <button type="button" className="suave volver" onClick={volver}>← {t.volver}</button>
      <header>
        <h1>{v.titulo}</h1>
        <p className="empresa">{v.empresa || t.sinEmpresa}</p>
        {e ? <p className={`abre ${e.descartes.length ? 'abre-no' : `abre-${{ alta: 'si', media: 'duda', baja: 'baja' }[e.clase]}`}`}>{e.descartes.length ? t.descartada : t.clase[e.clase]}</p> : <p className={`abre abre-${v.abre}`} title={t.abreNota}>{t.abre[v.abre]}</p>}
        <dl>
          <div><dt>{t.lugar}</dt><dd>{lugarCorto(v.lugares, 4)}{v.modalidad !== 'sin-dato' && ` (${t.modalidad[v.modalidad].toLowerCase()})`}</dd></div>
          {(v.sueldo || v.sueldoTexto) && <div><dt>{t.sueldo}</dt><dd>{v.sueldo ? decirSueldo(v.sueldo) : v.sueldoTexto}</dd></div>}
          {v.mes && <div title={t.aproxNota(fechaLarga(Date.parse(`${v.mes.fecha}T12:00:00`)))}><dt>{t.aproxMes}</dt><dd>{decirMes(v.mes.MXN, 'MXN')}<br />{decirMes(v.mes.USD, 'USD')}</dd></div>}
          {v.niveles.length > 0 && <div><dt>{t.nivelCampo}</dt><dd>{v.niveles.map((n) => t.nivel[n]).join(' / ')}</dd></div>}
          {v.publicada && <div><dt>{t.publicada}</dt><dd title={fechaLarga(v.publicada)}>{haceCuanto(v.publicada)}</dd></div>}
          {v.vence && <div><dt>{t.vence}</dt><dd>{fechaLarga(v.vence)}</dd></div>}
        </dl>
        {v.postulantes !== null && v.postulantes > 0 && <p className="nota">{t.postulantes(v.postulantes)}</p>}
        <div className="acciones">
          {e && <button type="button" className="principal" onClick={empezar}>{v.estado ? t.seguir : t.preparar}</button>}
          {primero?.postular && <a className={e ? 'suave' : 'principal'} href={primero.postular} target="_blank" rel="noopener">{t.postular(nombre(primero))}</a>}
          {primero?.url && !mismaPagina(primero.url, primero.postular) && <a className="suave" href={primero.url} target="_blank" rel="noopener">{t.verOriginal}</a>}
          {manual && <button type="button" className="suave peligro" onClick={() => quitar(v.id)}>{t.quitar}</button>}
        </div>
        {otros.some((e) => e.url) && <p className="nota">{t.tambien} {otros.filter((e) => e.url).map((e, i) => <Fragment key={e.url}>{i > 0 && ', '}<a href={e.url} target="_blank" rel="noopener">{nombre(e)}</a> ({lugarCorto(e.lugares, 1)})</Fragment>)}.</p>}
      </header>
      {v.lugarIncompleto && <p className="aviso">{t.incompleto(paisDe(v.paisEmpresa, idioma))}</p>}
      {!e && AVISABLE.test(v.oculto) && <div className="aviso"><p>{t.oculto}</p><blockquote>{v.oculto.slice(0, 600)}</blockquote></div>}
      {e && <Razones e={e} puesto={v.titulo} />}
      {e && <SegundaLectura key={v.id} id={v.id} ia={ia} />}
      <Texto texto={v.texto} />
      {!manual && <p className="nota credito">{t.credito([...new Set(v.enlaces.map(nombre))].join(', '))}. {t.abreNota}</p>}
    </article>
  );
}
