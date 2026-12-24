import { useCallback, useEffect, useRef, useState } from 'react';
import type { MiPerfil, Preparada } from '../../comun/nucleo.ts';
import type { Idioma } from '../../comun/perfil.ts';
import { calendario, ESTADOS, type Respuesta } from '../../comun/postulacion.ts';
import { ir } from '../App.tsx';
import { borrarPostulacion, cambiar, cartaIa, DEMO, leerPerfil, leerPostulacion, respuestaIa, type Cambios } from '../api.ts';
import { Texto } from '../componentes/Detalle.tsx';
import { HojaCv } from '../componentes/HojaCv.tsx';
import { useIa } from '../componentes/Ia.tsx';
import { Borrar, Copiar } from '../componentes/Piezas.tsx';
import { t } from '../textos.ts';

const PRACTICA = 'http://localhost:5190';

export function Preparar({ id, mio, setMio, fallar }: { id: string; mio: MiPerfil | null; setMio: (m: MiPerfil) => void; fallar: (e: unknown) => void }) {
  const [d, setD] = useState<Preparada | null>(null);
  useEffect(() => { leerPostulacion(id).then(setD, fallar); }, [id, fallar]);
  if (!d || !mio) return <main className="hoja" />;
  return <Taller key={d.postulacion.idioma} inicial={d} mio={mio} setMio={setMio} fallar={fallar} otroIdioma={setD} />;
}

