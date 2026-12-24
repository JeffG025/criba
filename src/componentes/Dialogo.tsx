import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../textos.ts';

export function Dialogo({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={titulo} onClose={cerrar} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="dialogo">
        <header><h2>{titulo}</h2><button type="button" className="suave" onClick={() => ref.current?.close()}>{t.cerrar}</button></header>
        {children}
      </div>
    </dialog>
  );
}
