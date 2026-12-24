import { useState } from 'react';
import { t } from '../textos.ts';

export function Copiar({ texto, clase = 'suave', nombre = t.copiar, luego }: { texto: string; clase?: string; nombre?: string; luego?: () => void }) {
  const [hecho, setHecho] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); } catch { return; }
    setHecho(true);
    setTimeout(() => setHecho(false), 2000);
    luego?.();
  };
  return <button type="button" className={clase} onClick={() => void copiar()}><span aria-live="polite">{hecho ? t.copiado : nombre}</span></button>;
}

// Pide confirmar en el mismo lugar antes de borrar
export function Borrar({ nombre, aviso, si, alBorrar }: { nombre: string; aviso: string; si: string; alBorrar: () => void }) {
  const [pide, setPide] = useState(false);
  if (!pide) return <button type="button" className="suave peligro" onClick={() => setPide(true)}>{nombre}</button>;
  return (
    <div className="confirmar" role="alert">
      <p>{aviso}</p>
      <div className="acciones"><button type="button" className="suave peligro" onClick={alBorrar}>{si}</button><button type="button" className="suave" autoFocus onClick={() => setPide(false)}>{t.cancelar}</button></div>
    </div>
  );
}

export interface Barra { clave: string; nombre: string; n: number; valor?: string; alElegir?: () => void }
// Barras de un solo color con su cifra al lado; la lista misma sirve de tabla
export function Barras({ filas, tope }: { filas: Barra[]; tope?: number }) {
  const max = tope ?? Math.max(1, ...filas.map((f) => f.n));
  return (
    <ul className="barras">
      {filas.map((f) => {
        const dentro = <><span>{f.nombre}</span><b>{f.valor ?? t.num(f.n)}</b><i aria-hidden="true" style={{ '--parte': `${(100 * f.n) / max}%` } as React.CSSProperties} /></>;
        return <li key={f.clave}>{f.alElegir ? <button type="button" onClick={f.alElegir}>{dentro}</button> : <div>{dentro}</div>}</li>;
      })}
    </ul>
  );
}
