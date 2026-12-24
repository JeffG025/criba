import { useCallback, useEffect, useState } from 'react';
import { Falla } from '../comun/falla.ts';
import type { MiPerfil } from '../comun/nucleo.ts';
import type { Estado } from '../comun/tipos.ts';
import { actualizar, DEMO, leerEstado, leerPerfil } from './api.ts';
import { Agregar } from './componentes/Agregar.tsx';
import { Fuentes } from './componentes/Fuentes.tsx';
import { PantallaPerfil } from './pantallas/Perfil.tsx';
import { Postulaciones } from './pantallas/Postulaciones.tsx';
import { Preparar } from './pantallas/Preparar.tsx';
import { Vacantes } from './pantallas/Vacantes.tsx';
import { useTema } from './tema.ts';
import { decirFalla, idioma, ponerIdioma, t } from './textos.ts';

type Seccion = 'vacantes' | 'perfil' | 'postulaciones' | 'preparar';
const leerRuta = (): { seccion: Seccion; id: string } => {
  const h = location.hash.slice(1);
  const p = /^p\/([\da-f]{12})$/.exec(h);
  if (p) return { seccion: 'preparar', id: p[1] };
  if (h === 'perfil' || h === 'postulaciones') return { seccion: h, id: '' };
  return { seccion: 'vacantes', id: /^[\da-f]{12}$/.test(h) ? h : '' };
};
export const ir = (hash: string) => { if (hash) location.hash = hash; else { history.pushState(null, '', location.pathname); dispatchEvent(new HashChangeEvent('hashchange')); } };

export function App() {
  const [tema, alternar] = useTema();
  const [, repintar] = useState(idioma);
  const [ruta, setRuta] = useState(leerRuta);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<Estado | null>(null);
  const [mio, setMio] = useState<MiPerfil | null>(null);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState<'' | 'fuentes' | 'agregar'>('');
  const [vuelta, setVuelta] = useState(0);
  const fallar = useCallback((e: unknown) => { if ((e as Error)?.name !== 'AbortError') setError(e ? decirFalla(e instanceof Falla ? e : new Falla('servidor')) : ''); }, []);

  useEffect(() => { const f = () => { setRuta(leerRuta()); setError(''); }; addEventListener('hashchange', f); addEventListener('popstate', f); return () => { removeEventListener('hashchange', f); removeEventListener('popstate', f); }; }, []);
  useEffect(() => { if (ruta.seccion !== 'vacantes') scrollTo(0, 0); }, [ruta.seccion, ruta.id]);

  // Consulta el avance seguido mientras actualiza y cada minuto el resto del tiempo
  const sinConexion = !estado;
  const enMarcha = Boolean(estado?.avance);
  useEffect(() => {
    let vivo = true;
    const leer = () => leerEstado().then((e) => { if (vivo) { setEstado((antes) => { if (!antes) setError(''); return e; }); } }, (e) => { if (vivo) { setEstado(null); fallar(e); } });
    void leer();
    const x = setInterval(leer, enMarcha ? 1000 : sinConexion ? 2000 : 60_000);
    return () => { vivo = false; clearInterval(x); };
  }, [enMarcha, sinConexion, fallar]);
  useEffect(() => { if (!sinConexion) leerPerfil().then(setMio, fallar); }, [sinConexion, ruta.seccion, fallar]);

  const cambiarIdioma = () => { ponerIdioma(idioma === 'es' ? 'en' : 'es'); repintar(idioma); };
  const activa = ruta.seccion === 'preparar' ? 'postulaciones' : ruta.seccion;
  return (
    <div className="app" data-seccion={ruta.seccion} data-ficha={(ruta.seccion === 'vacantes' && Boolean(ruta.id)) || undefined}>
      {DEMO && <p className="demo">{t.demo} <button type="button" onClick={() => { localStorage.removeItem('criba-demo'); location.href = location.pathname; }}>{t.demoReinicia}</button></p>}
      <header className="banda">
        <a className="marca" href="#" onClick={(e) => { e.preventDefault(); ir(''); }}><img src={`${import.meta.env.BASE_URL}icono.svg`} alt="" width="36" height="36" /><span>Criba</span></a>
        <nav aria-label="Criba">
          {(['vacantes', 'perfil', 'postulaciones'] as const).map((s) => <a key={s} href={s === 'vacantes' ? '#' : `#${s}`} aria-current={activa === s ? 'page' : undefined} onClick={(e) => { if (s === 'vacantes') { e.preventDefault(); ir(''); } }}>{t.secciones[s]}</a>)}
        </nav>
        {ruta.seccion === 'vacantes' && <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t.buscar} aria-label={t.buscar} />}
        <div className="herramientas">
          <button type="button" className="idioma" lang={idioma === 'es' ? 'en' : 'es'} aria-label={t.otroIdioma} onClick={cambiarIdioma}><span>{t.otroIdioma}</span><abbr aria-hidden="true">{idioma === 'es' ? 'EN' : 'ES'}</abbr></button>
          <button type="button" className="tema" onClick={alternar} aria-label={tema === 'claro' ? t.aOscuro : t.aClaro}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">{tema === 'claro' ? <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z" fill="currentColor" /> : <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400" /></g>}</svg>
          </button>
          <button type="button" className="principal" onClick={() => setPanel('agregar')}>{t.agregar}</button>
        </div>
      </header>
      {error && <p className="error franja" role="alert">{error}</p>}
      {ruta.seccion === 'vacantes' && <Vacantes id={ruta.id} texto={texto} estado={estado} mio={mio} vuelta={vuelta} otraVuelta={() => setVuelta((n) => n + 1)} fallar={fallar} abrirFuentes={() => setPanel('fuentes')} />}
      {ruta.seccion === 'perfil' && mio && <PantallaPerfil mio={mio} alGuardar={(m) => { setMio(m); setVuelta((n) => n + 1); }} />}
      {ruta.seccion === 'postulaciones' && <Postulaciones mio={mio} fallar={fallar} />}
      {ruta.seccion === 'preparar' && <Preparar key={ruta.id} id={ruta.id} mio={mio} setMio={setMio} fallar={fallar} />}
      {panel === 'fuentes' && estado && <Fuentes estado={estado} cerrar={() => setPanel('')} actualizar={() => { actualizar().then(setEstado, fallar); }} />}
      {panel === 'agregar' && <Agregar cerrar={() => setPanel('')} lista={(nuevo) => { setPanel(''); setVuelta((n) => n + 1); ir(nuevo); }} />}
    </div>
  );
}
