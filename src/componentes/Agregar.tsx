import { useState, type FormEvent } from 'react';
import { BUSQUEDAS, PUESTOS } from '../../comun/busquedas.ts';
import { Falla } from '../../comun/falla.ts';
import { pegar } from '../api.ts';
import { decirFalla, t } from '../textos.ts';
import { Dialogo } from './Dialogo.tsx';

export function Agregar({ cerrar, lista }: { cerrar: () => void; lista: (id: string) => void }) {
  const [puesto, setPuesto] = useState(PUESTOS[0]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
    setError('');
    setEnviando(true);
    try { lista((await pegar(datos)).id); } catch (x) { setError(decirFalla(x instanceof Falla ? x : new Falla('servidor'))); setEnviando(false); }
  }
  return (
    <Dialogo titulo={t.agregar} cerrar={cerrar}>
      <section>
        <h3>{t.otros}</h3>
        <p>{t.otrosNota}</p>
        <label>{t.puesto}<input value={puesto} list="puestos" onChange={(e) => setPuesto(e.target.value)} /></label>
        <datalist id="puestos">{PUESTOS.map((p) => <option key={p} value={p} />)}</datalist>
        <div className="acciones">{BUSQUEDAS.map((b) => <a key={b.id} className="suave" href={b.url(puesto.trim() || PUESTOS[0])} target="_blank" rel="noopener">{b.nombre}</a>)}</div>
      </section>
      <form onSubmit={enviar}>
        <h3>{t.pegar}</h3>
        <label>{t.enlace}<input name="url" type="text" inputMode="url" autoComplete="off" /><small>{t.enlaceNota}</small></label>
        <div className="pareja">
          <label>{t.titulo}<input name="titulo" maxLength={200} autoComplete="off" /></label>
          <label>{t.empresa}<input name="empresa" maxLength={200} autoComplete="off" /></label>
          <label>{t.lugar}<input name="lugar" maxLength={300} autoComplete="off" placeholder={t.lugarEjemplo} /></label>
          <label>{t.modalidadCampo}<select name="modalidad" defaultValue="remoto">{(['remoto', 'hibrido', 'presencial', 'sin-dato'] as const).map((m) => <option key={m} value={m}>{t.modalidad[m]}</option>)}</select></label>
        </div>
        <label>{t.texto}<textarea name="texto" rows={7} maxLength={60000} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="principal" disabled={enviando}>{enviando ? t.guardando : t.guardar}</button>
      </form>
    </Dialogo>
  );
}