function Taller({ inicial, mio, setMio, fallar, otroIdioma }: { inicial: Preparada; mio: MiPerfil; setMio: (m: MiPerfil) => void; fallar: (e: unknown) => void; otroIdioma: (d: Preparada) => void }) {
  const [d, setD] = useState(inicial);
  const p = d.postulacion;
  const base = d.borrador ?? { carta: '', respuestas: [] };
  const [carta, setCarta] = useState(p.carta[p.idioma] ?? base.carta);
  const [respuestas, setRespuestas] = useState<Respuesta[]>(p.respuestas[p.idioma] ?? base.respuestas);
  const [notas, setNotas] = useState(p.notas);
  const [pregunta, setPregunta] = useState('');
  const [quitadas, setQuitadas] = useState(0);
  const ia = useIa(mio.ia);

  // Guarda solo, un momento después de dejar de escribir
  const pendiente = useRef<Cambios>({});
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mandar = useCallback(async () => {
    clearTimeout(reloj.current);
    const c = pendiente.current;
    if (!Object.keys(c).length) return null;
    pendiente.current = {};
    return cambiar(p.id, c);
  }, [p.id]);
  const guardar = (c: Cambios) => { Object.assign(pendiente.current, c); clearTimeout(reloj.current); reloj.current = setTimeout(() => { mandar().then((r) => r && setD(r), fallar); }, 600); };
  const ya = async (c: Cambios) => { try { await mandar(); const r = await cambiar(p.id, c); setD(r); if (c.estado) setMio(await leerPerfil()); return r; } catch (e) { fallar(e); return null; } };
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden') void mandar(); };
    document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); void mandar(); };
  }, [mandar]);

  const ponerCarta = (s: string) => { setCarta(s); guardar({ carta: s }); };
  const ponerRespuestas = (l: Respuesta[]) => { setRespuestas(l); guardar({ respuestas: l }); };
  const cambiarIdioma = async (i: Idioma) => { const r = await ya({ idioma: i }); if (r) otroIdioma(r); };
  const imprimir = () => {
    const antes = document.title;
    document.title = `CV ${d.cv?.cv.nombre ?? ''} ${p.empresa || p.titulo}`.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
    addEventListener('afterprint', () => { document.title = antes; }, { once: true });
    print();
  };
  const bajarRecordatorio = () => {
    const url = URL.createObjectURL(new Blob([calendario(p, t.seguimientoDe(p.titulo, p.empresa))], { type: 'text/calendar' }));
    Object.assign(document.createElement('a'), { href: url, download: 'criba.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const pide = d.entregar.some((e) => e.que === 'cv') ? d.entregar : [{ que: 'cv' as const, frase: '' }, ...d.entregar];
  return (
    <main className="hoja preparar">
      <a className="regreso" href={d.ficha ? `#${p.id}` : '#postulaciones'}>← {d.ficha ? t.verFicha : t.secciones.postulaciones}</a>
      <header>
        <h1>{p.titulo}</h1>
        <p className="empresa">{p.empresa || t.sinEmpresa}</p>
        {!d.ficha && <p className="aviso">{t.sinCopia}</p>}
        <fieldset className="casillas"><legend>{t.idiomaMaterial}</legend>{(['es', 'en'] as const).map((i) => <label key={i}><input type="radio" name="material" checked={p.idioma === i} onChange={() => void cambiarIdioma(i)} /><span>{t.idiomas[i]}</span></label>)}</fieldset>
        {d.cv && !d.idiomas.includes(p.idioma) && <p className="nota">{t.faltaCv(t.idiomas[p.idioma])}</p>}
      </header>

      <section>
        <h2>{t.pasos.pide}</h2>
        <ul className="pide">{pide.map((e, i) => <li key={i}><label><input type="checkbox" checked={p.hechos.includes(e.que)} onChange={() => void ya({ hechos: p.hechos.includes(e.que) ? p.hechos.filter((x) => x !== e.que) : [...p.hechos, e.que] })} /><span>{t.entregar[e.que]}{e.frase && e.frase !== pide[i - 1]?.frase && <q>{e.frase}</q>}</span></label></li>)}</ul>
      </section>

      {d.cv ? <section>
        <h2>{t.pasos.cv}</h2>
        <p className="nota">{t.cvNota}</p>
        {d.cv.agregadas.length > 0 && <p>{t.cvAgrego(d.cv.agregadas)}</p>}
        <p>{d.cv.subio.length ? t.cvSubio(d.cv.subio.slice(0, 4)) : t.cvIgual}</p>
        <div className="marco"><HojaCv a={d.cv} /></div>
        <div className="acciones"><button type="button" className="principal" onClick={imprimir}>{t.imprimir}</button></div>
        <p className="nota">{t.imprimirNota}</p>
      </section> : <p className="aviso">{t.falla('sin-perfil', '')}</p>}

      {d.borrador && <section>
        <h2>{t.pasos.carta}</h2>
        <p className="nota">{t.cartaNota} {t.guardadoSolo}</p>
        <textarea className="carta" aria-label={t.pasos.carta} lang={p.idioma} rows={14} value={carta} onChange={(e) => ponerCarta(e.target.value)} />
        <div className="acciones">
          <Copiar texto={carta} clase="principal" />
          {mio.ia.lista && <button type="button" className="suave" disabled={ia.ocupada} onClick={() => ia.pedir(async () => { const r = await cartaIa(p.id); ponerCarta(r.texto); setQuitadas(r.quitadas); })}>{ia.ocupada ? t.ia.leyendo : t.ia.carta}</button>}
          {carta !== base.carta && <button type="button" className="suave" onClick={() => { setCarta(base.carta); setQuitadas(0); guardar({ carta: '' }); }}>{t.rehacer}</button>}
        </div>
        {quitadas > 0 && <p className="nota">{t.ia.quito(quitadas)}</p>}
        {ia.error && <p className="error" role="alert">{ia.error}</p>}
      </section>}

      {d.borrador && <section>
        <h2>{t.pasos.respuestas}</h2>
        <ul className="respuestas">{respuestas.map((r, i) => (
          <li key={i}>
            <h3>{r.pregunta}</h3>
            <textarea aria-label={r.pregunta} lang={p.idioma} rows={Math.min(8, Math.max(2, Math.ceil(r.respuesta.length / 80)))} value={r.respuesta} onChange={(e) => ponerRespuestas(respuestas.map((x, j) => (j === i ? { ...x, respuesta: e.target.value } : x)))} />
            <div className="acciones"><Copiar texto={r.respuesta} /><button type="button" className="suave" aria-label={`${t.quitarPregunta}: ${r.pregunta}`} onClick={() => ponerRespuestas(respuestas.filter((_, j) => j !== i))}>{t.perfil.quitar}</button></div>
          </li>
        ))}</ul>
        <form className="una-linea" onSubmit={(e) => { e.preventDefault(); if (!pregunta.trim()) return; ponerRespuestas([...respuestas, { pregunta: pregunta.trim(), respuesta: '' }]); setPregunta(''); }}>
          <label>{t.otraPregunta}<input value={pregunta} maxLength={500} autoComplete="off" onChange={(e) => setPregunta(e.target.value)} /></label>
          <button className="suave" disabled={!pregunta.trim()}>{t.agregarPregunta}</button>
          {mio.ia.lista && <button type="button" className="suave" disabled={!pregunta.trim() || ia.ocupada} onClick={() => ia.pedir(async () => { const q = pregunta.trim(); const r = await respuestaIa(p.id, q); ponerRespuestas([...respuestas, { pregunta: q, respuesta: r.texto }]); setPregunta(''); setQuitadas(r.quitadas); })}>{ia.ocupada ? t.ia.leyendo : t.ia.responder}</button>}
        </form>
        {respuestas !== base.respuestas && JSON.stringify(respuestas) !== JSON.stringify(base.respuestas) && <div className="acciones"><button type="button" className="suave" onClick={() => { setRespuestas(base.respuestas); guardar({ respuestas: null }); }}>{t.rehacer}</button></div>}
      </section>}

      {!DEMO && <section>
        <h2>{t.pasos.practicar}</h2>
        <p>{t.practicarNota}</p>
        <div className="acciones"><Copiar texto={`${p.titulo}${p.empresa ? ` · ${p.empresa}` : ''}\n\n${p.texto}`} nombre={t.practicar} luego={() => { open(PRACTICA, '_blank', 'noopener'); }} /></div>
      </section>}

      <section>
        <h2>{t.pasos.enviar}</h2>
        <p>{t.enviarNota}</p>
        {p.url && <div className="acciones"><a className="principal" href={p.url} target="_blank" rel="noopener">{t.postular(p.sitio || new URL(p.url).host)}</a></div>}
        <fieldset className="casillas"><legend>{t.marcar}</legend>{ESTADOS.map((e) => <label key={e}><input type="radio" name="estado" checked={p.estado === e} onChange={() => void ya({ estado: e })} /><span>{t.estado[e]}</span></label>)}</fieldset>
        <div className="una-linea">
          <label>{t.recordar}<input type="date" value={p.recordar} onChange={(e) => void ya({ recordar: e.target.value })} /></label>
          {p.recordar && <button type="button" className="suave" onClick={bajarRecordatorio}>{t.alCalendario}</button>}
        </div>
        <label className="campo">{t.notas}<textarea rows={4} value={notas} placeholder={t.notasEjemplo} onChange={(e) => { setNotas(e.target.value); guardar({ notas: e.target.value }); }} /></label>
        <Borrar nombre={t.borrarPostulacion} aviso={t.borrarPostulacionNota} si={t.borrarSi} alBorrar={() => { pendiente.current = {}; borrarPostulacion(p.id).then(() => ir('postulaciones'), fallar); }} />
      </section>
      <details className="copia"><summary>{t.textoCompleto}</summary><Texto texto={p.texto} /></details>
      {ia.dialogo}
    </main>
  );
}
