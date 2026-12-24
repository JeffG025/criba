import type { Pagina, Resumen } from '../../comun/tipos.ts';
import { decirSueldo, haceCuanto, lugarCorto } from '../formato.ts';
import { t } from '../textos.ts';

function Fila({ v, elegida, elegir }: { v: Resumen; elegida: boolean; elegir: (id: string) => void }) {
  const cuando = v.publicada ?? v.primera;
  return (
    <li>
      <button type="button" className="fila" aria-current={elegida || undefined} onClick={() => elegir(v.id)}>
        <strong>{v.titulo}</strong>
        <span>{v.empresa || t.sinEmpresa} · {v.modalidad === 'sin-dato' ? '' : `${t.modalidad[v.modalidad]}, `}{lugarCorto(v.lugares)}</span>
        {v.sueldo && <span className="dinero">{decirSueldo(v.sueldo)}</span>}
        {(v.clase || v.motivo || v.estado) && <span className="marcas">
          {v.clase && <em className={`clase clase-${v.clase}`}>{t.clase[v.clase]}</em>}
          {v.motivo && <em className="clase clase-no">{t.motivo[v.motivo]}</em>}
          {v.estado && <em className="clase clase-estado">{t.estado[v.estado]}</em>}
        </span>}
        <small>
          <time dateTime={new Date(cuando).toISOString()}>{haceCuanto(cuando)}</time>
          {v.niveles.length > 0 && <> · {v.niveles.map((n) => t.nivel[n]).join(' / ')}</>}
          {v.enlaces.length > 1 && <> · {t.enSitios(v.enlaces.length)}</>}
        </small>
      </button>
    </li>
  );
}

interface Props { pagina: Pagina; vacantes: Resumen[]; elegida: string; elegir: (id: string) => void; mas: () => void; cargando: boolean; primeraVez: boolean }
export function Lista({ pagina, vacantes, elegida, elegir, mas, cargando, primeraVez }: Props) {
  if (!vacantes.length) return <div className="vacio"><h2>{primeraVez ? t.primeraVez : pagina.porLeer ? t.cargando : t.nada}</h2><p>{primeraVez ? t.primeraVezNota : pagina.porLeer ? t.porLeer(pagina.porLeer) : t.nadaNota}</p></div>;
  return (
    <>
      <p className="total" role="status">{t.vacantes(pagina.total)}{pagina.porLeer > 0 && `. ${t.porLeer(pagina.porLeer)}`}</p>
      <ul className="filas">{vacantes.map((v) => <Fila key={v.id} v={v} elegida={v.id === elegida} elegir={elegir} />)}</ul>
      {pagina.pagina < pagina.paginas && <button type="button" className="mas" disabled={cargando} onClick={mas}>{cargando ? t.cargando : t.verMas}</button>}
    </>
  );
}
