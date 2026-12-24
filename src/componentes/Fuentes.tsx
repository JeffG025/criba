import { Falla, type Codigo } from '../../comun/falla.ts';
import type { Estado, EstadoFuente } from '../../comun/tipos.ts';
import { haceCuanto } from '../formato.ts';
import { decirFalla, t } from '../textos.ts';
import { Dialogo } from './Dialogo.tsx';

const explicar = (error: string) => decirFalla(new Falla(error.split(':')[0] as Codigo));
const Sitio = ({ f }: { f: EstadoFuente }) => (
  <li>
    <a href={f.sitio} target="_blank" rel="noopener">{f.nombre}</a>
    <span>{t.vacantes(f.abiertas)}</span>
    <small className={f.error ? 'mal' : ''}>{f.error ? explicar(f.error) : f.ultimaOk ? haceCuanto(f.ultimaOk) : t.nunca}</small>
  </li>
);

export function Fuentes({ estado, actualizar, cerrar }: { estado: Estado; actualizar: () => void; cerrar: () => void }) {
  const bolsas = estado.fuentes.filter((f) => !f.clave.includes(':'));
  const empresas = estado.fuentes.filter((f) => f.clave.includes(':')).sort((a, b) => b.abiertas - a.abiertas);
  return (
    <Dialogo titulo={t.fuentes} cerrar={cerrar}>
      <p>{t.fuentesNota}</p>
      <button type="button" className="principal" disabled={Boolean(estado.avance)} onClick={actualizar}>{estado.avance ? t.juntando(estado.avance.hechas, estado.avance.total) : t.actualizarAhora}</button>
      <h3>{t.bolsas}</h3>
      <ul className="sitios">{bolsas.map((f) => <Sitio key={f.clave} f={f} />)}</ul>
      <h3>{t.empresas}</h3>
      <p>{t.empresasNota}</p>
      <ul className="sitios">{empresas.map((f) => <Sitio key={f.clave} f={f} />)}</ul>
    </Dialogo>
  );
}
