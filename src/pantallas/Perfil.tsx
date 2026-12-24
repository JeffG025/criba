import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { textoDeCv } from '../../comun/adaptar.ts';
import type { Puerta } from '../../comun/evaluar.ts';
import { Falla } from '../../comun/falla.ts';
import { esGrupo, HABILIDADES, habilidad, habilidadesEn, parteDe, sinAcentos } from '../../comun/habilidades.ts';
import { leerCv, lineasDeTexto, proponer, type Linea } from '../../comun/leerCv.ts';
import type { Cvs, MiPerfil } from '../../comun/nucleo.ts';
import { DOMINIOS, GRADOS, LENGUAS, PUESTOS, type CV, type Dominio, type Idioma, type Perfil } from '../../comun/perfil.ts';
import type { Pagina } from '../../comun/tipos.ts';
import { borrarPerfil, DEMO, guardarPerfil, leerPuertas, leerVacantes, permitirIa } from '../api.ts';
import { Barras, Borrar } from '../componentes/Piezas.tsx';
import { decirFalla, idioma, t } from '../textos.ts';
import { verDescartadas } from './Vacantes.tsx';

const IDIOMAS: Idioma[] = ['es', 'en'];
const NIVELES = ['practicas', 'junior', 'medio', 'senior', 'lider'] as const;
const MODALIDADES = ['remoto', 'hibrido', 'presencial'] as const;
const HORAS = Array.from({ length: 25 }, (_, h) => h);
const decirHora = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(t.dato, { hour: 'numeric', minute: '2-digit' });
const cambiarEn = <T,>(l: readonly T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

function Casillas<T extends string>({ titulo, de, marcadas, nombre, poner }: { titulo: string; de: readonly T[]; marcadas: readonly T[]; nombre: (x: T) => string; poner: (l: T[]) => void }) {
  return <fieldset className="casillas"><legend>{titulo}</legend>{de.map((x) => <label key={x}><input type="checkbox" checked={marcadas.includes(x)} onChange={() => poner(cambiarEn(marcadas, x))} /><span>{nombre(x)}</span></label>)}</fieldset>;
}
const Numero = ({ nombre, valor, poner, max, paso = 1 }: { nombre: string; valor: number | null; poner: (n: number | null) => void; max: number; paso?: number }) => (
  <input type="number" inputMode="decimal" aria-label={nombre} min={0} max={max} step={paso} value={valor ?? ''} onChange={(e) => poner(e.target.value === '' ? null : Math.min(max, Math.max(0, Number(e.target.value))))} />
);

function Habilidades({ p, cvs, poner }: { p: Perfil; cvs: Cvs; poner: (h: Perfil['habilidades']) => void }) {
  const [elegida, setElegida] = useState('');
  const [nueva, setNueva] = useState('');
  const enCv = useMemo(() => new Set(Object.values(cvs).flatMap((cv) => habilidadesEn(textoDeCv(cv)).map((h) => h.id))), [cvs]);
  const agregar = () => {
    const s = nueva.trim().slice(0, 40);
    if (!s) return;
    const igual = (x: string) => sinAcentos(x).toLowerCase() === sinAcentos(s).toLowerCase();
    const halladas = HABILIDADES.filter((h) => igual(t.habilidad(h.id)) || igual(h.nombre)).map((h) => h.id);
    const ids = halladas.length ? halladas : habilidadesEn(s).map((h) => h.id);
    const dichas = new Map(habilidadesEn(s).map((h) => [h.id, parteDe(h.id, s.slice(h.de, h.a))]));
    const faltan = [...new Set(ids.length ? ids : [`x:${s}`])].filter((id) => !p.habilidades.some((h) => h.id.toLowerCase() === id.toLowerCase()));
    if (faltan.length) poner([...p.habilidades, ...faltan.map((id) => ({ id, dominio: 'usado' as Dominio, ...(!halladas.length && esGrupo(id) && { como: dichas.get(id) }) }))]);
    setElegida(faltan[0] ?? ids[0] ?? '');
    setNueva('');
  };
  const nombre = (h: Perfil['habilidades'][number]) => h.como || t.habilidad(h.id);
  return (
    <section>
      <h2>{t.perfil.habilidades}</h2>
      <p className="nota">{t.perfil.habilidadesNota}</p>
      {[...DOMINIOS].reverse().map((d) => {
        const suyas = p.habilidades.filter((h) => h.dominio === d).sort((a, b) => nombre(a).localeCompare(nombre(b)));
        const abierta = suyas.find((h) => h.id === elegida);
        return (
          <div key={d} className="dominio">
            <h3>{t.perfil.dominio[d]} <small>{suyas.length}</small></h3>
            <ul className="chips">{suyas.map((h) => <li key={h.id}><button type="button" aria-pressed={h.id === elegida} title={t.perfil.area[habilidad(h.id)?.area ?? 'practica']} onClick={() => setElegida(h.id === elegida ? '' : h.id)}>{nombre(h)}</button></li>)}</ul>
            {abierta && <div className="mover" role="group" aria-label={nombre(abierta)}>
              <b>{t.habilidad(abierta.id)}</b>
              {[...DOMINIOS].reverse().map((x) => <button key={x} type="button" aria-pressed={x === d} onClick={() => poner(p.habilidades.map((h) => (h.id === abierta.id ? { ...h, dominio: x } : h)))}>{t.perfil.dominio[x]}</button>)}
              <button type="button" className="peligro" onClick={() => { poner(p.habilidades.filter((h) => h.id !== abierta.id)); setElegida(''); }}>{t.perfil.quitar}</button>
              {esGrupo(abierta.id) && !enCv.has(abierta.id) && <label className="cual">{t.perfil.cual}<input value={abierta.como ?? ''} maxLength={40} autoComplete="off" onChange={(e) => { const { como: _c, ...h } = abierta; const como = e.target.value; poner(p.habilidades.map((x) => (x.id === h.id ? (como ? { ...h, como } : h) : x))); }} /><small>{t.perfil.cualNota}</small></label>}
            </div>}
          </div>
        );
      })}
      <form className="una-linea" onSubmit={(e) => { e.preventDefault(); agregar(); }}>
        <label>{t.perfil.agregar}<input value={nueva} list="habilidades" maxLength={40} autoComplete="off" onChange={(e) => setNueva(e.target.value)} /></label>
        <datalist id="habilidades">{HABILIDADES.map((h) => <option key={h.id} value={t.habilidad(h.id)} />)}</datalist>
        <button className="suave" disabled={!nueva.trim()}>{t.perfil.agregarBoton}</button>
      </form>
    </section>
  );
}

function Resumen({ vuelta }: { vuelta: MiPerfil }) {
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [puertas, setPuertas] = useState<Puerta[] | null>(null);
  const [otra, setOtra] = useState(0);
  useEffect(() => {
    let vivo = true;
    leerVacantes({ q: '', ver: 'recomendadas', plataforma: '', motivo: '' }, 1).then((p) => {
      if (!vivo) return;
      setPagina(p);
      if (p.porLeer) setTimeout(() => vivo && setOtra((n) => n + 1), 2000); else leerPuertas().then((x) => { if (vivo) setPuertas(x); }, () => {});
    }, () => {});
    return () => { vivo = false; };
  }, [vuelta, otra]);
  if (!pagina) return <aside><p className="nota" role="status">{t.cargando}</p></aside>;
  if (!pagina.conPerfil) return null;
  const total = pagina.conteos[''];
  const quedan = total - (pagina.conteos.descartadas ?? 0);
  return (
    <aside>
      <section>
        <h2>{t.perfil.embudo}</h2>
        <p className="cifra">{t.perfil.embudoPie(quedan, total)}</p>
        {pagina.porLeer > 0 && <p className="nota" role="status">{t.porLeer(pagina.porLeer)}</p>}
        <Barras tope={total} filas={pagina.motivos.map((m) => ({ clave: m.motivo, nombre: t.motivo[m.motivo], n: m.n, alElegir: () => verDescartadas(m.motivo) }))} />
        <p className="nota">{t.perfil.embudoNota}</p>
      </section>
      {puertas && <section>
        <h2>{t.perfil.puertas}</h2>
        {puertas.some((p) => p.suben) ? <Barras filas={puertas.filter((p) => p.suben).map((p) => ({ clave: p.id, nombre: t.habilidad(p.id), n: p.suben, valor: t.perfil.puertasFila(p.suben, p.semanas, p.con && t.habilidad(p.con)) }))} /> : <p>{t.perfil.sinPuertas}</p>}
        <p className="nota">{t.perfil.puertasNota}</p>
      </section>}
    </aside>
  );
}

export function PantallaPerfil({ mio, alGuardar }: { mio: MiPerfil; alGuardar: (m: MiPerfil) => void }) {
  const [p, setP] = useState<Perfil | null>(mio.perfil);
  const [cvs, setCvs] = useState<Cvs>(mio.cvs);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [retirado, setRetirado] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const propuesta = useRef('');
  const guardado = useMemo(() => JSON.stringify([mio.perfil, mio.cvs]), [mio]);
  const sucio = JSON.stringify([p, cvs]) !== guardado;
  useEffect(() => { if (!sucio) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [sucio]);
  const fallar = (e: unknown) => setError(decirFalla(e instanceof Falla ? e : new Falla('servidor')));
  const poner = (d: Partial<Perfil>) => { setAviso(''); setP((x) => x && { ...x, ...d }); };

  // El CV se lee aquí mismo, en el navegador
  async function leer(traer: () => Promise<Linea[]>) {
    setError(''); setAviso(''); setLeyendo(true);
    try {
      const cv = leerCv(await traer());
      const nuevos = { ...cvs, [cv.idioma]: cv };
      const propuesto = proponer(IDIOMAS.flatMap((i) => (nuevos[i] ? [nuevos[i]!] : [])));
      setCvs(nuevos);
      const intacto = !p || JSON.stringify(p) === propuesta.current;
      if (intacto) propuesta.current = JSON.stringify(propuesto);
      // Con un perfil ya corregido solo se suman habilidades nuevas
      setP(p && !intacto ? { ...p, habilidades: [...p.habilidades, ...propuesto.habilidades.filter((h) => !p.habilidades.some((x) => x.id === h.id))] } : propuesto);
    } catch (e) { fallar(e); }
    setLeyendo(false);
  }
  const dePdf = (f: File | undefined) => { if (f) void leer(async () => (await import('../../comun/pdf.ts')).lineasDePdf(new Uint8Array(await f.arrayBuffer()))); };
  const guardar = async () => { setError(''); try { alGuardar(await guardarPerfil({ perfil: p, cvs })); setAviso(t.perfil.guardado); } catch (e) { fallar(e); } };
  const cargados = IDIOMAS.filter((i) => cvs[i]);
  const quitarCv = (i: Idioma) => { const { [i]: _q, ...r } = cvs; setCvs(r); };

  const elegir: ReactNode = <input ref={archivo} type="file" accept="application/pdf,.pdf" className="oculta" tabIndex={-1} aria-hidden="true" onChange={(e) => { dePdf(e.target.files?.[0]); e.target.value = ''; }} />;
  const conTexto = (
    <details className="pegar">
      <summary>{t.perfil.oPega}</summary>
      <form onSubmit={(e) => { e.preventDefault(); const s = String(new FormData(e.currentTarget).get('cv') ?? ''); if (s.trim().length > 80) void leer(async () => lineasDeTexto(s)); else setError(t.falla('pdf-imagen', '')); }}>
        <label>{t.perfil.pegar}<textarea name="cv" rows={10} maxLength={60000} /></label>
        <button className="suave">{t.perfil.leer}</button>
      </form>
    </details>
  );
  if (!p) {
    return (
      <main className="hoja">
        <h1>{t.perfil.subir}</h1>
        <p className="entrada">{t.perfil.subirNota}</p>
        <div className="soltar" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); dePdf(e.dataTransfer.files[0]); }}>
          {elegir}
          <button type="button" className="principal" disabled={leyendo} onClick={() => archivo.current?.click()}>{leyendo ? t.perfil.leyendo : t.perfil.elegir}</button>
          {conTexto}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </main>
    );
  }
  return (
    <main className="hoja ancha">
      <h1>{t.secciones.perfil}</h1>
      <div className="perfil">
        <div>
          <section className="cvs">
            {elegir}
            <ul>{cargados.map((i) => <Cargado key={i} cv={cvs[i]!} quitar={() => quitarCv(i)} />)}</ul>
            <div className="acciones"><button type="button" className="suave" disabled={leyendo} onClick={() => archivo.current?.click()}>{leyendo ? t.perfil.leyendo : cargados.length === 1 ? t.perfil.otroCv(t.idiomas[cargados[0] === 'es' ? 'en' : 'es']) : t.perfil.elegir}</button></div>
            {conTexto}
          </section>
          {sucio && !mio.perfil && <p className="aviso"><b>{t.perfil.revisa}.</b> {t.perfil.revisaNota}</p>}
          <Habilidades p={p} cvs={cvs} poner={(habilidades) => poner({ habilidades })} />
          <section>
            <h2>{t.perfil.experiencia}</h2>
            <div className="campos">
              <label>{t.perfil.meses}<Numero nombre={t.perfil.meses} valor={p.meses} max={600} poner={(n) => poner({ meses: n ?? 0 })} /></label>
              <label>{t.perfil.titulo}<select value={p.titulo} onChange={(e) => poner({ titulo: e.target.value as Perfil['titulo'] })}>{(['no', 'cursando', 'titulado'] as const).map((x) => <option key={x} value={x}>{t.perfil.titulos[x]}</option>)}</select></label>
              {p.titulo === 'cursando' && <label>{t.perfil.termina}<input type="month" value={p.termina} placeholder="2027-06" onChange={(e) => poner({ termina: e.target.value })} /></label>}
            </div>
          </section>
          <section>
            <h2>{t.perfil.lenguas}</h2>
            <ul className="lenguas">{p.lenguas.map((l, i) => {
              const con = (d: Partial<typeof l>) => poner({ lenguas: p.lenguas.map((x, j) => (j === i ? { ...x, ...d } : x)) });
              return (
                <li key={i}>
                  <select aria-label={t.perfil.lenguas} value={l.lengua} onChange={(e) => con({ lengua: e.target.value as typeof l.lengua })}>{LENGUAS.filter((x) => x === l.lengua || !p.lenguas.some((y) => y.lengua === x)).map((x) => <option key={x} value={x}>{t.perfil.lengua[x]}</option>)}</select>
                  <select aria-label={t.nivelCampo} value={l.grado} onChange={(e) => con({ grado: e.target.value as typeof l.grado })}>{GRADOS.map((x) => <option key={x} value={x}>{t.perfil.grado[x]}</option>)}</select>
                  <button type="button" className="suave" aria-label={`${t.perfil.quitar} ${t.perfil.lengua[l.lengua]}`} onClick={() => poner({ lenguas: p.lenguas.filter((_, j) => j !== i) })}>{t.perfil.quitar}</button>
                </li>
              );
            })}</ul>
            <button type="button" className="suave" onClick={() => { const libre = LENGUAS.find((x) => !p.lenguas.some((l) => l.lengua === x)); if (libre) poner({ lenguas: [...p.lenguas, { lengua: libre, grado: 'B1' }] }); }}>{t.perfil.agregarLengua}</button>
          </section>
          <section>
            <h2>{t.perfil.disponible}</h2>
            <div className="campos">
              <label>{t.perfil.desde}<input type="month" value={p.desde} placeholder="2027-01" onChange={(e) => poner({ desde: e.target.value })} /></label>
              <label>{t.perfil.horas}<Numero nombre={t.perfil.horas} valor={p.horas} max={80} poner={(horas) => poner({ horas })} /></label>
              <div className="campo"><span>{t.perfil.tarifa}</span><span className="rango"><Numero nombre={t.perfil.tarifaMin} valor={p.tarifaMin} max={1000} poner={(tarifaMin) => poner({ tarifaMin })} /> {t.aEntre} <Numero nombre={t.perfil.tarifaMax} valor={p.tarifaMax} max={1000} poner={(tarifaMax) => poner({ tarifaMax })} /></span></div>
              <div className="campo"><span>{t.perfil.horario}</span><span className="rango">
                <select aria-label={t.perfil.de} value={p.horaMin} onChange={(e) => poner({ horaMin: Number(e.target.value) })}>{HORAS.filter((h) => h < p.horaMax).map((h) => <option key={h} value={h}>{decirHora(h)}</option>)}</select> {t.aEntre}
                <select aria-label={t.perfil.a} value={p.horaMax} onChange={(e) => poner({ horaMax: Number(e.target.value) })}>{HORAS.filter((h) => h > p.horaMin).map((h) => <option key={h} value={h}>{decirHora(h)}</option>)}</select>
              </span></div>
            </div>
          </section>
          <section>
            <h2>{t.perfil.busco}</h2>
            <Casillas titulo={t.perfil.puestos} de={PUESTOS} marcadas={p.puestos} nombre={(x) => t.perfil.puesto[x]} poner={(puestos) => poner({ puestos })} />
          </section>
          <section>
            <h2>{t.perfil.descartar}</h2>
            <p className="nota">{t.perfil.descartarNota}</p>
            <Casillas titulo={t.perfil.niveles} de={NIVELES} marcadas={p.niveles} nombre={(x) => t.nivel[x]} poner={(niveles) => poner({ niveles })} />
            <Casillas titulo={t.perfil.modalidades} de={MODALIDADES} marcadas={p.modalidades} nombre={(x) => t.modalidad[x]} poner={(m) => poner({ modalidades: [...m.filter((x) => (x as string) !== 'sin-dato'), 'sin-dato'] })} />
            <div className="campos">
              <label>{t.perfil.aniosTope}<Numero nombre={t.perfil.aniosTope} valor={p.aniosTope} max={20} poner={(n) => poner({ aniosTope: n ?? 0 })} /></label>
              <label>{t.perfil.sueldoMin}<Numero nombre={t.perfil.sueldoMin} valor={p.sueldoMin} max={100000} paso={50} poner={(sueldoMin) => poner({ sueldoMin })} /></label>
            </div>
          </section>
          {mio.perfil && <section className="final">
            {mio.ia.lista ? mio.ia.permiso && !retirado && <button type="button" className="suave" onClick={() => { permitirIa(false).then(() => setRetirado(true), fallar); }}>{t.ia.retirar}</button> : !DEMO && <p className="nota">{t.ia.sinClave}</p>}
            <Borrar nombre={t.perfil.borrar} aviso={t.perfil.borrarNota} si={t.perfil.borrarSi} alBorrar={() => { borrarPerfil().then((m) => { setP(null); setCvs({}); alGuardar(m); }, fallar); }} />
          </section>}
        </div>
        {mio.perfil && <Resumen vuelta={mio} />}
      </div>
      {(sucio || aviso || error) && <div className="barra-guardar">
        {error ? <p className="error" role="alert">{error}</p> : <p role="status">{sucio ? (mio.perfil ? t.perfil.sinGuardar : t.perfil.revisa) : aviso}</p>}
        {sucio ? <button type="button" className="principal" onClick={() => void guardar()}>{t.perfil.guardar}</button> : <a className="principal" href="#" onClick={(e) => { e.preventDefault(); history.pushState(null, '', location.pathname); dispatchEvent(new HashChangeEvent('hashchange')); }}>{t.verVacantes}</a>}
      </div>}
    </main>
  );
}

function Cargado({ cv, quitar }: { cv: CV; quitar: () => void }) {
  return <li><span><b>{t.perfil.cargado(t.idiomas[cv.idioma])}</b><small>{cv.titular || cv.nombre}</small></span><button type="button" className="suave" lang={idioma} onClick={quitar}>{t.perfil.quitar}</button></li>;
}
