import { useCallback, useEffect, useRef, useState } from 'react';
import type { MiPerfil } from '../../comun/nucleo.ts';
import { PLATAFORMAS, type Estado, type Ficha, type Pagina, type Resumen } from '../../comun/tipos.ts';
import { ir } from '../App.tsx';
import { DEMO, leerFicha, leerVacantes, quitar, type Filtro } from '../api.ts';
import { Detalle } from '../componentes/Detalle.tsx';
import { Lista } from '../componentes/Lista.tsx';
import { haceCuanto } from '../formato.ts';
import { t } from '../textos.ts';

const SIN_PERFIL = ['si', 'duda', 'no', ''];
const CON_PERFIL = ['recomendadas', 'pocas', 'descartadas', ''];
const enDosColumnas = matchMedia('(min-width: 900px)');

interface Props { id: string; texto: string; estado: Estado | null; mio: MiPerfil | null; vuelta: number; otraVuelta: () => void; fallar: (e: unknown) => void; abrirFuentes: () => void }
// Lo elegido se conserva al ir a otra sección y volver
let recordado: Omit<Filtro, 'q'> | null = null;
export const verDescartadas = (motivo: string) => { recordado = { ver: 'descartadas', plataforma: '', motivo }; ir(''); };

export function Vacantes({ id, texto, estado, mio, vuelta, otraVuelta, fallar, abrirFuentes }: Props) {
  const conPerfil = Boolean(mio?.perfil);
  const [elegido, setElegido] = useState<Omit<Filtro, 'q'>>(() => recordado ?? { ver: '?', plataforma: '', motivo: '' });
  const [q, setQ] = useState(texto);
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [vacantes, setVacantes] = useState<Resumen[]>([]);
  const [cargando, setCargando] = useState(false);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [relee, setRelee] = useState(0);
  const detalle = useRef<HTMLElement>(null);
  const opciones = conPerfil ? CON_PERFIL : SIN_PERFIL;
  const ver = opciones.includes(elegido.ver) ? elegido.ver : opciones[0];
  const poner = (d: Partial<Omit<Filtro, 'q'>>) => { recordado = { ...elegido, ver, ...d }; setElegido(recordado); };
  const filtro: Filtro = { q, ver, plataforma: elegido.plataforma, motivo: ver === 'descartadas' ? elegido.motivo : '' };
  const clave = JSON.stringify(filtro);

  useEffect(() => { const x = setTimeout(() => setQ(texto), 250); return () => clearTimeout(x); }, [texto]);
  const listo = Boolean(estado) && Boolean(mio);
  const enMarcha = Boolean(estado?.avance);
  // Vuelve a pedir la lista al terminar, y cada cinco sitios durante la primera carga
  const tramo = enMarcha ? (vacantes.length < 40 ? Math.floor((estado?.avance?.hechas ?? 0) / 5) : 0) : -1;
  useEffect(() => {
    if (!listo) return;
    const corte = new AbortController();
    setCargando(true);
    leerVacantes(JSON.parse(clave) as Filtro, 1, corte.signal).then((p) => { setPagina(p); setVacantes(p.vacantes); setCargando(false); }, (e) => { if (!corte.signal.aborted) { setCargando(false); fallar(e); } });
    return () => corte.abort();
  }, [clave, tramo, vuelta, listo, conPerfil, relee, fallar]);
  // Mientras Criba lee anuncios nuevos, la lista se refresca sola
  const porLeer = pagina?.porLeer ?? 0;
  useEffect(() => { if (!porLeer) return; const x = setTimeout(() => setRelee((n) => n + 1), 2000); return () => clearTimeout(x); }, [porLeer, relee]);

  // En pantallas anchas se abre la primera de la lista si no hay una elegida
  const abierta = id || (enDosColumnas.matches ? vacantes[0]?.id ?? '' : '');
  useEffect(() => {
    if (!abierta || !listo) { setFicha(null); return; }
    const corte = new AbortController();
    leerFicha(abierta, corte.signal).then((v) => { setFicha(v); detalle.current?.scrollTo(0, 0); }, (e) => { if (!corte.signal.aborted) { setFicha(null); fallar(e); } });
    return () => corte.abort();
  }, [abierta, listo, conPerfil, fallar]);

  const elegir = useCallback((nuevo: string) => ir(nuevo), []);
  const volver = () => ir('');
  const mas = async () => {
    if (!pagina) return;
    setCargando(true);
    try { const p = await leerVacantes(filtro, pagina.pagina + 1); setPagina(p); setVacantes((v) => { const ya = new Set(v.map((x) => x.id)); return [...v, ...p.vacantes.filter((x) => !ya.has(x.id))]; }); } catch (e) { fallar(e); }
    setCargando(false);
  };
  const borrar = async (x: string) => { try { await quitar(x); volver(); otraVuelta(); } catch (e) { fallar(e); } };

  const fallidas = estado?.fuentes.filter((f) => f.error).length ?? 0;
  const ultima = Math.max(0, ...(estado?.fuentes.map((f) => f.ultimaOk ?? 0) ?? []));
  return (
    <>
      <div className="filtros">
        <fieldset>
          <legend className="oculta">{t.filtro}</legend>
          {opciones.map((o) => <label key={o || 'todas'}><input type="radio" name="ver" checked={ver === o} onChange={() => poner({ ver: o })} /><span>{t.ver[o]} <b>{t.num(pagina?.conteos[o] ?? 0)}</b></span></label>)}
        </fieldset>
        {ver === 'descartadas' && <select aria-label={t.porMotivo} value={elegido.motivo} onChange={(e) => poner({ motivo: e.target.value })}>
          <option value="">{t.todosMotivos}</option>
          {pagina?.motivos.map((m) => <option key={m.motivo} value={m.motivo}>{t.motivo[m.motivo]} ({t.num(m.n)})</option>)}
        </select>}
        {!DEMO && <select aria-label={t.sitio} value={elegido.plataforma} onChange={(e) => poner({ plataforma: e.target.value })}>
          <option value="">{t.todos}</option>
          {PLATAFORMAS.map((p) => <option key={p} value={p}>{t.plataforma[p]}</option>)}
        </select>}
        <button type="button" className="estado" onClick={abrirFuentes}>
          {estado?.avance ? <>{t.juntando(estado.avance.hechas, estado.avance.total)}<progress value={estado.avance.hechas} max={estado.avance.total} /></> : <>{ultima ? t.alDia(haceCuanto(ultima)) : t.sinActualizar}{fallidas > 0 && <em>{t.conFalla(fallidas)}</em>}</>}
        </button>
      </div>
      <main className="dos">
        <section className="lista" aria-label={t.secciones.vacantes}>
          {mio && !conPerfil && <div className="invita"><p>{t.invita}</p><a className="principal" href="#perfil">{t.invitaBoton}</a></div>}
          {pagina && <Lista pagina={pagina} vacantes={vacantes} elegida={abierta} elegir={elegir} mas={mas} cargando={cargando} primeraVez={enMarcha && !estado?.vacantes} />}
        </section>
        <section className="detalle" ref={detalle}>{ficha && ficha.id === abierta && mio ? <Detalle v={ficha} volver={volver} quitar={borrar} ia={mio.ia} fallar={fallar} /> : <div className="vacio">{!abierta && <p>{t.elige}</p>}</div>}</section>
      </main>
    </>
  );
}
